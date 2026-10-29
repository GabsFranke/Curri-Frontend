import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import { ThemeProvider } from "@mui/material/styles";
import { useRouter } from "next/navigation";
import { createAppTheme } from "@/styles/theme";
import CVSwitcherMenu from "../CVSwitcherMenu";
import { MY_CVS_PATH, cvPath } from "@/components/dashboard/cv-management/cvRoutes";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));
jest.mock("@/lib/swrFetchers", () => ({
  fetcherCvs: jest.fn().mockResolvedValue([
    { id: "cv-1", cv_name: "Frontend Developer" },
    { id: "cv-2", cv_name: "Backend Developer" },
    { id: "cv-3", cv_name: "Data Engineer" },
  ]),
}));

const mockPush = jest.fn();
const theme = createAppTheme();

const renderSwitcher = (cvId = "cv-1", label = "Frontend Developer") =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ThemeProvider theme={theme}>
        <CVSwitcherMenu cvId={cvId} label={label} />
      </ThemeProvider>
    </SWRConfig>
  );

const trigger = () => screen.getByRole("button", { name: "Frontend Developer" });
const menu = () => screen.getByRole("menu", { name: "Open CVs" });

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  useCvViewStore.setState({ openCvIds: ["cv-1", "cv-2", "cv-3"], tabHistory: ["cv-2", "cv-3", "cv-1"], cvGenerationStatus: {} });
  useActiveDocumentStore.setState({ activeDocument: { id: "cv-1", type: "cv" } });
});

describe("CVSwitcherMenu", () => {
  it("names the current CV as the page and lists the open CVs, the current one checked", async () => {
    renderSwitcher();

    expect(screen.getByText("Frontend Developer")).toHaveAttribute("aria-current", "page");
    const button = trigger();
    expect(button).toHaveAttribute("aria-haspopup", "menu");
    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(await within(menu()).findByRole("menuitemradio", { name: "Backend Developer" })).toHaveAttribute(
      "aria-checked",
      "false"
    );
    expect(within(menu()).getByRole("menuitemradio", { name: "Frontend Developer" })).toHaveAttribute("aria-checked", "true");
    expect(within(menu()).getAllByRole("menuitemradio")).toHaveLength(3);
  });

  it("switches to another open CV", async () => {
    renderSwitcher();
    fireEvent.click(trigger());

    fireEvent.click(await within(menu()).findByRole("menuitemradio", { name: "Data Engineer" }));

    expect(mockPush).toHaveBeenCalledWith(cvPath("cv-3"));
  });

  it("closes this CV and shows the one focused before it", () => {
    renderSwitcher();
    fireEvent.click(trigger());

    fireEvent.click(within(menu()).getByRole("menuitem", { name: "Close this CV" }));

    expect(useCvViewStore.getState().openCvIds).toEqual(["cv-2", "cv-3"]);
    expect(mockPush).toHaveBeenCalledWith(cvPath("cv-3"));
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "cv-3", type: "cv" });
  });

  it("closes the last open CV back to All CVs", () => {
    useCvViewStore.setState({ openCvIds: ["cv-1"], tabHistory: ["cv-1"] });
    renderSwitcher();
    fireEvent.click(trigger());

    expect(within(menu()).queryByRole("menuitem", { name: "Close all" })).not.toBeInTheDocument();
    fireEvent.click(within(menu()).getByRole("menuitem", { name: "Close this CV" }));

    expect(useCvViewStore.getState().openCvIds).toEqual([]);
    expect(mockPush).toHaveBeenCalledWith(MY_CVS_PATH);
  });

  it("closes every open CV back to All CVs", () => {
    renderSwitcher();
    fireEvent.click(trigger());

    fireEvent.click(within(menu()).getByRole("menuitem", { name: "Close all" }));

    expect(useCvViewStore.getState().openCvIds).toEqual([]);
    expect(mockPush).toHaveBeenCalledWith(MY_CVS_PATH);
  });

  it("lists the current CV even before it is recorded as open", () => {
    useCvViewStore.setState({ openCvIds: ["cv-2"], tabHistory: ["cv-2"] });
    renderSwitcher();
    fireEvent.click(trigger());

    expect(within(menu()).getByRole("menuitemradio", { name: "Frontend Developer" })).toHaveAttribute("aria-checked", "true");
  });
});
