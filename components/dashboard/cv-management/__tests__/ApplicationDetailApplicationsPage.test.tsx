import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { usePathname, useRouter } from "next/navigation";
import ApplicationDetail from "../ApplicationDetail";
import { APPLICATIONS_PATH, MY_CVS_PATH } from "../cvRoutes";
import { useApplicationDetail } from "@/hooks/useApplicationDetail";
import { usePanelStore } from "@/store/panelStore";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
}));

jest.mock("@/hooks/useApplicationDetail", () => ({
  useApplicationDetail: jest.fn(),
}));

jest.mock("@/hooks/useCvActions", () => ({
  useCvActions: () => ({ downloadCv: jest.fn(), finalizeCv: jest.fn() }),
}));

jest.mock("@/store/cvManagementStore", () => ({
  useCVManagementStore: jest.fn(() => ({
    selectedCvId: "store-cv",
    setSelectedCv: jest.fn(),
  })),
}));

const mockUseApplicationDetail = useApplicationDetail as jest.Mock;

const detail = {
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
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: jest.fn() });
  mockUseApplicationDetail.mockReturnValue(detail);
  usePanelStore.setState({ activePanel: null });
});

describe("ApplicationDetail on the Applications page", () => {
  it("shows the CV selected in the CV List panel, not the prop", () => {
    (usePathname as jest.Mock).mockReturnValue(APPLICATIONS_PATH);

    render(<ApplicationDetail cvId="prop-cv" />);

    expect(mockUseApplicationDetail).toHaveBeenCalledWith("store-cv");
  });

  it("uses the prop anywhere else, the My CVs gallery included", () => {
    (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);

    render(<ApplicationDetail cvId="prop-cv" />);

    expect(mockUseApplicationDetail).toHaveBeenCalledWith("prop-cv");
  });

  it("opens the CV List panel from the empty state", () => {
    (usePathname as jest.Mock).mockReturnValue("/dashboard/my-cvs/some-cv");

    render(<ApplicationDetail cvId={null} />);

    expect(screen.getByText("Select a CV to view applications")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open CV List" }));
    expect(usePanelStore.getState().activePanel).toBe("cv-lists");
  });
});
