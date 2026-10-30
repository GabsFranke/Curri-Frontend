import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { ThemeProvider } from "@mui/material/styles";
import { useRouter } from "next/navigation";
import { CvStatus, type CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { swrFetcher } from "@/lib/swrFetchers";
import { createAppTheme } from "@/styles/theme";
import CVHeaderCard from "../CVHeaderCard";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));
jest.mock("@/lib/swrFetchers", () => ({ swrFetcher: jest.fn() }));
const mockPatchCvMetadata = jest.fn();
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ patchCvMetadata: mockPatchCvMetadata }) }));
const mockDownloadCv = jest.fn();
const mockFinalizeCv = jest.fn();
jest.mock("@/hooks/useCvActions", () => ({
  useCvActions: () => ({ downloadCv: mockDownloadCv, finalizeCv: mockFinalizeCv }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/hooks/useCvThumbnail", () => ({ useCvThumbnail: () => ({ thumbnailUrl: undefined }) }));

const mockFetcher = swrFetcher as jest.Mock;
const mockPush = jest.fn();

const cv: CvMetadata = {
  id: "cv-1",
  auth0_user_id: "user-1",
  cv_name: "Frontend CV",
  job_title: "Junior Frontend Developer",
  company_name: "Talent Journey",
  status: CvStatus.DRAFT,
  tags: [],
  created_at: new Date(),
  updated_at: new Date(),
};

const renderCard = async (data: CvMetadata = cv) => {
  mockFetcher.mockResolvedValue(data);
  render(
    <ThemeProvider theme={createAppTheme()}>
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <CVHeaderCard cvId="cv-1" />
      </SWRConfig>
    </ThemeProvider>
  );
  await screen.findByText(data.cv_name ?? "Untitled CV");
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
});

describe("CVHeaderCard", () => {
  it("is a one-line banner: the name, status and job, then Job details, Open CV and the PDF action on the same row", async () => {
    await renderCard();

    const banner = screen.getByRole("region", { name: "The CV this page shows" });
    const row = screen.getByRole("button", { name: "Edit CV name" }).closest("section > div") as HTMLElement;
    expect(banner).toContainElement(row);
    for (const name of ["Job details", "Open CV", "Finalize PDF"]) {
      expect(row).toContainElement(screen.getByRole("button", { name }));
    }
    expect(row).toContainElement(screen.getByText("Junior Frontend Developer at Talent Journey"));
  });

  it("shows the CV's name, status and job, and opens the CV", async () => {
    await renderCard();

    expect(mockFetcher).toHaveBeenCalledWith("/api/v1/cvs/cv-1");
    // The name's label is hidden from sight only
    expect(screen.getByText("CV name")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit CV name" })).toHaveAccessibleDescription("Frontend CV");
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("Junior Frontend Developer at Talent Journey")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open CV" }));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1");
  });

  it("offers Finalize PDF until the CV is finalized", async () => {
    mockFinalizeCv.mockResolvedValue(undefined);
    await renderCard();

    expect(screen.queryByRole("button", { name: "Download PDF" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Finalize PDF" }));
    await waitFor(() => expect(mockFinalizeCv).toHaveBeenCalledWith("cv-1"));
  });

  it("offers Download PDF once the CV is finalized", async () => {
    await renderCard({ ...cv, status: CvStatus.FINALIZED });

    expect(screen.queryByRole("button", { name: "Finalize PDF" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    expect(mockDownloadCv).toHaveBeenCalledWith("cv-1");
  });

  it("toggles the job details", async () => {
    await renderCard();

    const toggle = screen.getByRole("button", { name: "Job details" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Job title")).toBeInTheDocument();
  });

  it("saves a name without the spaces around it, also from the check button", async () => {
    mockPatchCvMetadata.mockResolvedValue({});
    await renderCard();

    fireEvent.click(screen.getByText("Frontend CV"));
    fireEvent.change(screen.getByRole("textbox", { name: "CV name" }), { target: { value: "  My CV  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(mockPatchCvMetadata).toHaveBeenCalledWith("cv-1", { cv_name: "My CV" }));
  });

  it("renames the CV in place", async () => {
    mockPatchCvMetadata.mockResolvedValue({});
    await renderCard();

    fireEvent.click(screen.getByText("Frontend CV"));
    const input = screen.getByRole("textbox", { name: "CV name" });
    fireEvent.change(input, { target: { value: "Frontend CV 2026" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(mockPatchCvMetadata).toHaveBeenCalledWith("cv-1", { cv_name: "Frontend CV 2026" }));
  });
});
