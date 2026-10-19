import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import type { FeedItem, JobListing, JobMatchScore, JobState } from "@/types/jobs.types";
import JobCardActions, { type JobCardActionsProps } from "../components/JobCardActions";
import { tailorPosting } from "@/lib/api/jobs";
import { fetcherCvs } from "@/lib/swrFetchers";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

// The dialogs mount MUI selects and transitions in jsdom: the cold first test
// took up to 3.5s in a full parallel run and timed out at the 5s default under
// extra load.
jest.setTimeout(15_000);

jest.mock("@/lib/api/jobs", () => ({ tailorPosting: jest.fn() }));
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
  requirements: [],
  experience: null,
  role: null,
  summary: "A strong fit for the data work.",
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
  outdatedReason: null,
  scorable: true,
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
  const wrap = (actionProps: JobCardActionsProps) => (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <JobCardActions {...actionProps} />
    </SWRConfig>
  );
  const { rerender } = render(wrap(allProps));
  return { ...allProps, rerender: (next: Partial<JobCardActionsProps>) => rerender(wrap({ ...allProps, ...next })) };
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
  it("opens the posting, then asks the caller for the Did you apply? panel, without a dialog", () => {
    const item = makeItem("apply-1");
    const onApply = jest.fn();
    renderActions({ item, onApply });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(openSpy).toHaveBeenCalledWith("https://jobs.example.com/apply-1", "_blank", "noopener,noreferrer");
    expect(onApply).toHaveBeenCalledWith(item);
    expect(openSpy.mock.invocationCallOrder[0]).toBeLessThan(onApply.mock.invocationCallOrder[0]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("only opens the posting of a job already applied to", () => {
    const onApply = jest.fn();
    renderActions({ item: makeItem("apply-2", { state: { appliedAt: FOUND_AT } }), onApply });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(openSpy).toHaveBeenCalledWith("https://jobs.example.com/apply-2", "_blank", "noopener,noreferrer");
    expect(onApply).not.toHaveBeenCalled();
  });

  it("takes focus back when its panel closes and leaves focus on the page body", () => {
    const { rerender } = renderActions({ item: makeItem("apply-3"), applyPanelOpen: true });
    const apply = screen.getByRole("button", { name: "Apply" });
    expect(apply).not.toHaveFocus();

    rerender({ applyPanelOpen: false });
    expect(apply).toHaveFocus();
  });

  it("leaves focus where the user moved it when the panel closes", () => {
    const { rerender } = renderActions({ item: makeItem("apply-4"), applyPanelOpen: true });
    screen.getByRole("button", { name: "Save job" }).focus();

    rerender({ applyPanelOpen: false });
    expect(screen.getByRole("button", { name: "Save job" })).toHaveFocus();
  });

  it("disables Apply when the job has no http(s) link", () => {
    renderActions({ item: makeItem("apply-6", { job: { url: "" } }) });
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  });

  it.each(["javascript:alert(1)", "ms-msdt:/id PCWDiagnostic /skip force"])("does not open a %s link", (url) => {
    const onApply = jest.fn();
    renderActions({ item: makeItem("apply-7", { job: { url } }), onApply });
    const button = screen.getByRole("button", { name: "Apply" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(openSpy).not.toHaveBeenCalled();
    expect(onApply).not.toHaveBeenCalled();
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

  it("leads with a contained Apply in the drawer (primaryApply)", () => {
    renderActions({ item: makeItem("tailor-4"), primaryApply: true, onRescore: jest.fn() });
    const apply = screen.getByRole("button", { name: "Apply" });
    expect(apply).toHaveClass("MuiButton-contained");
    const buttons = screen.getAllByRole("button").map((button) => button.textContent);
    expect(buttons.slice(0, 3)).toEqual(["Apply", "Tailor CV", "Score this job"]);
  });

  it("opens the tailored CV when the job has one", () => {
    renderActions({ item: makeItem("tailor-2", { state: { tailoredCvId: "cv-tailored" } }) });

    fireEvent.click(screen.getByRole("button", { name: "Open tailored CV" }));

    expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-tailored");
    expect(screen.queryByRole("button", { name: "Tailor CV" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockTailorPosting).not.toHaveBeenCalled();
  });

  it("shows Tailor a new CV as New CV, next to Open tailored CV", () => {
    renderActions({ item: makeItem("tailor-5", { state: { tailoredCvId: "cv-tailored" } }) });
    expect(screen.getByRole("button", { name: "Tailor a new CV" })).toHaveTextContent(/^New CV$/);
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

describe("JobCardActions: Mark as applied", () => {
  const names = () => screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"));
  const handlers = () => ({ onMarkApplied: jest.fn(), onUnmarkApplied: jest.fn() });

  it("comes between Save and Not interested, and asks for the Did you apply? panel without opening the posting", () => {
    const item = makeItem("mark-1");
    const { onMarkApplied, onUnmarkApplied } = handlers();
    renderActions({ item, onHide: jest.fn(), onMarkApplied, onUnmarkApplied });

    expect(names().slice(-3)).toEqual(["Save job", "Mark as applied", "Not interested"]);
    fireEvent.click(screen.getByRole("button", { name: "Mark as applied" }));

    expect(onMarkApplied).toHaveBeenCalledWith(item);
    expect(onUnmarkApplied).not.toHaveBeenCalled();
    expect(openSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("is Mark as not applied on an applied job", () => {
    const item = makeItem("mark-2", { state: { appliedAt: FOUND_AT } });
    const { onMarkApplied, onUnmarkApplied } = handlers();
    renderActions({ item, onMarkApplied, onUnmarkApplied });

    expect(screen.queryByRole("button", { name: "Mark as applied" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark as not applied" }));

    expect(onUnmarkApplied).toHaveBeenCalledWith(item);
    expect(onMarkApplied).not.toHaveBeenCalled();
  });

  it("is left out without its handlers", () => {
    renderActions({ item: makeItem("mark-3") });
    expect(screen.queryByRole("button", { name: /^Mark as/ })).not.toBeInTheDocument();
  });

  it("takes focus back when the panel it opened closes, and Apply does for its own", () => {
    const { onMarkApplied, onUnmarkApplied } = handlers();
    const { rerender } = renderActions({ item: makeItem("mark-4"), onMarkApplied, onUnmarkApplied, onApply: jest.fn() });
    const mark = screen.getByRole("button", { name: "Mark as applied" });
    const apply = screen.getByRole("button", { name: "Apply" });

    fireEvent.click(mark);
    rerender({ applyPanelOpen: true });
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    rerender({ applyPanelOpen: false });
    expect(mark).toHaveFocus();

    fireEvent.click(apply);
    rerender({ applyPanelOpen: true });
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    rerender({ applyPanelOpen: false });
    expect(apply).toHaveFocus();
  });
});

describe("JobCardActions: Add to Chat", () => {
  const names = () => screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"));

  it("comes right before Save and Not interested on a card", () => {
    renderActions({ item: makeItem("chat-1"), onHide: jest.fn(), scoring: { onScore: jest.fn() } });
    expect(names().slice(-3)).toEqual(["Add to Chat", "Save job", "Not interested"]);
  });

  it("comes right before Save in the drawer, where Apply leads", () => {
    renderActions({ item: makeItem("chat-2"), primaryApply: true, onRescore: jest.fn(), onHide: jest.fn() });
    expect(names().slice(-3)).toEqual(["Add to Chat", "Save job", "Not interested"]);
  });

  it("stays on a hidden job, before Save and Unhide", () => {
    renderActions({ item: makeItem("chat-3", { state: { hiddenAt: FOUND_AT } }), onUnhide: jest.fn() });
    expect(names().slice(-3)).toEqual(["Add to Chat", "Save job", "Unhide"]);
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

  it("offers Re-score this job for a scored job, short on screen", () => {
    renderActions({ item: makeItem("score-2", { match: makeMatch("score-2") }), onRescore: jest.fn() });
    expect(screen.getByRole("button", { name: "Re-score this job" })).toHaveTextContent(/^Re-score$/);
  });

  it("is omitted when onRescore is not given", () => {
    renderActions({ item: makeItem("score-3") });
    expect(screen.queryByRole("button", { name: /score this job/i })).not.toBeInTheDocument();
  });
});

describe("JobCardActions: the job's own Score", () => {
  const scored = (id: string) => makeItem(id, { match: makeMatch(id) });
  const withScoring = (item: FeedItem, scoring: FeedItem["scoring"]): FeedItem => ({
    ...item,
    scoring,
    scoringRunId: scoring ? "card-run" : null,
  });

  it("offers Add description in Score's place for a job that only has a short description", async () => {
    const short = {
      ...makeItem("own-short"),
      job: { ...makeItem("own-short").job, descriptionComplete: false },
      scorable: false,
    };
    const onScore = jest.fn();
    const onAddDescription = jest.fn();
    renderActions({ item: short, scoring: { onScore, onAddDescription } });

    const add = screen.getByRole("button", { name: "Add the full description to score this job" });
    expect(add).toHaveTextContent("Add description");
    // The same small text button as Score, its label in its own span (hidden below sm, like Score's).
    expect(add).toHaveClass("MuiButton-text", "MuiButton-sizeSmall");
    expect(within(add).getByText("Add description").tagName).toBe("SPAN");
    expect(within(add).getByTestId("PostAddIcon")).toBeInTheDocument();
    fireEvent.mouseOver(add);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Paste the full description from the job posting to score this job"
    );
    expect(screen.queryByRole("button", { name: "Score this job" })).not.toBeInTheDocument();

    fireEvent.click(add);
    expect(onAddDescription).toHaveBeenCalledWith(short);
    expect(onScore).not.toHaveBeenCalled();
  });

  it("shows nothing in Score's place for a job too short to score that has no short description to complete", () => {
    renderActions({
      item: { ...makeItem("own-tiny"), scorable: false },
      scoring: { onScore: jest.fn(), onAddDescription: jest.fn() },
    });
    expect(screen.queryByRole("button", { name: /score this job/i })).not.toBeInTheDocument();
  });

  it("offers Score this job with its usual cost for an unscored job, and queues it at once", async () => {
    const item = makeItem("own-1");
    const onScore = jest.fn();
    renderActions({ item, scoring: { onScore } });

    const score = screen.getByRole("button", { name: "Score this job" });
    expect(score).toHaveTextContent(/^Score$/);
    expect(score).toHaveAccessibleDescription("Score this job, usually 1 to 2 cents");
    fireEvent.click(score);
    expect(onScore).toHaveBeenCalledWith(item);
  });

  it("says Score is free, with the free scores left, while there are any", () => {
    const onScore = jest.fn();
    const { rerender } = renderActions({ item: makeItem("own-free"), scoring: { onScore, freeScoresLeft: 12 } });
    expect(screen.getByRole("button", { name: "Score this job" })).toHaveAccessibleDescription(
      "Score this job, free (12 left)"
    );

    rerender({ scoring: { onScore, freeScoresLeft: 0 } });
    expect(screen.getByRole("button", { name: "Score this job" })).toHaveAccessibleDescription(
      "Score this job, usually 1 to 2 cents"
    );
  });

  it("says to add the profile, with its link, when the job's Score found it empty", () => {
    renderActions({
      item: makeItem("own-profile"),
      scoring: {
        onScore: jest.fn(),
        error: { message: "Add your profile first: a score compares the job with it.", addBalance: false, profileLink: true },
      },
    });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Add your profile first: a score compares the job with it.");
    expect(within(alert).getByRole("link", { name: "Go to my profile" })).toHaveAttribute("href", "/dashboard/profile");
    expect(within(alert).queryByRole("link", { name: "Add balance" })).not.toBeInTheDocument();
  });

  it("follows Apply and Tailor CV on a card, and waits while its request runs", () => {
    const onScore = jest.fn();
    renderActions({ item: makeItem("own-2"), scoring: { onScore, requesting: true } });
    const buttons = screen.getAllByRole("button").map((button) => button.textContent);
    expect(buttons.slice(0, 3)).toEqual(["Tailor CV", "Apply", "Score"]);
    const score = screen.getByRole("button", { name: "Score this job" });
    // Still focusable, so focus stays where the user clicked.
    expect(score).toHaveAttribute("aria-disabled", "true");
    expect(score).not.toBeDisabled();
    fireEvent.click(score);
    expect(onScore).not.toHaveBeenCalled();
  });

  it("keeps one button through Score, Queued and Scoring..., and says each state politely after its press", () => {
    const item = makeItem("own-3");
    const onScore = jest.fn();
    const { rerender } = renderActions({ item, scoring: { onScore } });
    const button = screen.getByRole("button", { name: "Score this job" });
    button.focus();
    const status = within(button.parentElement as HTMLElement).getByRole("status");
    expect(status).toBeEmptyDOMElement();

    fireEvent.click(button);
    expect(onScore).toHaveBeenCalledTimes(1);
    rerender({ scoring: { onScore, requesting: true } });
    expect(button).toHaveFocus();
    expect(status).toBeEmptyDOMElement();

    rerender({ item: withScoring(item, "queued"), scoring: { onScore } });
    expect(screen.getByRole("button", { name: "Queued" })).toBe(button);
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription("Waiting to be scored");
    // The job's place, not its run's: no number.
    expect(button).toHaveTextContent(/^Queued$/);
    expect(status).toHaveTextContent("Queued");

    rerender({ item: withScoring(item, "scoring"), scoring: { onScore } });
    expect(screen.getByRole("button", { name: "Scoring" })).toBe(button);
    expect(button).toHaveTextContent(/^Scoring\.\.\.$/);
    expect(status).toHaveTextContent("Scoring");
    fireEvent.click(button);
    expect(onScore).toHaveBeenCalledTimes(1);
  });

  it("says Queued after Add description, once Save and score queued the job through it", () => {
    const short = {
      ...makeItem("own-said"),
      job: { ...makeItem("own-said").job, descriptionComplete: false },
      scorable: false,
    };
    const onScore = jest.fn();
    const onAddDescription = jest.fn();
    const { rerender } = renderActions({ item: short, scoring: { onScore, onAddDescription } });
    const button = screen.getByRole("button", { name: "Add the full description to score this job" });
    const status = within(button.parentElement as HTMLElement).getByRole("status");

    fireEvent.click(button);
    expect(onAddDescription).toHaveBeenCalledWith(short);
    // Saved: the card's Score request runs, then the job waits.
    const saved = { ...short, scorable: true, state: makeState({ hasCustomDescription: true }) };
    rerender({ item: saved, scoring: { onScore, onAddDescription, requesting: true } });
    expect(status).toBeEmptyDOMElement();
    rerender({ item: withScoring(saved, "queued"), scoring: { onScore, onAddDescription } });
    expect(screen.getByRole("button", { name: "Queued" })).toBe(button);
    expect(status).toHaveTextContent("Queued");
  });

  it("stays quiet when a bulk run queues the job after its Add description dialog was cancelled", () => {
    const short = {
      ...makeItem("own-cancel"),
      job: { ...makeItem("own-cancel").job, descriptionComplete: false },
      scorable: false,
    };
    const onScore = jest.fn();
    const onAddDescription = jest.fn();
    const { rerender } = renderActions({ item: short, scoring: { onScore, onAddDescription } });
    const button = screen.getByRole("button", { name: "Add the full description to score this job" });
    const status = within(button.parentElement as HTMLElement).getByRole("status");

    fireEvent.click(button);
    rerender({ scoring: { onScore, onAddDescription, describing: true } });
    // Cancelled: nothing was queued.
    rerender({ scoring: { onScore, onAddDescription, describing: false } });
    // Later, the user pastes it from the drawer and a bulk run takes the job.
    const pasted = { ...short, scorable: true, state: makeState({ hasCustomDescription: true }) };
    rerender({ item: withScoring(pasted, "queued"), scoring: { onScore, onAddDescription } });
    expect(screen.getByRole("button", { name: "Queued" })).toBe(button);
    expect(status).toBeEmptyDOMElement();
  });

  it("offers Score for a job whose response has no scorable flag (older responses)", () => {
    const { scorable: _scorable, ...older } = makeItem("own-older");
    renderActions({ item: older, scoring: { onScore: jest.fn(), onAddDescription: jest.fn() } });
    expect(screen.getByRole("button", { name: "Score this job" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add the full description to score this job" })).not.toBeInTheDocument();
  });

  it("stays quiet when a bulk run queues the job, and after its own request is refused", () => {
    const item = makeItem("own-7");
    const onScore = jest.fn();
    const { rerender } = renderActions({ item, scoring: { onScore } });
    const button = screen.getByRole("button", { name: "Score this job" });
    const status = within(button.parentElement as HTMLElement).getByRole("status");

    // A bulk run (a Score dialog, auto-score) turns the card without a press here.
    rerender({ item: withScoring(item, "queued") });
    expect(screen.getByRole("button", { name: "Queued" })).toBe(button);
    expect(status).toBeEmptyDOMElement();
    rerender({ item: withScoring(item, "scoring") });
    expect(status).toBeEmptyDOMElement();

    // Unscored again; a press is refused, then a bulk run takes the job: still quiet.
    rerender({ item });
    fireEvent.click(screen.getByRole("button", { name: "Score this job" }));
    rerender({ item, scoring: { onScore, requesting: true } });
    rerender({ item, scoring: { onScore, error: { message: "Not enough balance.", addBalance: true } } });
    rerender({ item: withScoring(item, "queued"), scoring: { onScore } });
    expect(status).toBeEmptyDOMElement();
  });

  it("shows nothing for a scored job on a card, and its queued state while it is scored again", () => {
    const { rerender } = renderActions({ item: scored("own-4"), scoring: { onScore: jest.fn() } });
    expect(screen.queryByRole("button", { name: /score/i })).not.toBeInTheDocument();

    rerender({ item: withScoring(scored("own-4"), "queued") });
    expect(screen.getByRole("button", { name: "Queued" })).toBeInTheDocument();
  });

  it("offers Score for an unscored job and Re-score for a scored one in the drawer, never both", () => {
    const onRescore = jest.fn();
    const { rerender } = renderActions({
      item: makeItem("own-5"),
      primaryApply: true,
      onRescore,
      scoring: { onScore: jest.fn() },
    });
    expect(screen.getByRole("button", { name: "Score this job" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /score this job/i })).toHaveLength(1);

    rerender({ item: scored("own-5") });
    expect(screen.queryByRole("button", { name: "Score this job" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Re-score this job" }));
    expect(onRescore).toHaveBeenCalledTimes(1);

    // While it is scored again, its state shows instead of Re-score.
    rerender({ item: withScoring(scored("own-5"), "scoring") });
    expect(screen.queryByRole("button", { name: "Re-score this job" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Scoring" })).toBeInTheDocument();
  });

  it("says why the job could not be queued, with Add balance, until it is queued or scored another way", () => {
    const { rerender } = renderActions({
      item: makeItem("own-6"),
      scoring: { onScore: jest.fn(), error: { message: "Not enough balance.", addBalance: true } },
    });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Not enough balance.");
    expect(within(alert).getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    // Score stays: the user can try again.
    expect(screen.getByRole("button", { name: "Score this job" })).not.toHaveAttribute("aria-disabled");

    rerender({
      scoring: { onScore: jest.fn(), error: { message: "Too many waiting. Try again soon.", addBalance: false } },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/^Too many waiting\. Try again soon\.$/);

    // Queued after all (an unknown outcome, or the Score dialog): the state wins over the error.
    rerender({ item: withScoring(makeItem("own-6"), "queued") });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    // Scored another way: the error no longer applies either.
    rerender({ item: scored("own-6") });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
