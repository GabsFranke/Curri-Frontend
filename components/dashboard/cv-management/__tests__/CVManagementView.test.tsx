import React from "react";
import { render, screen } from "@testing-library/react";
import CVManagementView from "../CVManagementView";
import { useCVManagementStore } from "@/store/cvManagementStore";

// Mock dependencies
jest.mock("@/store/cvManagementStore");
jest.mock("../ApplicationDetail", () => {
  return function MockApplicationDetail({ cvId }: { cvId: string | null }) {
    return (
      <div data-testid="application-detail">
        ApplicationDetail - CV: {cvId || "none"}
      </div>
    );
  };
});

const mockUseCVManagementStore = useCVManagementStore as jest.MockedFunction<
  typeof useCVManagementStore
>;

describe("CVManagementView", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Default store state
    mockUseCVManagementStore.mockReturnValue({
      selectedCvId: null,
      setSelectedCv: jest.fn(),
      filters: {
        searchQuery: "",
        tags: [],
        favorites: false,
        status: [],
      },
      sortBy: "updated_at",
      sortOrder: "desc",
      setSearchQuery: jest.fn(),
      setTagFilter: jest.fn(),
      setFavoriteFilter: jest.fn(),
      setStatusFilter: jest.fn(),
      setSorting: jest.fn(),
      clearFilters: jest.fn(),
    });
  });

  it("renders application detail view", () => {
    render(<CVManagementView />);

    expect(screen.getByTestId("application-detail")).toBeInTheDocument();
  });

  it("passes selectedCvId to ApplicationDetail", () => {
    mockUseCVManagementStore.mockReturnValue({
      selectedCvId: "cv-123",
      setSelectedCv: jest.fn(),
      filters: {
        searchQuery: "",
        tags: [],
        favorites: false,
        status: [],
      },
      sortBy: "updated_at",
      sortOrder: "desc",
      setSearchQuery: jest.fn(),
      setTagFilter: jest.fn(),
      setFavoriteFilter: jest.fn(),
      setStatusFilter: jest.fn(),
      setSorting: jest.fn(),
      clearFilters: jest.fn(),
    });

    render(<CVManagementView />);

    expect(screen.getByText(/CV: cv-123/)).toBeInTheDocument();
  });

  it("passes null to ApplicationDetail when no CV is selected", () => {
    render(<CVManagementView />);

    expect(screen.getByText(/CV: none/)).toBeInTheDocument();
  });
});
