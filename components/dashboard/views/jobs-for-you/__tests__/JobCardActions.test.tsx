import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import type { JobListing } from "@/types/jobs.types";
import JobCardActions, { type JobCardActionsProps } from "../components/JobCardActions";
import { tailorCv } from "@/lib/api/jobs";
import { createApplication } from "@/lib/api/cv";
import { fetcherCvs } from "@/lib/swrFetchers";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

// The dialogs mount MUI selects and transitions in jsdom: the cold first test
// took up to 3.5s in a full parallel run and timed out at the 5s default under
// extra load.
jest.setTimeout(15_000);

jest.mock("@/lib/api/jobs", () => ({ tailorCv: jest.fn() }));
jest.mock("@/lib/api/cv", () => ({ createApplication: jest.fn() }));
jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn() }));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: () => ({ templates: [{ id: "tpl-1", name: "Modern" }], isLoading: false, error: undefined }),
}));
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ modelId: "m", provider: "openai" }) }));
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: jest.fn() }),
}));
jest.mock("@/store/chatSessionStore", () => ({
  useChatSessionStore: (selector: (state: unknown) => unknown) =>
    selector({ createSessionWithInitialAction: jest.fn() }),
}));
jest.mock("@/store/chatContextStore", () => ({
  useChatContextStore: (selector: (state: unknown) => unknown) => selector({ addJobToContext: jest.fn() }),
}));
jest.mock("@/store/userSettingsStore", () => ({
  useUserSettingsStore: () => ({ modelGroup: "fast", fastModelId: "m", qualityModelId: "m" }),
}));

const mockTailorCv = tailorCv as jest.MockedFunction<typeof tailorCv>;
const mockCreateApplication = createApplication as jest.MockedFunction<typeof createApplication>;
const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;

const makeJob = (id: string, overrides: Partial<JobListing> = {}): JobListing => ({
  id,
  source: "jsearch",
  title: "Data Engineer",
  company: "Globex",
  description: "Pipelines",
  url: `https://jobs.example.com/${id}`,
  location: "Remote",
  postedDate: "2026-10-01T00:00:00.000Z",
  ...overrides,
});

const cvRow = (id: string, name: string, jobPostUrl?: string) => ({
  id,
  auth0_user_id: "user-1",
  cv_name: name,
  job_post_url: jobPostUrl,
  created_at: new Date("2026-01-01"),
  updated_at: new Date("2026-01-01"),
});

function renderActions(props: Partial<JobCardActionsProps> & { job: JobListing }) {
  const allProps: JobCardActionsProps = {
    isSaved: false,
    onToggleSave: jest.fn().mockResolvedValue(undefined),
    ...props,
  };
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <JobCardActions {...allProps} />
    </SWRConfig>
  );
  return allProps;
}

let openSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockFetcherCvs.mockResolvedValue([]);
  openSpy = jest.spyOn(window, "open").mockReturnValue(null);
});

afterEach(() => {
  openSpy.mockRestore();
});

describe("JobCardActions: Apply", () => {
  it("opens the posting in a new tab, then records an APPLIED application on the chosen CV", async () => {
    const job = makeJob("apply-1");
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV"), cvRow("cv-2", "Globex CV", job.url)] as never);
    mockCreateApplication.mockResolvedValue({} as never);
    renderActions({ job });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(openSpy).toHaveBeenCalledWith("https://jobs.example.com/apply-1", "_blank", "noopener,noreferrer");
    const dialog = await screen.findByRole("dialog", { name: "Track this application?" });
    const select = await within(dialog).findByRole("combobox", { name: "CV used" });
    await waitFor(() => expect(select).toHaveValue("cv-2"));

    fireEvent.change(select, { target: { value: "cv-1" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Track application" }));

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Application tracked", "success"));
    expect(mockCreateApplication).toHaveBeenCalledWith("cv-1", {
      company_name: "Globex",
      job_title: "Data Engineer",
      application_date: expect.any(String),
      status: "APPLIED",
      application_url: "https://jobs.example.com/apply-1",
      source: "jobs-for-you",
      notes: "Applied via Jobs For You",
    });
    const body = mockCreateApplication.mock.calls[0][1];
    expect(Number.isNaN(Date.parse(body.application_date))).toBe(false);
    expect(openSpy.mock.invocationCallOrder[0]).toBeLessThan(mockCreateApplication.mock.invocationCallOrder[0]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("preselects the CV tailored for this job in this session", async () => {
    const job = makeJob("apply-2");
    mockFetcherCvs.mockResolvedValue([cvRow("cv-old", "Old CV", job.url), cvRow("cv-new", "New CV")] as never);
    mockTailorCv.mockResolvedValue({
      cvId: "cv-new",
      cvName: "New CV",
      created: true,
      job: { jobTitle: job.title, companyName: job.company, jobDescription: "d", jobPostUrl: job.url },
    });
    renderActions({ job });

    fireEvent.click(screen.getByRole("button", { name: "Tailor CV" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create CV" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-new"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const select = await screen.findByRole("combobox", { name: "CV used" });
    await waitFor(() => expect(select).toHaveValue("cv-new"));
  });

  it("keeps the dialog open when recording fails, and Skip records nothing", async () => {
    const job = makeJob("apply-3");
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", job.url)] as never);
    mockCreateApplication.mockRejectedValue({ statusCode: 500, errorData: { message: "Server error" } });
    renderActions({ job });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(within(dialog).getByRole("combobox", { name: "CV used" })).toHaveValue("cv-1"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Track application" }));

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Server error", "error"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    // The snackbar fires before the render that re-enables Skip.
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Skip" })).toBeEnabled());
    fireEvent.click(within(dialog).getByRole("button", { name: "Skip" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
  });

  it("offers a Tailor shortcut instead of recording when the user has no CVs", async () => {
    const job = makeJob("apply-4");
    renderActions({ job });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("Create a tailored CV to track applications.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Track application" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Tailor CV" }));

    expect(await screen.findByRole("dialog", { name: "Tailor your CV" })).toBeInTheDocument();
    expect(mockCreateApplication).not.toHaveBeenCalled();
  });

  it("disables Apply when the job has no http(s) link", () => {
    renderActions({ job: makeJob("apply-5", { url: "" }) });
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  });

  it.each(["javascript:alert(1)", "ms-msdt:/id PCWDiagnostic /skip force"])("does not open a %s link", (url) => {
    renderActions({ job: makeJob("apply-6", { url }) });
    const button = screen.getByRole("button", { name: "Apply" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(openSpy).not.toHaveBeenCalled();
  });
});

describe("JobCardActions: Save", () => {
  it("toggles optimistically and passes the next state", async () => {
    const job = makeJob("save-1");
    const { onToggleSave } = renderActions({ job });

    fireEvent.click(screen.getByRole("button", { name: "Save job" }));

    expect(onToggleSave).toHaveBeenCalledWith(job, true);
    expect(await screen.findByRole("button", { name: "Remove from saved jobs" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("rolls back and shows the error when saving fails", async () => {
    const job = makeJob("save-2");
    let rejectSave: (reason: unknown) => void = () => undefined;
    const onToggleSave = jest.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectSave = reject;
        })
    );
    renderActions({ job, onToggleSave });

    fireEvent.click(screen.getByRole("button", { name: "Save job" }));

    const pressed = screen.getByRole("button", { name: "Remove from saved jobs" });
    expect(pressed).toHaveAttribute("aria-pressed", "true");
    expect(pressed).toBeDisabled();

    await act(async () => {
      rejectSave({
        statusCode: 409,
        errorData: { message: { code: "SAVED_JOBS_LIMIT", message: "You can save up to 200 jobs" } },
      });
    });

    expect(screen.getByRole("button", { name: "Save job" })).toHaveAttribute("aria-pressed", "false");
    expect(mockShowSnackbar).toHaveBeenCalledWith("You can save up to 200 jobs", "error");
  });

  it("unsaves a saved job", async () => {
    const job = makeJob("save-3");
    const { onToggleSave } = renderActions({ job, isSaved: true });

    fireEvent.click(screen.getByRole("button", { name: "Remove from saved jobs" }));

    expect(onToggleSave).toHaveBeenCalledWith(job, false);
    expect(await screen.findByRole("button", { name: "Save job" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("JobCardActions: Not interested", () => {
  it("calls onHide with the job", () => {
    const job = makeJob("hide-1");
    const onHide = jest.fn();
    renderActions({ job, onHide });

    fireEvent.click(screen.getByRole("button", { name: "Not interested" }));

    expect(onHide).toHaveBeenCalledWith(job);
  });

  it("is omitted when onHide is not given (Saved Jobs tab)", () => {
    renderActions({ job: makeJob("hide-2") });
    expect(screen.queryByRole("button", { name: "Not interested" })).not.toBeInTheDocument();
  });
});
