import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import ApplicationDetail from "../ApplicationDetail";
import { useRouter, usePathname } from "next/navigation";

// Mock next/navigation
jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
}));

// Mock SWR
jest.mock("swr", () => ({
  __esModule: true,
  default: jest.fn(),
  useSWRConfig: jest.fn(() => ({
    mutate: jest.fn(),
  })),
}));

// Mock the new useApplicationDetail hook
jest.mock("@/hooks/useApplicationDetail", () => ({
  useApplicationDetail: jest.fn(() => ({
    cv: undefined,
    cvError: undefined,
    cvLoading: false,
    applications: [],
    applicationsError: undefined,
    applicationsLoading: false,
    updateCvMetadata: jest.fn(),
    createApplication: jest.fn(),
    updateApplication: jest.fn(),
    deleteApplication: jest.fn(),
    refreshCv: jest.fn(),
    refreshApplications: jest.fn(),
    isLoading: false,
    error: undefined,
  })),
}));

// Mock hooks used by useCvActions
jest.mock("@/hooks/useSnackbar", () => ({
  useSnackbar: jest.fn(() => ({
    showSnackbar: jest.fn(),
  })),
}));

jest.mock("@/store/cvViewStore", () => ({
  useCvViewStore: jest.fn(() => ({
    closeCvTab: jest.fn(),
  })),
}));

jest.mock("@/store/activeDocumentStore", () => ({
  useActiveDocumentStore: jest.fn(() => ({
    setActiveDocument: jest.fn(),
    clearActiveDocument: jest.fn(),
  })),
}));

jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: jest.fn(() => ({
    updateCvMetadata: jest.fn(),
    duplicateCv: jest.fn(),
    archiveCv: jest.fn(),
    deleteCv: jest.fn(),
    finalizeCvPdf: jest.fn(),
    getCvDownloadUrl: jest.fn(),
    updateCvStatus: jest.fn(),
  })),
}));

// The CV card's page preview asks for its thumbnail URL
jest.mock("@/hooks/useCvThumbnail", () => ({
  useCvThumbnail: jest.fn(() => ({ thumbnailUrl: undefined })),
}));

jest.mock("@/store/cvManagementStore", () => ({
  useCVManagementStore: jest.fn(() => ({
    selectedCvId: null,
  })),
}));

describe("ApplicationDetail", () => {
  const mockRouter = {
    push: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    // Mock pathname to something other than /dashboard/my-cvs so it uses cvId prop
    (usePathname as jest.Mock).mockReturnValue("/dashboard/my-cvs/test-cv-id");
  });

  it("renders empty state when no CV is selected", () => {
    render(<ApplicationDetail cvId={null} />);

    expect(
      screen.getByText("Select a CV to view applications")
    ).toBeInTheDocument();
  });

  it("renders loading state initially", async () => {
    const { useApplicationDetail } = await import("@/hooks/useApplicationDetail");
    
    (useApplicationDetail as jest.Mock).mockReturnValue({
      cv: undefined,
      cvError: undefined,
      cvLoading: true,
      applications: [],
      applicationsError: undefined,
      applicationsLoading: true,
      updateCvMetadata: jest.fn(),
      createApplication: jest.fn(),
      updateApplication: jest.fn(),
      deleteApplication: jest.fn(),
      refreshCv: jest.fn(),
      refreshApplications: jest.fn(),
      isLoading: true,
      error: undefined,
    });

    render(<ApplicationDetail cvId="test-cv-id" />);

    // Loading state now uses Skeleton components instead of CircularProgress
    const skeletons = document.querySelectorAll(".MuiSkeleton-root");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("renders CV info header when CV data is loaded", async () => {
    const { useApplicationDetail } = await import("@/hooks/useApplicationDetail");
    
    (useApplicationDetail as jest.Mock).mockReturnValue({
      cv: {
        id: "test-cv-id",
        cv_name: "Test CV",
        tags: ["backend", "senior"],
      },
      cvError: undefined,
      cvLoading: false,
      applications: [],
      applicationsError: undefined,
      applicationsLoading: false,
      updateCvMetadata: jest.fn(),
      createApplication: jest.fn(),
      updateApplication: jest.fn(),
      deleteApplication: jest.fn(),
      refreshCv: jest.fn(),
      refreshApplications: jest.fn(),
      isLoading: false,
      error: undefined,
    });

    render(<ApplicationDetail cvId="test-cv-id" />);

    await waitFor(() => {
      expect(screen.getByText("Test CV")).toBeInTheDocument();
      // Tags are only visible when the job details are expanded
      const expandButton = screen.getByRole("button", { name: "Job details" });
      expect(expandButton).toHaveAttribute("aria-expanded", "false");
    });
  });

  it("renders empty state when no applications exist", async () => {
    const { useApplicationDetail } = await import("@/hooks/useApplicationDetail");
    
    (useApplicationDetail as jest.Mock).mockReturnValue({
      cv: {
        id: "test-cv-id",
        cv_name: "Test CV",
      },
      cvError: undefined,
      cvLoading: false,
      applications: [],
      applicationsError: undefined,
      applicationsLoading: false,
      updateCvMetadata: jest.fn(),
      createApplication: jest.fn(),
      updateApplication: jest.fn(),
      deleteApplication: jest.fn(),
      refreshCv: jest.fn(),
      refreshApplications: jest.fn(),
      isLoading: false,
      error: undefined,
    });

    render(<ApplicationDetail cvId="test-cv-id" />);

    await waitFor(() => {
      expect(screen.getByText("No applications yet")).toBeInTheDocument();
      expect(
        screen.getByText("Add your first application")
      ).toBeInTheDocument();
    });
  });
});
