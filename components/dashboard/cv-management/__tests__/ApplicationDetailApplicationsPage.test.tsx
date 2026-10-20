import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { usePathname, useRouter } from "next/navigation";
import ApplicationDetail from "../ApplicationDetail";
import { APPLICATIONS_PATH, MY_CVS_PATH } from "../cvRoutes";
import { useApplicationDetail } from "@/hooks/useApplicationDetail";
import { usePanelStore } from "@/store/panelStore";
import { CvStatus } from "@/components/dashboard/cv-view/types/cv.types";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
}));

jest.mock("@/hooks/useApplicationDetail", () => ({
  useApplicationDetail: jest.fn(),
}));

const mockDownloadCv = jest.fn();
const mockFinalizeCv = jest.fn();
jest.mock("@/hooks/useCvActions", () => ({
  useCvActions: () => ({ downloadCv: mockDownloadCv, finalizeCv: mockFinalizeCv }),
}));

jest.mock("@/hooks/useCvThumbnail", () => ({
  useCvThumbnail: () => ({ thumbnailUrl: undefined }),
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

const cv = {
  id: "store-cv",
  cv_name: "Frontend CV",
  job_title: "Junior Frontend Developer",
  company_name: "Talent Journey",
  status: CvStatus.DRAFT,
  tags: [],
};

const application = {
  id: "app-1",
  cv_metadata_id: "store-cv",
  company_name: "micro1",
  job_title: "AI/ML Engineer",
  application_date: new Date("2026-10-19T12:00:00"),
  status: "APPLIED",
  notes: null,
  application_url: null,
  contact_person: null,
  follow_up_date: null,
  priority: null,
  source: null,
  created_at: new Date("2026-10-19T12:00:00"),
  updated_at: new Date("2026-10-19T12:00:00"),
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

    expect(screen.getByRole("heading", { level: 1, name: "Applications" })).toBeInTheDocument();
    expect(screen.getByText("Select a CV to view applications")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open CV List" }));
    expect(usePanelStore.getState().activePanel).toBe("cv-lists");
  });
});

describe("ApplicationDetail's CV card", () => {
  beforeEach(() => {
    (usePathname as jest.Mock).mockReturnValue(APPLICATIONS_PATH);
  });

  it("shows the CV's status and job, and opens the CV List panel from Change CV", () => {
    mockUseApplicationDetail.mockReturnValue({ ...detail, cv });

    render(<ApplicationDetail cvId={null} />);

    expect(screen.getByText("Frontend CV")).toBeInTheDocument();
    // The name's label is hidden from sight only
    expect(screen.getByText("CV name")).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("Junior Frontend Developer at Talent Journey")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Change CV" }));
    expect(usePanelStore.getState().activePanel).toBe("cv-lists");
  });

  it("offers Finalize PDF until the CV is finalized", () => {
    mockUseApplicationDetail.mockReturnValue({ ...detail, cv });

    render(<ApplicationDetail cvId={null} />);

    expect(screen.queryByRole("button", { name: "Download PDF" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Finalize PDF" }));
    expect(mockFinalizeCv).toHaveBeenCalledWith("store-cv");
  });

  it("offers Download PDF once the CV is finalized", async () => {
    mockUseApplicationDetail.mockReturnValue({ ...detail, cv: { ...cv, status: CvStatus.FINALIZED } });

    render(<ApplicationDetail cvId={null} />);

    expect(screen.queryByRole("button", { name: "Finalize PDF" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    await waitFor(() => expect(mockDownloadCv).toHaveBeenCalledWith("store-cv"));
  });

  it("toggles the job details", () => {
    mockUseApplicationDetail.mockReturnValue({ ...detail, cv });

    render(<ApplicationDetail cvId={null} />);

    const toggle = screen.getByRole("button", { name: "Job details" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Job title")).toBeInTheDocument();
  });
});

describe("ApplicationDetail's applications", () => {
  beforeEach(() => {
    (usePathname as jest.Mock).mockReturnValue(APPLICATIONS_PATH);
  });

  it("asks before deleting an application", async () => {
    const deleteApplication = jest.fn().mockResolvedValue(undefined);
    mockUseApplicationDetail.mockReturnValue({
      ...detail,
      cv,
      applications: [application],
      deleteApplication,
    });

    render(<ApplicationDetail cvId={null} />);

    expect(screen.getByRole("heading", { level: 3, name: "micro1" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete application" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Delete application")).toBeInTheDocument();
    expect(deleteApplication).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(deleteApplication).toHaveBeenCalledWith("app-1"));
  });
});
