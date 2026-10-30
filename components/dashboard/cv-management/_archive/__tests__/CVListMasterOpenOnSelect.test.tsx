import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import CVListMaster from "../CVListMaster";
import { cvPath } from "../cvRoutes";
import { CvStatus } from "../../cv-view/types/cv.types";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));

jest.mock("swr", () => ({
  __esModule: true,
  default: jest.fn(() => ({
    data: [
      {
        id: "1",
        cv_name: "Senior Developer CV",
        status: CvStatus.DRAFT,
        created_at: new Date("2024-01-01"),
        updated_at: new Date("2024-10-20"),
        auth0_user_id: "user1",
      },
    ],
    error: null,
    isLoading: false,
    mutate: jest.fn(),
  })),
}));

jest.mock("@/store/cvManagementStore", () => ({
  useCVManagementStore: jest.fn(() => ({
    filters: { searchQuery: "", tags: [], favorites: false, status: [] },
    sortBy: "updated_at",
    sortOrder: "desc",
    setSearchQuery: jest.fn(),
    setTagFilter: jest.fn(),
    setFavoriteFilter: jest.fn(),
    setStatusFilter: jest.fn(),
    setSorting: jest.fn(),
  })),
}));

jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn(), swrFetcher: jest.fn() }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/hooks/useCvActions", () => ({
  useCvActions: () => ({
    toggleFavorite: jest.fn(),
    duplicateCv: jest.fn(),
    archiveCv: jest.fn(),
    deleteCv: jest.fn(),
    downloadCv: jest.fn(),
  }),
}));

const clickCard = () =>
  fireEvent.click(screen.getByText("Senior Developer CV").closest(".MuiCard-root") as HTMLElement);

beforeEach(() => jest.clearAllMocks());

describe("CVListMaster openOnSelect", () => {
  it("lets a card click open the CV by default", () => {
    const onCvSelect = jest.fn();
    render(<CVListMaster selectedCvId={null} onCvSelect={onCvSelect} />);

    clickCard();

    expect(onCvSelect).toHaveBeenCalledWith("1");
    expect(mockPush).toHaveBeenCalledWith(cvPath("1"));
  });

  it("passes openOnSelect false to its cards: a click only selects", () => {
    const onCvSelect = jest.fn();
    render(<CVListMaster selectedCvId={null} onCvSelect={onCvSelect} openOnSelect={false} />);

    clickCard();

    expect(onCvSelect).toHaveBeenCalledWith("1");
    expect(mockPush).not.toHaveBeenCalled();
  });
});
