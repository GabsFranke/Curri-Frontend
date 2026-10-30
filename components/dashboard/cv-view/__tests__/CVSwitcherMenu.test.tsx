import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

/** A null CV is the CVs gallery's crumb. */
const renderSwitcher = (cvId: string | null = "cv-1", label = "Frontend Developer") =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ThemeProvider theme={theme}>
        <CVSwitcherMenu cvId={cvId ?? undefined} label={label} />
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
  it("lists the open CVs, the current one checked", async () => {
    renderSwitcher();

    const button = trigger();
    expect(button.querySelector("[aria-current]")).toBeNull();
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

  it("closes another open CV from its ×, staying on this one with the menu open", async () => {
    renderSwitcher();
    fireEvent.click(trigger());

    fireEvent.click(await within(menu()).findByRole("button", { name: "Close Data Engineer" }));

    expect(useCvViewStore.getState().openCvIds).toEqual(["cv-1", "cv-2"]);
    expect(mockPush).not.toHaveBeenCalled();
    expect(within(menu()).getAllByRole("menuitemradio")).toHaveLength(2);
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "cv-1", type: "cv" });
  });

  it("closes an open CV with Delete, focus on the item taking its place", async () => {
    renderSwitcher();
    fireEvent.click(trigger());
    const backend = await within(menu()).findByRole("menuitemradio", { name: "Backend Developer" });

    fireEvent.keyDown(backend, { key: "Delete" });

    expect(useCvViewStore.getState().openCvIds).toEqual(["cv-1", "cv-3"]);
    expect(within(menu()).getByRole("menuitemradio", { name: "Data Engineer" })).toHaveFocus();
  });

  it("closes the current CV from its × as Close this CV does", () => {
    renderSwitcher();
    fireEvent.click(trigger());

    fireEvent.click(within(menu()).getByRole("button", { name: "Close Frontend Developer" }));

    expect(useCvViewStore.getState().openCvIds).toEqual(["cv-2", "cv-3"]);
    expect(mockPush).toHaveBeenCalledWith(cvPath("cv-3"));
  });

  it("leaves out an open CV the CV list does not have", async () => {
    useCvViewStore.setState({ openCvIds: ["cv-1", "cv-gone"], tabHistory: ["cv-gone", "cv-1"] });
    renderSwitcher();
    fireEvent.click(trigger());

    expect(await within(menu()).findByRole("menuitemradio", { name: "Frontend Developer" })).toBeInTheDocument();
    await waitFor(() => expect(within(menu()).getAllByRole("menuitemradio")).toHaveLength(1));
  });

  describe("on the CVs gallery", () => {
    it("is the plain crumb while no CV is open, or until the CV list says which are there", async () => {
      useCvViewStore.setState({ openCvIds: ["cv-gone"], tabHistory: ["cv-gone"] });
      renderSwitcher(null, "CVs");

      expect(screen.getByText("CVs")).toBeInTheDocument();
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("lists the open CVs to go back to, none checked, without Close this CV", async () => {
      renderSwitcher(null, "CVs");
      fireEvent.click(await screen.findByRole("button", { name: "CVs" }));

      expect(await within(menu()).findByRole("menuitem", { name: "Data Engineer" })).toBeInTheDocument();
      expect(within(menu()).getByRole("menuitem", { name: "Frontend Developer" })).toBeInTheDocument();
      expect(within(menu()).queryByRole("menuitemradio")).not.toBeInTheDocument();
      expect(within(menu()).queryByRole("menuitem", { name: "Close this CV" })).not.toBeInTheDocument();
      fireEvent.click(await within(menu()).findByRole("menuitem", { name: "Backend Developer" }));
      expect(mockPush).toHaveBeenCalledWith(cvPath("cv-2"));
    });

    it("closes them one by one, then all, staying on the gallery", async () => {
      renderSwitcher(null, "CVs");
      fireEvent.click(await screen.findByRole("button", { name: "CVs" }));

      fireEvent.click(await within(menu()).findByRole("button", { name: "Close Frontend Developer" }));
      expect(useCvViewStore.getState().openCvIds).toEqual(["cv-2", "cv-3"]);

      fireEvent.click(within(menu()).getByRole("menuitem", { name: "Close all" }));
      expect(useCvViewStore.getState().openCvIds).toEqual([]);
      expect(useActiveDocumentStore.getState().activeDocument).toBeNull();
      expect(mockPush).not.toHaveBeenCalled();
    });
  });
});
