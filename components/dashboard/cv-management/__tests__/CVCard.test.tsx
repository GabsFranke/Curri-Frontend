import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useRouter } from "next/navigation";
import CVCard from "../CVCard";
import { APPLICATIONS_PATH, cvPath } from "../cvRoutes";
import { CvMetadata, CvStatus } from "../../cv-view/types/cv.types";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));

jest.mock("@/hooks/useCvActions", () => ({
  useCvActions: () => ({
    duplicateCv: jest.fn(),
    archiveCv: jest.fn(),
    deleteCv: jest.fn(),
    downloadCv: jest.fn(),
  }),
}));

jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

jest.mock("@/hooks/useCvThumbnail", () => ({ useCvThumbnail: () => ({ thumbnailUrl: undefined }) }));

const mockPush = jest.fn();

const cv: CvMetadata = {
  id: "cv-1",
  auth0_user_id: "user-1",
  cv_name: "Backend CV",
  status: CvStatus.DRAFT,
  created_at: new Date("2026-01-01"),
  updated_at: new Date("2026-01-02"),
};

const renderCard = (props: Partial<React.ComponentProps<typeof CVCard>> = {}) => {
  const onSelect = jest.fn();
  render(
    <CVCard cv={cv} isSelected={false} onSelect={onSelect} onFavoriteToggle={jest.fn()} {...props} />
  );
  return { onSelect };
};

const card = () => screen.getByText("Backend CV").closest(".MuiCard-root") as HTMLElement;

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
});

describe("CVCard", () => {
  it("goes to the Applications page filtered to the CV from its Applications button", () => {
    const { onSelect } = renderCard();

    fireEvent.click(screen.getByRole("button", { name: "Applications" }));

    expect(mockPush).toHaveBeenCalledWith(`${APPLICATIONS_PATH}?cv=cv-1`);
    // The URL filters the page: the panel's selection stays as it is.
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("opens the CV on a click by default", () => {
    const { onSelect } = renderCard();

    fireEvent.click(card());

    expect(onSelect).toHaveBeenCalledWith("cv-1");
    expect(mockPush).toHaveBeenCalledWith(cvPath("cv-1"));
  });

  it("only selects on a click with openOnSelect false", () => {
    const { onSelect } = renderCard({ openOnSelect: false });

    fireEvent.click(card());

    expect(onSelect).toHaveBeenCalledWith("cv-1");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("keeps its menu as it was: Duplicate, Archive, Delete, and no Restore", () => {
    renderCard({ cv: { ...cv, status: CvStatus.ARCHIVED } });

    fireEvent.click(screen.getByRole("button", { name: "More" }));

    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Duplicate",
      "Archive",
      "Delete",
    ]);
  });

  it("asks before deleting with the same words", () => {
    renderCard();

    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Confirm Deletion")).toBeInTheDocument();
    expect(dialog).toHaveTextContent(
      'Are you sure you want to delete the CV "Backend CV"? This action cannot be undone.'
    );
  });

  it("says before deleting that the CV's applications stay, without it", () => {
    renderCard({ cv: { ...cv, application_count: 2 } });

    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      'Are you sure you want to delete the CV "Backend CV"? Its 2 applications stay on the Applications page, ' +
        "without the CV. This action cannot be undone."
    );
  });

  it("deselects a selected CV on a click", () => {
    const { onSelect } = renderCard({ openOnSelect: false, isSelected: true });

    fireEvent.click(card());

    expect(onSelect).toHaveBeenCalledWith(null);
    expect(mockPush).not.toHaveBeenCalled();
  });
});
