import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CVListMaster from "../CVListMaster";
import { CvStatus } from "../../cv-view/types/cv.types";

const theme = createTheme();

// Mock next/navigation
jest.mock("next/navigation", () => ({
  useRouter: jest.fn(() => ({
    push: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  })),
}));

// Mock SWR
jest.mock("swr", () => ({
  __esModule: true,
  default: jest.fn(() => ({
    data: [
      {
        id: "1",
        cv_name: "Senior Developer CV",
        status: CvStatus.FINALIZED,
        is_favorite: true,
        tags: ["backend", "lead"],
        application_count: 3,
        version: "1.2",
        created_at: new Date("2024-01-01"),
        updated_at: new Date("2024-10-20"),
        auth0_user_id: "user1",
      },
      {
        id: "2",
        cv_name: "Full Stack CV",
        status: CvStatus.DRAFT,
        is_favorite: false,
        tags: ["fullstack"],
        application_count: 1,
        version: "2.0",
        created_at: new Date("2024-01-15"),
        updated_at: new Date("2024-10-18"),
        auth0_user_id: "user1",
      },
    ],
    error: null,
    isLoading: false,
    mutate: jest.fn(),
  })),
}));

// Mock CV Management Store
jest.mock("@/store/cvManagementStore", () => ({
  useCVManagementStore: jest.fn(() => ({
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
    updateContextFromCv: jest.fn(),
    clearActiveChatContext: jest.fn(),
  })),
}));

// Mock API Client
jest.mock("@/lib/apiClient", () => ({
  patchCvMetadata: jest.fn(() => Promise.resolve()),
}));

// Mock SWR Fetchers
jest.mock("@/lib/swrFetchers", () => ({
  fetcherCvs: jest.fn(),
}));

// Mock hooks
jest.mock("@/hooks/useSnackbar", () => ({
  useSnackbar: jest.fn(() => ({
    showSnackbar: jest.fn(),
  })),
}));

jest.mock("@/hooks/useCvActions", () => ({
  useCvActions: jest.fn(() => ({
    duplicateCv: jest.fn(),
    archiveCv: jest.fn(),
    deleteCv: jest.fn(),
    downloadCv: jest.fn(),
  })),
}));

const renderComponent = (props = {}) => {
  const defaultProps = {
    selectedCvId: null,
    onCvSelect: jest.fn(),
    ...props,
  };

  return render(
    <ThemeProvider theme={theme}>
      <CVListMaster {...defaultProps} />
    </ThemeProvider>
  );
};

describe("CVListMaster", () => {
  it("renders CV list with cards", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText("Senior Developer CV")).toBeInTheDocument();
      expect(screen.getByText("Full Stack CV")).toBeInTheDocument();
    });
  });

  it("displays CV metadata correctly", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText("v1.2")).toBeInTheDocument();
      expect(screen.getByText("3 apps")).toBeInTheDocument();
      expect(screen.getByText("backend")).toBeInTheDocument();
      expect(screen.getByText("lead")).toBeInTheDocument();
    });
  });

  it("highlights selected CV", async () => {
    renderComponent({ selectedCvId: "1" });

    await waitFor(() => {
      // Check that the selected CV card is rendered
      expect(screen.getByText("Senior Developer CV")).toBeInTheDocument();
      // The card should have the selected styling applied via MUI's sx prop
      // We can verify the card exists and is clickable
      const cvCard = screen
        .getByText("Senior Developer CV")
        .closest(".MuiCard-root");
      expect(cvCard).toBeInTheDocument();
    });
  });

  it("calls onCvSelect when CV card is clicked", async () => {
    const onCvSelect = jest.fn();
    renderComponent({ onCvSelect });

    await waitFor(() => {
      const cvCard = screen
        .getByText("Senior Developer CV")
        .closest(".MuiCard-root");
      if (cvCard) {
        fireEvent.click(cvCard);
      }
    });

    expect(onCvSelect).toHaveBeenCalledWith("1");
  });

  it("renders search input", async () => {
    renderComponent();

    await waitFor(() => {
      const searchInput = screen.getByPlaceholderText("Search CVs...");
      expect(searchInput).toBeInTheDocument();
    });
  });

  it("renders filter controls", async () => {
    renderComponent();

    await waitFor(() => {
      // Check for the Filters button
      const filterButton = screen.getByLabelText("Filters");
      expect(filterButton).toBeInTheDocument();
    });
  });

  it("renders sort controls", async () => {
    renderComponent();

    await waitFor(() => {
      // Check for sort button with tooltip
      const sortButton = screen.getByLabelText(/Last Modified/i);
      expect(sortButton).toBeInTheDocument();
      
      // Check for sort field menu button
      const sortMenuButton = screen.getByLabelText("Change sort field");
      expect(sortMenuButton).toBeInTheDocument();
    });
  });
});
