import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useRouter } from "next/navigation";
import type { Application, ApplicationDetail } from "@/lib/api/applications";
import { CvStatus, type CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { useApplication } from "@/hooks/useApplication";
import { createAppTheme } from "@/styles/theme";
import ApplicationDrawer, { type ApplicationDrawerProps } from "../ApplicationDrawer";

const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);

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
  posting_id: null,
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
  const view = render(<ApplicationDrawer {...allProps} />, { wrapper: ThemeWrapper });
  const rerender = (changes: Partial<ApplicationDrawerProps>) =>
    view.rerender(<ApplicationDrawer {...allProps} {...changes} />);
  return { ...allProps, rerender };
};

const drawer = () => screen.getByRole("dialog", { name: "Frontend Engineer" });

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

afterEach(() => {
  jest.restoreAllMocks();
});

beforeEach(() => {
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  mockUseApplication.mockReturnValue({ application: detail, error: undefined, isLoading: false, refresh: jest.fn() });
});

describe("ApplicationDrawer", () => {
  it("shows the application with its status, labelled by its job title", () => {
    renderDrawer();

    const heading = within(drawer()).getByRole("heading", { level: 2, name: "Frontend Engineer" });
    expect(heading.nextElementSibling).toHaveTextContent("Stripe");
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

  it("edits each text field from the keyboard, and gives the focus back when the edit ends", async () => {
    const { onUpdate } = renderDrawer();
    const field = (label: string) => within(drawer()).getByRole("button", { name: `Edit ${label}` });

    // Each field is a button of its own that Tab reaches, in the drawer's order, and says its value.
    const labels = ["Company", "Job title", "Source", "Contact person", "Posting link", "Notes"];
    expect(within(drawer()).getAllByRole("button", { name: /^Edit / })).toEqual(labels.map(field));
    labels.forEach((label) => expect(field(label)).toHaveAttribute("tabindex", "0"));
    expect(field("Job title")).toHaveAccessibleDescription("Frontend Engineer");

    // A browser clicks a focused button on Enter or Space; jsdom leaves that step out.
    field("Job title").focus();
    fireEvent.click(field("Job title"));
    const title = within(drawer()).getByRole("textbox", { name: "Job title" });
    expect(title).toHaveFocus();
    fireEvent.keyDown(title, { key: "Escape" });
    expect(field("Job title")).toHaveFocus();

    fireEvent.click(field("Source"));
    const source = within(drawer()).getByRole("textbox", { name: "Source" });
    fireEvent.change(source, { target: { value: "Referral" } });
    fireEvent.keyDown(source, { key: "Enter" });
    await waitFor(() => expect(field("Source")).toHaveFocus());
    expect(onUpdate).toHaveBeenCalledWith("a1", { source: "Referral" });

    // Left with Tab for the next field: the focus stays there.
    jest.spyOn(document, "hasFocus").mockReturnValue(true);
    fireEvent.click(field("Company"));
    fireEvent.change(within(drawer()).getByRole("textbox", { name: "Company" }), { target: { value: "Stripe Inc" } });
    field("Job title").focus();
    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith("a1", { company_name: "Stripe Inc" }));
    await waitFor(() => expect(field("Company")).toBeInTheDocument());
    expect(field("Job title")).toHaveFocus();
  });

  it("gives the focus back from the drawer itself, which takes it while a field saves", async () => {
    let finish: () => void = () => undefined;
    const onUpdate = jest.fn(() => new Promise<Application>((resolve) => (finish = () => resolve(application))));
    renderDrawer({ onUpdate });

    fireEvent.click(within(drawer()).getByRole("button", { name: "Edit Source" }));
    const source = within(drawer()).getByRole("textbox", { name: "Source" });
    fireEvent.change(source, { target: { value: "Referral" } });
    fireEvent.keyDown(source, { key: "Enter" });
    // A browser lets go of the focus of the input disabled while it saves, and the drawer's focus trap takes it.
    drawer().focus();
    await act(async () => finish());

    expect(onUpdate).toHaveBeenCalledWith("a1", { source: "Referral" });
    expect(within(drawer()).getByRole("button", { name: "Edit Source" })).toHaveFocus();
  });

  it("saves what was typed when focus leaves the field", async () => {
    const { onUpdate } = renderDrawer();

    fireEvent.click(within(drawer()).getByText("Source"));
    const input = within(drawer()).getByPlaceholderText("e.g., LinkedIn, Referral");
    fireEvent.change(input, { target: { value: "Referral" } });
    fireEvent.focusOut(input, { relatedTarget: document.body });

    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith("a1", { source: "Referral" }));
  });

  it("saves what was typed before the drawer closes", async () => {
    const { onUpdate, onClose } = renderDrawer();

    fireEvent.click(within(drawer()).getByText("Contact person"));
    const input = within(drawer()).getByPlaceholderText("Recruiter or hiring manager");
    fireEvent.change(input, { target: { value: "Dana Kim" } });
    expect(input).toHaveFocus();
    // jsdom says the page has no focus while an element blurs; a browser keeps it.
    jest.spyOn(document, "hasFocus").mockReturnValue(true);
    fireEvent.click(within(drawer()).getByRole("button", { name: "Close application details" }));

    expect(onUpdate).toHaveBeenCalledWith("a1", { contact_person: "Dana Kim" });
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps a field open, unsaved, when another window takes the focus", () => {
    const { onUpdate } = renderDrawer();

    fireEvent.click(within(drawer()).getByText("Source"));
    const input = within(drawer()).getByPlaceholderText("e.g., LinkedIn, Referral");
    fireEvent.change(input, { target: { value: "Referral" } });
    jest.spyOn(document, "hasFocus").mockReturnValue(false);
    fireEvent.focusOut(input, { relatedTarget: null });

    expect(onUpdate).not.toHaveBeenCalled();
    expect(within(drawer()).getByDisplayValue("Referral")).toBeInTheDocument();
  });

  it("opens another application with its own fields, never the text typed in the last one", () => {
    const { rerender } = renderDrawer();
    fireEvent.click(within(drawer()).getByText("Job title"));
    fireEvent.change(within(drawer()).getByDisplayValue("Frontend Engineer"), { target: { value: "Half typed" } });

    const linear = { ...application, id: "a2", company_name: "Linear", job_title: "Product Engineer" };
    mockUseApplication.mockReturnValue({ application: { ...linear, events: [] }, error: undefined, isLoading: false, refresh: jest.fn() });
    rerender({ applicationId: "a2", application: linear });

    const second = screen.getByRole("dialog", { name: "Product Engineer" });
    expect(within(second).queryByDisplayValue("Half typed")).not.toBeInTheDocument();
    expect(within(second).getAllByText("Product Engineer").length).toBeGreaterThan(0);
  });

  it("cancels only the field on Escape, not the drawer", () => {
    const { onUpdate, onClose } = renderDrawer();

    fireEvent.click(within(drawer()).getByText("Job title"));
    const input = within(drawer()).getByDisplayValue("Frontend Engineer");
    fireEvent.change(input, { target: { value: "Something else" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onClose).not.toHaveBeenCalled();
    expect(onUpdate).not.toHaveBeenCalled();
    expect(within(drawer()).queryByDisplayValue("Something else")).not.toBeInTheDocument();
    expect(within(drawer()).getAllByText("Frontend Engineer").length).toBeGreaterThan(0);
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

  it("asks in place before deleting it, with no dialog, then deletes it", async () => {
    const onDelete = jest.fn().mockResolvedValue(true);
    renderDrawer({ onDelete });

    fireEvent.click(within(drawer()).getByRole("button", { name: "Delete application" }));
    const confirm = within(drawer()).getByRole("group", { name: "Delete the application to Stripe?" });
    expect(confirm).toHaveTextContent("Its history goes with it. You can't undo this.");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(within(confirm).getByRole("button", { name: "Delete" })).toHaveFocus();
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalledWith(application);
    await waitFor(() => expect(within(drawer()).queryByRole("group", { name: /^Delete the application/ })).not.toBeInTheDocument());
  });

  it("keeps it on Keep or Escape, focus back on Delete application", () => {
    const { onDelete } = renderDrawer();
    const deleteButton = within(drawer()).getByRole("button", { name: "Delete application" });

    fireEvent.click(deleteButton);
    fireEvent.click(within(drawer()).getByRole("button", { name: "Keep" }));
    expect(within(drawer()).queryByRole("group", { name: /^Delete the application/ })).not.toBeInTheDocument();
    expect(deleteButton).toHaveFocus();

    fireEvent.click(deleteButton);
    fireEvent.keyDown(within(drawer()).getByRole("button", { name: "Delete" }), { key: "Escape" });
    expect(within(drawer()).queryByRole("group", { name: /^Delete the application/ })).not.toBeInTheDocument();
    expect(deleteButton).toHaveFocus();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("keeps the confirm open, focus on Delete, while the delete is on its way and when it fails", async () => {
    let finish: (deleted: boolean) => void = () => undefined;
    const onDelete = jest.fn(() => new Promise<boolean>((resolve) => (finish = resolve)));
    renderDrawer({ onDelete });

    fireEvent.click(within(drawer()).getByRole("button", { name: "Delete application" }));
    const deleteButton = within(drawer()).getByRole("button", { name: "Delete" });
    fireEvent.click(deleteButton);
    expect(deleteButton).toHaveAttribute("aria-disabled", "true");
    expect(deleteButton).toHaveFocus();
    fireEvent.click(deleteButton);
    expect(onDelete).toHaveBeenCalledTimes(1);

    await act(async () => finish(false));

    expect(within(drawer()).getByRole("group", { name: "Delete the application to Stripe?" })).toBeInTheDocument();
    expect(deleteButton).not.toHaveAttribute("aria-disabled");
  });
  it("is a panel on the right with a 56px header: the company's tile, the job title, the company and Close", () => {
    const { onClose } = renderDrawer();

    const header = within(drawer()).getByRole("heading", { level: 2, name: "Frontend Engineer" }).parentElement?.parentElement as HTMLElement;
    expect(header).toHaveStyle({ height: "56px" });
    expect(header).toHaveTextContent("SFrontend EngineerStripe");
    // The page behind is dimmed.
    expect(document.querySelector(".MuiBackdrop-root")).not.toHaveClass("MuiBackdrop-invisible");
    fireEvent.click(within(header).getByRole("button", { name: "Close application details" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("titles the header with the company when the application has no job title", () => {
    const untitled = { ...application, job_title: null };
    mockUseApplication.mockReturnValue({ application: { ...detail, job_title: null }, error: undefined, isLoading: false, refresh: jest.fn() });
    renderDrawer({ application: untitled });

    const heading = screen.getByRole("heading", { level: 2, name: "Stripe" });
    expect(heading.nextElementSibling).toBeNull();
    expect(screen.getByRole("dialog", { name: "Stripe" })).toBeInTheDocument();
  });

  describe("adding", () => {
    const renderAdding = (props: Partial<ApplicationDrawerProps> = {}) =>
      renderDrawer({
        applicationId: null,
        application: undefined,
        adding: true,
        onCreate: jest.fn().mockResolvedValue({ ...application, id: "new", company_name: "Linear" }),
        onCreated: jest.fn(),
        onCancelAdd: jest.fn(),
        ...props,
      });
    const panel = () => screen.getByRole("dialog", { name: "Add application" });

    it("opens empty, with Sent with on the page's CV and that CV's job filled in", () => {
      renderAdding({ defaultCvId: null });
      expect(within(panel()).getByRole("textbox", { name: "Company" })).toHaveValue("");
      expect(within(panel()).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("No CV");
    });

    it("adds the application sent with the CV chosen, then hands it to the page", async () => {
      const { onCreate, onCreated } = renderAdding();
      fireEvent.change(within(panel()).getByRole("textbox", { name: "Company" }), { target: { value: "Linear" } });
      fireEvent.mouseDown(within(panel()).getByRole("combobox", { name: "Sent with" }));
      fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Backend CV" }));

      await act(async () => {
        fireEvent.click(within(panel()).getByRole("button", { name: "Add application" }));
      });

      expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ company_name: "Linear", cv_id: "cv-2" }));
      expect(mockShowSnackbar).toHaveBeenCalledWith("Added Linear", "success");
      expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: "new" }));
    });

    it("asks for a company before adding", async () => {
      const { onCreate } = renderAdding();

      await act(async () => {
        fireEvent.click(within(panel()).getByRole("button", { name: "Add application" }));
      });

      expect(onCreate).not.toHaveBeenCalled();
      expect(within(panel()).getByText("Company name is required")).toBeInTheDocument();
    });

    it("cancels from its foot or its header", () => {
      const { onCancelAdd, onClose } = renderAdding();

      fireEvent.click(within(panel()).getByRole("button", { name: "Cancel" }));
      fireEvent.click(within(panel()).getByRole("button", { name: "Close Add application" }));

      expect(onCancelAdd).toHaveBeenCalledTimes(2);
      expect(onClose).not.toHaveBeenCalled();
    });

    it("ignores Escape and the Close button while it is saving, and closes again after", async () => {
      let finish: (created: Application) => void = () => {};
      const onCreate = jest.fn().mockReturnValue(new Promise<Application>((resolve) => (finish = resolve)));
      const { onCancelAdd } = renderAdding({ onCreate });
      fireEvent.change(within(panel()).getByRole("textbox", { name: "Company" }), { target: { value: "Linear" } });
      await act(async () => {
        fireEvent.click(within(panel()).getByRole("button", { name: "Add application" }));
      });
      expect(within(panel()).getByRole("button", { name: "Adding..." })).toBeDisabled();

      fireEvent.keyDown(panel(), { key: "Escape" });
      fireEvent.click(within(panel()).getByRole("button", { name: "Close Add application" }));
      expect(onCancelAdd).not.toHaveBeenCalled();

      await act(async () => finish({ ...application, id: "new", company_name: "Linear" }));
      fireEvent.click(within(panel()).getByRole("button", { name: "Close Add application" }));
      expect(onCancelAdd).toHaveBeenCalledTimes(1);
    });

    it("gives its place to the application once one is open", () => {
      const { rerender } = renderAdding();
      rerender({ applicationId: "a1", application });

      expect(screen.queryByRole("dialog", { name: "Add application" })).not.toBeInTheDocument();
      expect(drawer()).toBeInTheDocument();
    });
  });
});
