import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { usePathname, useRouter } from "next/navigation";
import CVTabs from "../CVTabs";
import CVViewManager from "../CVViewManager";
import { MY_CVS_PATH, cvPath } from "@/components/dashboard/cv-management/cvRoutes";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";

jest.mock("next/navigation", () => ({ useRouter: jest.fn(), usePathname: jest.fn() }));
jest.mock("../CVTab", () => ({
  __esModule: true,
  default: ({ cvId }: { cvId: string }) => <div role="tab" aria-label={`CV ${cvId}`} />,
}));
jest.mock("@/components/dashboard/cv-gallery/CVGalleryView", () => ({
  __esModule: true,
  default: () => <div data-testid="gallery" />,
}));
jest.mock("@/components/dashboard/cv-workspace/CVWorkspace", () => ({
  __esModule: true,
  default: ({ cvId }: { cvId: string }) => <div data-testid="preview">{cvId}</div>,
}));

const mockPush = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  useCvViewStore.setState({ openCvIds: ["cv-1"], tabHistory: ["cv-1"], cvGenerationStatus: {} });
  useActiveDocumentStore.setState({ activeDocument: { id: "cv-1", type: "cv" } });
});

describe("CVTabs", () => {
  it("opens with the All CVs tab selected on My CVs", () => {
    (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);
    render(<CVTabs />);

    expect(screen.getByRole("tab", { name: "All CVs" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("tab", { name: "Applications" })).not.toBeInTheDocument();
  });

  it("shows no tab row while no CV has a tab", () => {
    (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);
    useCvViewStore.setState({ openCvIds: [], tabHistory: [] });
    render(<CVTabs />);

    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "All CVs" })).not.toBeInTheDocument();
  });

  it("goes back to All CVs from a CV tab", () => {
    (usePathname as jest.Mock).mockReturnValue(cvPath("cv-1"));
    render(<CVTabs />);

    fireEvent.click(screen.getByRole("tab", { name: "All CVs" }));

    expect(mockPush).toHaveBeenCalledWith(MY_CVS_PATH);
  });

  it("says the All CVs tab stays open when closing all tabs", () => {
    (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);
    render(<CVTabs />);

    fireEvent.click(screen.getByRole("button", { name: "Close All CV Tabs" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("The All CVs tab will remain open.");

    fireEvent.click(within(dialog).getByRole("button", { name: "Close All" }));
    expect(useCvViewStore.getState().openCvIds).toEqual([]);
    expect(mockPush).toHaveBeenCalledWith(MY_CVS_PATH);
  });
});

describe("CVViewManager", () => {
  it("shows the gallery on My CVs", () => {
    (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);
    render(<CVViewManager />);

    expect(screen.getByTestId("gallery")).toBeInTheDocument();
    expect(screen.queryByTestId("preview")).not.toBeInTheDocument();
  });

  it("shows the focused CV on its tab", () => {
    (usePathname as jest.Mock).mockReturnValue(cvPath("cv-1"));
    render(<CVViewManager />);

    expect(screen.getByTestId("preview")).toHaveTextContent("cv-1");
    expect(screen.queryByTestId("gallery")).not.toBeInTheDocument();
  });
});
