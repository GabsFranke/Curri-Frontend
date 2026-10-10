import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import type { FeedItem, JobListing, JobMatchScore, JobState } from "@/types/jobs.types";
import JobCardActions, { type JobCardActionsProps } from "../components/JobCardActions";
import { markApplied, tailorPosting } from "@/lib/api/jobs";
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

jest.mock("@/lib/api/jobs", () => ({ tailorPosting: jest.fn(), markApplied: jest.fn() }));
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

const mockTailorPosting = tailorPosting as jest.MockedFunction<typeof tailorPosting>;
const mockMarkApplied = markApplied as jest.MockedFunction<typeof markApplied>;
const mockCreateApplication = createApplication as jest.MockedFunction<typeof createApplication>;
const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;

const FOUND_AT = "2026-10-01T00:00:00.000Z";

const makeState = (overrides: Partial<JobState> = {}): JobState => ({
  firstFoundAt: FOUND_AT,
  lastFoundAt: FOUND_AT,
  seenAt: null,
  savedAt: null,
  hiddenAt: null,
  appliedAt: null,
  tailoredCvId: null,
  ...overrides,
});

const makeMatch = (jobId: string): JobMatchScore => ({
  jobId,
  source: "jsearch",
  jobTitle: "Data Engineer",
  company: "Globex",
  overall: 82,
  tier: "strong",
  mustHaveSkills: 80,
  niceToHaveSkills: 70,
  experience: 90,
  domain: 80,
  roleFit: 85,
  breakdown: [],
  matchedMustHaveSkills: [],
  missingMustHaveSkills: [],
  matchedNiceToHaveSkills: [],
  missingNiceToHaveSkills: [],
  fitInsight: "Strong fit.",
  scoredAt: FOUND_AT,
});

const makeItem = (
  id: string,
  overrides: { job?: Partial<JobListing>; state?: Partial<JobState>; match?: JobMatchScore | null } = {}
): FeedItem => ({
  postingId: `posting-${id}`,
  job: {
    id,
    source: "jsearch",
    title: "Data Engineer",
    company: "Globex",
    description: "Pipelines",
    url: `https://jobs.example.com/${id}`,
    location: "Remote",
    postedDate: FOUND_AT,
    ...overrides.job,
  },
  state: makeState(overrides.state),
  isNew: false,
  isStale: false,
  providerLastSeenAt: FOUND_AT,
  match: overrides.match ?? null,
  scoreOutdated: false,
});

const cvRow = (id: string, name: string, jobPostUrl?: string) => ({
  id,
  auth0_user_id: "user-1",
  cv_name: name,
  job_post_url: jobPostUrl,
  created_at: new Date("2026-01-01"),
  updated_at: new Date("2026-01-01"),
});

const apiError = (statusCode: number, message: unknown) => ({
  name: "ApiError",
  message: "[object Object]",
  statusCode,
  errorData: { statusCode, message },
});

function renderActions(props: Partial<JobCardActionsProps> & { item: FeedItem }) {
  const allProps: JobCardActionsProps = {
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

/** Chooses an option of an MUI select (a listbox, not a native select). */
const choose = (select: HTMLElement, option: string) => {
  fireEvent.mouseDown(select);
  fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: option }));
};

beforeEach(() => {
  jest.clearAllMocks();
  mockFetcherCvs.mockResolvedValue([]);
  openSpy = jest.spyOn(window, "open").mockReturnValue(null);
});

afterEach(() => {
  openSpy.mockRestore();
});

describe("JobCardActions: Apply", () => {
  it("opens the posting, records an APPLIED application on the chosen CV, then marks the job applied", async () => {
    const item = makeItem("apply-1");
    const appliedState = makeState({ appliedAt: "2026-10-08T10:00:00.000Z" });
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV"), cvRow("cv-2", "Globex CV", item.job.url)] as never);
    mockCreateApplication.mockResolvedValue({} as never);
    mockMarkApplied.mockResolvedValue({ postingId: item.postingId, state: appliedState });
    const onApplied = jest.fn();
    renderActions({ item, onApplied });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(openSpy).toHaveBeenCalledWith("https://jobs.example.com/apply-1", "_blank", "noopener,noreferrer");
    const dialog = await screen.findByRole("dialog", { name: "Track this application?" });
    expect(dialog).toHaveAccessibleDescription("Data Engineer at Globex");
    const select = await within(dialog).findByRole("combobox", { name: "CV used" });
    await waitFor(() => expect(select).toHaveTextContent("Globex CV"));
    expect(dialog.querySelector("select")).toBeNull();

    choose(select, "Main CV");
    expect(select).toHaveTextContent("Main CV");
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
    expect(mockMarkApplied).toHaveBeenCalledWith("posting-apply-1");
    expect(openSpy.mock.invocationCallOrder[0]).toBeLessThan(mockCreateApplication.mock.invocationCallOrder[0]);
    expect(mockCreateApplication.mock.invocationCallOrder[0]).toBeLessThan(mockMarkApplied.mock.invocationCallOrder[0]);
    expect(onApplied).toHaveBeenCalledWith(item, appliedState);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("preselects the CV tailored for this job over one that only links its URL", async () => {
    const item = makeItem("apply-2", { state: { tailoredCvId: "cv-tailored" } });
    mockFetcherCvs.mockResolvedValue([
      cvRow("cv-linked", "Linked CV", item.job.url),
      cvRow("cv-tailored", "Tailored CV"),
    ] as never);
    renderActions({ item });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const select = await screen.findByRole("combobox", { name: "CV used" });
    await waitFor(() => expect(select).toHaveTextContent("Tailored CV"));
  });

  it("keeps the application when marking applied fails, and a retry only marks applied", async () => {
    const item = makeItem("apply-3");
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", item.job.url)] as never);
    mockCreateApplication.mockResolvedValue({} as never);
    mockMarkApplied
      .mockRejectedValueOnce(apiError(500, "Server error"))
      .mockResolvedValueOnce({ postingId: item.postingId, state: makeState({ appliedAt: FOUND_AT }) });
    const onApplied = jest.fn();
    renderActions({ item, onApplied });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(within(dialog).getByRole("combobox", { name: "CV used" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Track application" }));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not mark this job as applied. Please try again.", "error")
    );
    expect(await within(dialog).findByText(/Retry to mark this job as applied/)).toBeInTheDocument();
    expect(within(dialog).getByRole("combobox", { name: "CV used" })).toHaveAttribute("aria-disabled", "true");
    expect(onApplied).not.toHaveBeenCalled();

    const retry = within(dialog).getByRole("button", { name: "Mark as applied" });
    await waitFor(() => expect(retry).toBeEnabled());
    fireEvent.click(retry);

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Application tracked", "success"));
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(mockMarkApplied).toHaveBeenCalledTimes(2);
    expect(onApplied).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps the dialog open when recording fails, marks nothing, and Skip records nothing", async () => {
    const item = makeItem("apply-4");
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", item.job.url)] as never);
    mockCreateApplication.mockRejectedValue(apiError(500, "Server error"));
    renderActions({ item });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(within(dialog).getByRole("combobox", { name: "CV used" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Track application" }));

    // The server's text is never shown.
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not track this application. Please try again.", "error")
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mockMarkApplied).not.toHaveBeenCalled();

    // The snackbar fires before the render that re-enables Skip.
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Skip" })).toBeEnabled());
    fireEvent.click(within(dialog).getByRole("button", { name: "Skip" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(mockMarkApplied).not.toHaveBeenCalled();
  });

  it("offers a Tailor shortcut instead of recording when the user has no CVs", async () => {
    renderActions({ item: makeItem("apply-5") });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("Create a tailored CV to track applications.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Track application" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Tailor CV" }));

    expect(await screen.findByRole("dialog", { name: "Tailor your CV" })).toBeInTheDocument();
    expect(mockCreateApplication).not.toHaveBeenCalled();
    expect(mockMarkApplied).not.toHaveBeenCalled();
  });

  it("Mark as applied records only the applied state, also without a CV", async () => {
    const item = makeItem("apply-8");
    const appliedState = makeState({ appliedAt: "2026-10-08T10:00:00.000Z" });
    mockMarkApplied
      .mockRejectedValueOnce(apiError(500, "Server error"))
      .mockResolvedValueOnce({ postingId: item.postingId, state: appliedState });
    const onApplied = jest.fn();
    renderActions({ item, onApplied });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const dialog = await screen.findByRole("dialog", { name: "Track this application?" });
    expect(await within(dialog).findByText("Create a tailored CV to track applications.")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Mark as applied" }));
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not mark this job as applied. Please try again.", "error")
    );
    expect(onApplied).not.toHaveBeenCalled();

    const retry = within(dialog).getByRole("button", { name: "Mark as applied" });
    await waitFor(() => expect(retry).toBeEnabled());
    fireEvent.click(retry);

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Marked as applied", "success"));
    expect(mockMarkApplied).toHaveBeenCalledTimes(2);
    expect(mockMarkApplied).toHaveBeenCalledWith("posting-apply-8");
    expect(mockCreateApplication).not.toHaveBeenCalled();
    expect(onApplied).toHaveBeenCalledTimes(1);
    expect(onApplied).toHaveBeenCalledWith(item, appliedState);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("disables Apply when the job has no http(s) link", () => {
    renderActions({ item: makeItem("apply-6", { job: { url: "" } }) });
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  });

  it.each(["javascript:alert(1)", "ms-msdt:/id PCWDiagnostic /skip force"])("does not open a %s link", (url) => {
    renderActions({ item: makeItem("apply-7", { job: { url } }) });
    const button = screen.getByRole("button", { name: "Apply" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(openSpy).not.toHaveBeenCalled();
  });
});

describe("JobCardActions: Tailor", () => {
  it("offers an outlined Tailor CV and a text Apply while the job has no tailored CV", () => {
    renderActions({ item: makeItem("tailor-1") });
    expect(screen.getByRole("button", { name: "Tailor CV" })).toHaveClass("MuiButton-outlined");
    expect(screen.getByRole("button", { name: "Apply" })).toHaveClass("MuiButton-text");
    expect(screen.queryByRole("button", { name: "Open tailored CV" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tailor a new CV" })).not.toBeInTheDocument();
  });

  it("opens the tailored CV when the job has one", () => {
    renderActions({ item: makeItem("tailor-2", { state: { tailoredCvId: "cv-tailored" } }) });

    fireEvent.click(screen.getByRole("button", { name: "Open tailored CV" }));

    expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-tailored");
    expect(screen.queryByRole("button", { name: "Tailor CV" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockTailorPosting).not.toHaveBeenCalled();
  });

  it("sends forceNew from Tailor a new CV", async () => {
    const item = makeItem("tailor-3", { state: { tailoredCvId: "cv-tailored" } });
    mockTailorPosting.mockResolvedValue({
      cvId: "cv-second",
      cvName: "Second CV",
      created: true,
      reused: false,
      job: { jobTitle: item.job.title, companyName: item.job.company, jobDescription: "d", jobPostUrl: item.job.url },
    });
    renderActions({ item });

    fireEvent.click(screen.getByRole("button", { name: "Tailor a new CV" }));
    const dialog = await screen.findByRole("dialog", { name: "Tailor your CV" });
    fireEvent.click(within(dialog).getByRole("switch", { name: "Tailor the content with AI" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Create CV" }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-second"));
    expect(mockTailorPosting).toHaveBeenCalledWith("posting-tailor-3", { templateId: "tpl-1", forceNew: true });
  });
});

describe("JobCardActions: Save", () => {
  it("toggles optimistically and passes the item and the next state", async () => {
    const item = makeItem("save-1");
    const { onToggleSave } = renderActions({ item });

    fireEvent.click(screen.getByRole("button", { name: "Save job" }));

    expect(onToggleSave).toHaveBeenCalledWith(item, true);
    expect(await screen.findByRole("button", { name: "Remove from saved jobs" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("rolls back and shows the error when saving fails", async () => {
    const item = makeItem("save-2");
    let rejectSave: (reason: unknown) => void = () => undefined;
    const onToggleSave = jest.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectSave = reject;
        })
    );
    renderActions({ item, onToggleSave });

    fireEvent.click(screen.getByRole("button", { name: "Save job" }));

    const pressed = screen.getByRole("button", { name: "Remove from saved jobs" });
    expect(pressed).toHaveAttribute("aria-pressed", "true");
    expect(pressed).toBeDisabled();

    await act(async () => {
      rejectSave(apiError(404, { code: "JOB_NOT_FOUND", message: "Job not found" }));
    });

    expect(screen.getByRole("button", { name: "Save job" })).toHaveAttribute("aria-pressed", "false");
    expect(mockShowSnackbar).toHaveBeenCalledWith("This job is no longer in your list.", "error");
  });

  it("unsaves a saved job", async () => {
    const item = makeItem("save-3", { state: { savedAt: FOUND_AT } });
    const { onToggleSave } = renderActions({ item });

    fireEvent.click(screen.getByRole("button", { name: "Remove from saved jobs" }));

    expect(onToggleSave).toHaveBeenCalledWith(item, false);
    expect(await screen.findByRole("button", { name: "Save job" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("JobCardActions: Hide and Unhide", () => {
  it("calls onHide with the item", () => {
    const item = makeItem("hide-1");
    const onHide = jest.fn();
    renderActions({ item, onHide, onUnhide: jest.fn() });

    expect(screen.queryByRole("button", { name: "Unhide" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Not interested" }));

    expect(onHide).toHaveBeenCalledWith(item);
  });

  it("omits Not interested when onHide is not given", () => {
    renderActions({ item: makeItem("hide-2") });
    expect(screen.queryByRole("button", { name: "Not interested" })).not.toBeInTheDocument();
  });

  it("shows Unhide instead of Not interested on a hidden job", () => {
    const item = makeItem("hide-3", { state: { hiddenAt: FOUND_AT } });
    const onHide = jest.fn();
    const onUnhide = jest.fn();
    renderActions({ item, onHide, onUnhide });

    expect(screen.queryByRole("button", { name: "Not interested" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Unhide" }));

    expect(onUnhide).toHaveBeenCalledWith(item);
    expect(onHide).not.toHaveBeenCalled();
  });

  it("shows neither button on a hidden job without onUnhide", () => {
    renderActions({ item: makeItem("hide-4", { state: { hiddenAt: FOUND_AT } }), onHide: jest.fn() });
    expect(screen.queryByRole("button", { name: "Unhide" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Not interested" })).not.toBeInTheDocument();
  });
});

describe("JobCardActions: Score", () => {
  it("offers Score this job for an unscored job and passes the item", () => {
    const item = makeItem("score-1");
    const onRescore = jest.fn();
    renderActions({ item, onRescore });

    fireEvent.click(screen.getByRole("button", { name: "Score this job" }));

    expect(onRescore).toHaveBeenCalledWith(item);
  });

  it("offers Re-score this job for a scored job", () => {
    renderActions({ item: makeItem("score-2", { match: makeMatch("score-2") }), onRescore: jest.fn() });
    expect(screen.getByRole("button", { name: "Re-score this job" })).toBeInTheDocument();
  });

  it("is omitted when onRescore is not given", () => {
    renderActions({ item: makeItem("score-3") });
    expect(screen.queryByRole("button", { name: /score this job/i })).not.toBeInTheDocument();
  });
});
