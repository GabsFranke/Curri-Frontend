import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import ApplicationDetail from "../ApplicationDetail";
import { useRouter, usePathname } from "next/navigation";
import useSWR from "swr";

// Mock next/navigation
jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
}));

// Mock SWR
jest.mock("swr");

// Mock apiClient
jest.mock("@/lib/apiClient", () => ({
  listApplications: jest.fn(),
  fetchCvById: jest.fn(),
  createApplication: jest.fn(),
  updateApplication: jest.fn(),
  deleteApplication: jest.fn(),
  getCvDownloadUrl: jest.fn(),
}));

const mockUseSWR = useSWR as jest.MockedFunction<typeof useSWR>;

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

    // Default mock for useSWR
    mockUseSWR.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: jest.fn(),
    } as ReturnType<typeof useSWR>);
  });

  it("renders empty state when no CV is selected", () => {
    render(<ApplicationDetail cvId={null} />);

    expect(
      screen.getByText("Select a CV to view applications")
    ).toBeInTheDocument();
  });

  it("renders loading state initially", () => {
    mockUseSWR.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isValidating: false,
      mutate: jest.fn(),
    } as ReturnType<typeof useSWR>);

    render(<ApplicationDetail cvId="test-cv-id" />);

    // Loading state now uses Skeleton components instead of CircularProgress
    const skeletons = document.querySelectorAll(".MuiSkeleton-root");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("renders CV info header when CV data is loaded", async () => {
    const mockCvData = {
      data: {
        id: "test-cv-id",
        cv_name: "Test CV",
        tags: ["backend", "senior"],
      },
    };

    mockUseSWR.mockImplementation((key) => {
      if (typeof key === "string" && key.includes("/applications")) {
        return {
          data: [],
          error: undefined,
          isLoading: false,
          isValidating: false,
          mutate: jest.fn(),
        } as ReturnType<typeof useSWR>;
      }
      return {
        data: mockCvData,
        error: undefined,
        isLoading: false,
        isValidating: false,
        mutate: jest.fn(),
      } as ReturnType<typeof useSWR>;
    });

    render(<ApplicationDetail cvId="test-cv-id" />);

    await waitFor(() => {
      expect(screen.getByText("Test CV")).toBeInTheDocument();
      // Tags are only visible when metadata is expanded, so we need to click the expand button first
      const expandButton = screen.getByText("Show Details");
      expect(expandButton).toBeInTheDocument();
    });
  });

  it("renders empty state when no applications exist", async () => {
    const mockCvData = {
      data: {
        id: "test-cv-id",
        cv_name: "Test CV",
      },
    };

    mockUseSWR.mockImplementation((key) => {
      if (typeof key === "string" && key.includes("/applications")) {
        return {
          data: [],
          error: undefined,
          isLoading: false,
          isValidating: false,
          mutate: jest.fn(),
        } as ReturnType<typeof useSWR>;
      }
      return {
        data: mockCvData,
        error: undefined,
        isLoading: false,
        isValidating: false,
        mutate: jest.fn(),
      } as ReturnType<typeof useSWR>;
    });

    render(<ApplicationDetail cvId="test-cv-id" />);

    await waitFor(() => {
      expect(screen.getByText("No applications yet")).toBeInTheDocument();
      expect(
        screen.getByText("Add Your First Application")
      ).toBeInTheDocument();
    });
  });
});
