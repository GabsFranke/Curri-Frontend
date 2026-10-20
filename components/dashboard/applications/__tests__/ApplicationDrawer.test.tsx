import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useRouter } from "next/navigation";
import type { Application, ApplicationDetail } from "@/lib/api/applications";
import { CvStatus, type CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { useApplication } from "@/hooks/useApplication";
import ApplicationDrawer, { type ApplicationDrawerProps } from "../ApplicationDrawer";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));
jest.mock("@/hooks/useApplication", () => ({ useApplication: jest.fn() }));
const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/hooks/useCvThumbnail", () => ({ useCvThumbnail: () => ({ thumbnailUrl: undefined }) }));

const mockUseApplication = useApplication as jest.Mock;
const mockPush = jest.fn();

const application: Application = {
  id: "a1",
  auth0_user_id: "user-1",
  cv_metadata_id: "cv-1",
  company_name: "Stripe",
  job_title: "Frontend Engineer",
  application_date: "2026-10-15T00:00:00.000Z",
  status: "INTERVIEWING",
  stage: "INTERVIEWING",
  notes: "Second round on Friday",
  application_url: null,
  contact_person: null,
  follow_up_date: null,
  priority: null,
  source: null,
  created_at: "2026-10-15T09:00:00.000Z",
  updated_at: "2026-10-17T09:00:00.000Z",
  cv: { id: "cv-1", cv_name: "Frontend CV" },
};

const detail: ApplicationDetail = {
  ...application,
  events: [
    { id: "e1", from_status: null, to_status: "APPLIED", created_at: "2026-10-15T09:00:00.000Z" },
    { id: "e2", from_status: "APPLIED", to_status: "INTERVIEWING", created_at: "2026-10-17T09:00:00.000Z" },
  ],
};

const cvs: CvMetadata[] = [
  { id: "cv-1", auth0_user_id: "user-1", cv_name: "Frontend CV", status: CvStatus.FINALIZED, created_at: new Date(), updated_at: new Date() },
  { id: "cv-2", auth0_user_id: "user-1", cv_name: "Backend CV", status: CvStatus.DRAFT, created_at: new Date(), updated_at: new Date() },
];

const renderDrawer = (props: Partial<ApplicationDrawerProps> = {}) => {
  const allProps: ApplicationDrawerProps = {
    applicationId: "a1",
    application,
    cvs,
    onClose: jest.fn(),
    onMove: jest.fn(),
    onUpdate: jest.fn().mockResolvedValue(application),
    onDelete: jest.fn(),
    ...props,
  };
  render(<ApplicationDrawer {...allProps} />);
  return allProps;
};

const drawer = () => screen.getByRole("dialog", { name: "Stripe" });

/** Opens an EditableField by its label, replaces its value (`from`) and saves with Enter. */
const editField = (label: string, from: string, value: string) => {
  fireEvent.click(within(drawer()).getByText(label));
  const input = within(drawer()).getByDisplayValue(from);
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
};

const pick = (label: string, option: string) => {
  fireEvent.mouseDown(within(drawer()).getByRole("combobox", { name: label }));
  fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: option }));
};

beforeEach(() => {
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  mockUseApplication.mockReturnValue({ application: detail, error: undefined, isLoading: false, refresh: jest.fn() });
});

describe("ApplicationDrawer", () => {
  it("shows the application with its status, labelled by its company", () => {
    renderDrawer();

    const heading = within(drawer()).getByRole("heading", { level: 2, name: "Stripe" });
    expect(heading.nextElementSibling).toHaveTextContent("Frontend Engineer");
    expect(within(drawer()).getByRole("combobox", { name: "Status" })).toHaveTextContent("Interviewing");
    expect(within(drawer()).getByRole("button", { name: "Close application details" })).toBeInTheDocument();
  });

  it("saves a field on its own, and clears an emptied one", async () => {
    const { onUpdate } = renderDrawer();

    editField("Job title", "Frontend Engineer", "Staff Frontend Engineer");
    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith("a1", { job_title: "Staff Frontend Engineer" }));

    editField("Notes", "Second round on Friday", "");
    await waitFor(() => expect(onUpdate).toHaveBeenLastCalledWith("a1", { notes: null }));
  });

  it("refuses an empty company, and says why", async () => {
    const { onUpdate } = renderDrawer();

    editField("Company", "Stripe", "  ");

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("An application needs a company.", "error"));
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("moves it from the status select, and saves priority and the CV it was sent with", async () => {
    const { onMove, onUpdate } = renderDrawer();

    pick("Status", "Offer received");
    expect(onMove).toHaveBeenCalledWith("a1", "OFFER");

    pick("Priority", "High");
    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith("a1", { priority: "HIGH" }));

    pick("CV", "No CV");
    await waitFor(() => expect(onUpdate).toHaveBeenLastCalledWith("a1", { cv_id: null }));
  });

  it("opens the CV it was sent with", () => {
    renderDrawer();

    fireEvent.click(within(drawer()).getByRole("button", { name: "Open CV" }));

    expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1");
  });

  it("shows its history, oldest first", () => {
    renderDrawer();

    const history = within(drawer()).getByRole("region", { name: "History" });
    const items = within(history).getAllByRole("listitem");
    expect(items.map((item) => item.querySelector("p")?.textContent)).toEqual([
      "Added as Applied",
      "Moved from Applied to Interviewing",
    ]);
    expect(items[1]).toHaveTextContent(/Oct 17, 2026/);
  });

  it("puts a select back when saving fails", async () => {
    const onUpdate = jest.fn().mockRejectedValue(new Error("500"));
    renderDrawer({ onUpdate });

    pick("Priority", "Low");

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Could not save the priority. Please try again.", "error"));
    expect(within(drawer()).getByRole("combobox", { name: "Priority" })).toHaveTextContent("Not set");
  });

  it("asks the page to delete it", () => {
    const { onDelete } = renderDrawer();

    fireEvent.click(within(drawer()).getByRole("button", { name: "Delete application" }));

    expect(onDelete).toHaveBeenCalledWith(application);
  });
});
