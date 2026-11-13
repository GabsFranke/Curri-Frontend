import React from "react";
import { render, screen } from "@testing-library/react";
import { usePathname, useRouter } from "next/navigation";
import CVViewManager from "../CVViewManager";
import { MY_CVS_PATH, cvPath } from "@/components/dashboard/cv-management/cvRoutes";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";

jest.mock("next/navigation", () => ({ useRouter: jest.fn(), usePathname: jest.fn() }));
jest.mock("@/components/dashboard/cv-gallery/CVGalleryView", () => ({
  __esModule: true,
  default: () => <div data-testid="gallery" />,
}));
jest.mock("@/components/dashboard/cv-workspace/CVWorkspace", () => ({
  __esModule: true,
  default: ({ cvId }: { cvId: string }) => <div data-testid="preview">{cvId}</div>,
}));

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: jest.fn() });
  useCvViewStore.setState({ openCvIds: ["cv-1", "cv-2"], tabHistory: ["cv-2", "cv-1"], cvGenerationStatus: {} });
  useActiveDocumentStore.setState({ activeDocument: { id: "cv-1", type: "cv" } });
});

describe("CVViewManager", () => {
  it("shows the gallery on My CVs, with no tab strip even with CVs open", async () => {
    (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);
    render(<CVViewManager />);

    expect(await screen.findByTestId("gallery")).toBeInTheDocument();
    expect(screen.queryByTestId("preview")).not.toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("shows the focused CV's workspace on its page", async () => {
    (usePathname as jest.Mock).mockReturnValue(cvPath("cv-1"));
    render(<CVViewManager />);

    expect(await screen.findByTestId("preview")).toHaveTextContent("cv-1");
    expect(screen.queryByTestId("gallery")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });
});
