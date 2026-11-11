import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SAVED_JOBS_KEY } from "@/hooks/useSavedJobs";
import {
  getActiveMatchRun,
  getMatchRun,
  getPosting,
  getSearchStatus,
  putPostingDescription,
  scoreManualPosting,
  scorePosting,
  tailorPosting,
} from "@/lib/api/jobs";
import { fetcherCvs } from "@/lib/swrFetchers";
import type {
  FeedItem,
  JobMatchScore,
  JobState,
  ManualPostingScoreResponse,
  MatchRun,
  ScoreManualPostingRequest,
  SearchStatus,
  TailorCvResponse,
} from "@/types/jobs.types";
import NewCvView from "../NewCvView";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { useChatContextStore } from "@/store/chatContextStore";
import { pickerState, resetPickerState } from "@/components/dashboard/templates/gallery/pickerHooks.harness";

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn(), prefetch: jest.fn() }),
}));

// The page mounts MUI fields, selects and SWR in jsdom; a full parallel run is slower.
jest.setTimeout(15_000);

jest.mock("@/lib/api/jobs");
jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn() }));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const NO_PREVIEWS = [
  { id: "tpl-1", name: "Modern" },
  { id: "tpl-2", name: "Classic" },
];
/** The first page `useTemplatePages` returns (`pickerState.pages`); without previews the page offers a select. */
jest.mock("@/hooks/useTemplates", () => ({ ...jest.requireActual("@/components/dashboard/templates/gallery/pickerHooks.harness").pickerHooksMock() }));
/** A template read by its id: "tpl-gone" cannot be read (an old link, or another user's private one). */
jest.mock("@/hooks/useTemplateData", () => ({
  useTemplateData: (id: string | null) => ({ template: null, error: id === "tpl-gone" ? new Error("not found") : undefined, isLoading: false, mutate: jest.fn() }),
}));
jest.mock("@/hooks/useActiveModel", () => ({
  useActiveModel: () => ({ modelId: "model-q", provider: "anthropic" }),
}));

const mockSetChatDrawerOpen = jest.fn();
const mockCreateSession = jest.fn(() => ({ sessionId: "tailor-session" }));
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: mockSetChatDrawerOpen }),
}));
jest.mock("@/store/chatSessionStore", () => ({
  useChatSessionStore: (selector: (state: unknown) => unknown) =>
    selector({ createSessionWithInitialAction: mockCreateSession }),
}));
jest.mock("@/store/userSettingsStore", () => ({
  useUserSettingsStore: () => ({ modelGroup: "quality", fastModelId: "model-f", qualityModelId: "model-q", bestModelId: "model-b" }),
}));

const mockGetPosting = getPosting as jest.MockedFunction<typeof getPosting>;
const mockGetSearchStatus = getSearchStatus as jest.MockedFunction<typeof getSearchStatus>;
const mockScoreManualPosting = scoreManualPosting as jest.MockedFunction<typeof scoreManualPosting>;
const mockScorePosting = scorePosting as jest.MockedFunction<typeof scorePosting>;
const mockGetActiveMatchRun = getActiveMatchRun as jest.MockedFunction<typeof getActiveMatchRun>;
const mockGetMatchRun = getMatchRun as jest.MockedFunction<typeof getMatchRun>;
const mockTailorPosting = tailorPosting as jest.MockedFunction<typeof tailorPosting>;
const mockPutDescription = putPostingDescription as jest.MockedFunction<typeof putPostingDescription>;
const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;

const FOUND_AT = "2026-10-01T00:00:00.000Z";
const POSTING = "posting-1";
const DESCRIPTION = "Build accessible React and TypeScript interfaces with our designers. ".repeat(4);

const makeStatus = (freeScoresLeft: number): SearchStatus => ({
  freeScoresLeft,
  freeScoresTotal: 25,
  freeMatchAvailable: freeScoresLeft > 0,
  freeMatchUsed: freeScoresLeft === 0,
  profileSectionsFilled: 3,
  profileSectionsRequired: 1,
  freeMatchJobLimit: 25,
  paidMatchJobLimit: 50,
  savedSearchesCount: 0,
  hasPreviousSearch: false,
  lastCompletedRun: null,
  providers: [],
});

const MATCH: JobMatchScore = {
  jobId: "manual-1",
  source: "manual",
  jobTitle: "Junior Frontend Engineer",
  company: "Bloom Health",
  overall: 82,
  tier: "strong",
  requirements: [
    { text: "React and TypeScript", kind: "must", met: true, evidence: null },
    { text: "WCAG 2.1 AA", kind: "must", met: false, evidence: null },
    { text: "Design systems", kind: "nice", met: true, evidence: null },
  ],
  experience: null,
  role: null,
  summary: "A strong fit for the frontend work.",
  scoredAt: FOUND_AT,
};

const makeItem = (overrides: Partial<FeedItem> = {}, state: Partial<JobState> = {}): FeedItem => ({
  postingId: POSTING,
  job: {
    id: "manual-1",
    source: "manual",
    title: "Junior Frontend Engineer",
    company: "Bloom Health",
    description: DESCRIPTION,
    url: "https://jobs.example.com/1",
    location: "",
    postedDate: "",
  },
  state: {
    firstFoundAt: FOUND_AT,
    lastFoundAt: FOUND_AT,
    seenAt: null,
    savedAt: FOUND_AT,
    hiddenAt: null,
    appliedAt: null,
    tailoredCvId: null,
    ...state,
  },
  isNew: false,
  isStale: false,
  match: null,
  scoreOutdated: false,
  outdatedReason: null,
  scorable: true,
  customDescription: null,
  scoring: null,
  scoringRunId: null,
  ...overrides,
});

const makeRun = (overrides: Partial<MatchRun> = {}): MatchRun => ({
  id: "run-1",
  status: "queued",
  origin: "card",
  lane: "single",
  queuePosition: 1,
  estimatedCostCents: null,
  searchRunId: null,
  free: true,
  postingIds: [POSTING],
  total: 1,
  scored: 0,
  skipped: [],
  charge: null,
  error: null,
  createdAt: FOUND_AT,
  startedAt: null,
  finishedAt: null,
  ...overrides,
});

/** A run of the page's job that scored it on a free score. */
const completedRun = (overrides: Partial<MatchRun> = {}) =>
  makeRun({
    status: "completed",
    queuePosition: null,
    scored: 1,
    charge: { free: true, costCents: 0, promptTokens: 10, completionTokens: 5, jobsMatched: 1, cachedJobs: 0, freeScoresUsed: 1 },
    finishedAt: FOUND_AT,
    ...overrides,
  });

const apiError = (statusCode: number, message: unknown) => ({
  name: "ApiError",
  message: "[object Object]",
  statusCode,
  errorData: { statusCode, message },
});

const cvRow = (id: string, name: string, jobPostUrl?: string) => ({
  id,
  auth0_user_id: "user-1",
  cv_name: name,
  job_post_url: jobPostUrl,
  created_at: new Date("2026-01-01"),
  updated_at: new Date("2026-01-01"),
});

const theme = createAppTheme();

function renderPage(
  postingId: string | null = null,
  { runId = null, templateId = null, children }: { runId?: string | null; templateId?: string | null; children?: React.ReactNode } = {}
) {
  return render(
    <ThemeProvider theme={theme}>
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        {children}
        <NewCvView postingId={postingId} runId={runId} templateId={templateId} />
      </SWRConfig>
    </ThemeProvider>
  );
}

const descriptionField = () => screen.getByRole("textbox", { name: /Job description/ });
const scoreButton = () => screen.getByRole("button", { name: "Score job" });
const instructionsField = () => screen.getByRole("textbox", { name: "Instructions for the AI (optional)" });
const tailorButton = () => screen.getByRole("button", { name: "Tailor CV" });

/** Chooses an option of an MUI select (a listbox, not a native select). */
const choose = (select: HTMLElement, option: string) => {
  fireEvent.mouseDown(select);
  fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: option }));
};

beforeEach(() => {
  jest.clearAllMocks();
  useChatContextStore.getState().reset();
  resetPickerState();
  pickerState.pages = NO_PREVIEWS;
  mockGetSearchStatus.mockResolvedValue(makeStatus(12));
  mockGetActiveMatchRun.mockResolvedValue({ run: null, runs: [] });
  // A run read by id has not ended unless a test says so.
  mockGetMatchRun.mockReturnValue(new Promise(() => undefined));
  mockFetcherCvs.mockResolvedValue([]);
});

describe("NewCvView: paste", () => {
  it("offers Tailor CV as the main button and Score job as an outlined one, with the cost next to Score job", async () => {
    renderPage();

    expect(tailorButton()).toHaveClass("MuiButton-contained");
    expect(tailorButton().querySelector('[data-testid="AutoAwesomeOutlinedIcon"]')).not.toBeNull();
    expect(scoreButton()).toHaveClass("MuiButton-outlined");
    await waitFor(() => expect(scoreButton().nextElementSibling).toHaveTextContent("Score this job, free (12 left)"));
  });

  it("types score as an optional field of the paste request", () => {
    const tailorOnly: ScoreManualPostingRequest = { description: DESCRIPTION, score: false };
    const scored: ScoreManualPostingRequest = { description: DESCRIPTION };

    expect(tailorOnly.score).toBe(false);
    expect(scored.score).toBeUndefined();
  });

  it("shows the paste fields inline with the description's length rule and the score's cost", async () => {
    renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "New CV" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Paste any job posting, from our board or anywhere else, then tailor a CV for it. Scoring it against your profile is optional."
      )
    ).toBeInTheDocument();
    expect(descriptionField()).toBeRequired();
    expect(screen.getByRole("textbox", { name: "Job title" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Company" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Link (optional)" })).toBeInTheDocument();
    expect(screen.getByText("200 to 12,000 characters")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByText("Score this job, free (12 left)")).toBeInTheDocument();
  });

  it("says what a score costs once the free scores are used", async () => {
    mockGetSearchStatus.mockResolvedValue(makeStatus(0));
    renderPage();

    expect(await screen.findByText("Score this job, usually 1 to 2 cents")).toBeInTheDocument();
  });

  it("shows no cost while the free scores are loading", async () => {
    mockGetSearchStatus.mockReturnValue(new Promise(() => undefined));
    renderPage();

    await waitFor(() => expect(mockGetSearchStatus).toHaveBeenCalled());
    expect(screen.queryByText(/^Score this job/)).not.toBeInTheDocument();
  });

  it("asks for a description, then for 200 characters, before sending anything, without a live region per key", () => {
    renderPage();

    fireEvent.click(scoreButton());
    expect(screen.getByText("Paste the job description.")).toBeInTheDocument();
    // The press moves focus to the field, which reads the error with it.
    expect(descriptionField()).toHaveFocus();
    expect(descriptionField()).toHaveAccessibleDescription(/Paste the job description\./);

    fireEvent.change(descriptionField(), { target: { value: "Too short" } });
    expect(screen.getByText("Paste at least 200 characters (9 so far).")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(scoreButton());

    expect(mockScoreManualPosting).not.toHaveBeenCalled();
  });

  it("gives Tailor CV the same validation: focus goes to the description, nothing is sent", () => {
    renderPage();

    fireEvent.click(tailorButton());
    expect(screen.getByText("Paste the job description.")).toBeInTheDocument();
    expect(descriptionField()).toHaveFocus();
    expect(descriptionField()).toHaveAccessibleDescription(/Paste the job description\./);

    fireEvent.change(descriptionField(), { target: { value: "Too short" } });
    fireEvent.click(tailorButton());

    expect(screen.getByText("Paste at least 200 characters (9 so far).")).toBeInTheDocument();
    expect(mockScoreManualPosting).not.toHaveBeenCalled();
  });

  it("says a description over 12,000 characters is too long as soon as it is pasted", () => {
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: "a".repeat(12_001) } });

    expect(screen.getByText("Too long: 12,001 characters. Shorten it to 12,000.")).toBeInTheDocument();
    expect(screen.getByText("12,001 / 12,000")).toBeInTheDocument();
  });

  it("counts the description as the server does: an emoji is one character, bidi controls none", async () => {
    mockScoreManualPosting.mockResolvedValue({ postingId: "posting-new", scoring: "queued", run: makeRun() });
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: `‮${"a".repeat(199)}‬` } });
    fireEvent.click(scoreButton());
    expect(screen.getByText("Paste at least 200 characters (199 so far).")).toBeInTheDocument();

    fireEvent.change(descriptionField(), { target: { value: "\u{1F680}".repeat(200) } });
    expect(screen.getByText("200 / 12,000")).toBeInTheDocument();
    fireEvent.click(scoreButton());

    await waitFor(() => expect(mockScoreManualPosting).toHaveBeenCalledTimes(1));
  });

  it("asks for an http(s) link instead of sending one the server would drop", () => {
    renderPage();
    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    const link = screen.getByRole("textbox", { name: "Link (optional)" });
    fireEvent.change(link, { target: { value: "jobs.example.com/1" } });

    fireEvent.click(scoreButton());

    expect(screen.getByText("Please enter a valid URL (e.g., https://example.com).")).toBeInTheDocument();
    expect(link).toHaveFocus();
    expect(link).toHaveAttribute("aria-invalid", "true");
    expect(mockScoreManualPosting).not.toHaveBeenCalled();

    // Tailor CV moves focus the same way.
    descriptionField().focus();
    fireEvent.click(tailorButton());
    expect(link).toHaveFocus();
    expect(mockScoreManualPosting).not.toHaveBeenCalled();
  });

  it("scores the pasted posting with what was filled in, then continues with the stored job and its run", async () => {
    mockScoreManualPosting.mockResolvedValue({ postingId: "posting-new", scoring: "queued", run: makeRun() });
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.change(screen.getByRole("textbox", { name: "Job title" }), { target: { value: "  Frontend Engineer " } });
    fireEvent.change(screen.getByRole("textbox", { name: "Link (optional)" }), {
      target: { value: "https://jobs.example.com/1" },
    });
    fireEvent.click(scoreButton());

    // Not disabled, so focus stays on it; a second press sends nothing.
    expect(scoreButton()).toBeEnabled();
    expect(scoreButton()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(scoreButton());
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/dashboard/my-cvs/new?postingId=posting-new&runId=run-1")
    );
    expect(mockScoreManualPosting).toHaveBeenCalledTimes(1);
    expect(mockScoreManualPosting).toHaveBeenCalledWith({
      description: DESCRIPTION,
      title: "Frontend Engineer",
      url: "https://jobs.example.com/1",
    });
  });

  it("keeps the template chosen on the page (?templateId=) when it moves on to the stored job", async () => {
    mockScoreManualPosting.mockResolvedValue({ postingId: "posting-new", scoring: null, run: { id: "run-1" } as MatchRun });
    renderPage(null, { templateId: "tpl-2" });

    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.click(tailorButton());
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/dashboard/my-cvs/new?postingId=posting-new&runId=run-1&templateId=tpl-2")
    );
  });

  it("tailors without a score: sends score false and continues with the stored job, no run id", async () => {
    mockScoreManualPosting.mockResolvedValue({ postingId: "posting-new", scoring: null, run: null });
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.change(screen.getByRole("textbox", { name: "Job title" }), { target: { value: "  Frontend Engineer " } });
    fireEvent.click(tailorButton());
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/dashboard/my-cvs/new?postingId=posting-new"));

    expect(mockScoreManualPosting).toHaveBeenCalledTimes(1);
    expect(mockScoreManualPosting).toHaveBeenCalledWith({
      description: DESCRIPTION,
      title: "Frontend Engineer",
      score: false,
    });
  });

  it("sends no score field when scoring, so the server's default (score) applies", async () => {
    mockScoreManualPosting.mockResolvedValue({ postingId: "posting-new", scoring: "queued", run: makeRun() });
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.click(scoreButton());
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());

    expect(mockScoreManualPosting.mock.calls[0][0]).not.toHaveProperty("score");
  });

  it.each([
    ["Tailor CV", tailorButton, scoreButton],
    ["Score job", scoreButton, tailorButton],
  ])(
    "locks both buttons while %s runs: the pressed one spins and keeps focus, a second press sends nothing",
    async (_name, pressed, other) => {
      mockScoreManualPosting.mockReturnValue(new Promise(() => undefined));
      renderPage();
      fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });

      pressed().focus();
      fireEvent.click(pressed());

      await waitFor(() => expect(pressed()).toHaveAttribute("aria-disabled", "true"));
      expect(other()).toHaveAttribute("aria-disabled", "true");
      expect(pressed()).toBeEnabled();
      expect(other()).toBeEnabled();
      expect(pressed()).toHaveFocus();
      expect(within(pressed()).getByRole("progressbar")).toBeInTheDocument();
      expect(within(other()).queryByRole("progressbar")).not.toBeInTheDocument();
      expect(descriptionField()).toBeDisabled();

      fireEvent.click(pressed());
      fireEvent.click(other());
      expect(mockScoreManualPosting).toHaveBeenCalledTimes(1);
    }
  );

  it("continues with the stored job alone when its current score is reused (no run)", async () => {
    mockScoreManualPosting.mockResolvedValue({ postingId: "posting-new", scoring: null, run: null });
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.click(scoreButton());

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/dashboard/my-cvs/new?postingId=posting-new"));
  });

  it("stays where the user went when they leave while the score is on its way", async () => {
    let answer: (response: ManualPostingScoreResponse) => void = () => undefined;
    mockScoreManualPosting.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { unmount } = renderPage();
    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.click(scoreButton());
    await waitFor(() => expect(mockScoreManualPosting).toHaveBeenCalledTimes(1));

    unmount();
    answer({ postingId: "posting-new", scoring: "queued", run: makeRun() });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mockReplace).not.toHaveBeenCalled();
  });

  it.each([
    [
      "the pasted jobs limit",
      apiError(409, { code: "MANUAL_POSTINGS_LIMIT", message: "server text", details: { maxPostings: 500 } }),
      "You can keep at most 500 pasted jobs. Unsave one to paste another.",
    ],
    ["too many pastes", apiError(429, "ThrottlerException"), "Too many requests. Please wait a moment and try again."],
    [
      "an invalid posting",
      apiError(400, ["description must be longer"]),
      "Check the posting: the description must be 200 to 12,000 characters, the title and company at most 300 characters each.",
    ],
    [
      "a full queue",
      apiError(409, { code: "MATCH_QUEUE_FULL", message: "x" }),
      "Too many waiting. Try again in a few minutes.",
    ],
  ])("says plainly when the score is refused for %s, and moves focus to it", async (_name, error, text) => {
    mockScoreManualPosting.mockRejectedValue(error);
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.click(scoreButton());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(text);
    expect(alert).not.toHaveTextContent("server text");
    await waitFor(() => expect(alert.parentElement).toHaveFocus());
    expect(scoreButton()).toBeEnabled();
    expect(scoreButton()).not.toHaveAttribute("aria-disabled");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("says plainly when Tailor CV is refused, moves focus to it and unlocks both buttons", async () => {
    mockScoreManualPosting.mockRejectedValue(
      apiError(409, { code: "MANUAL_POSTINGS_LIMIT", message: "server text", details: { maxPostings: 500 } })
    );
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.click(tailorButton());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("You can keep at most 500 pasted jobs. Unsave one to paste another.");
    await waitFor(() => expect(alert.parentElement).toHaveFocus());
    expect(tailorButton()).not.toHaveAttribute("aria-disabled");
    expect(scoreButton()).not.toHaveAttribute("aria-disabled");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("offers Add balance when there is not enough credit, and the profile when it is empty", async () => {
    mockScoreManualPosting.mockRejectedValueOnce(apiError(402, { message: "Insufficient funds" }));
    renderPage();
    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.click(scoreButton());

    const noCredit = await screen.findByRole("alert");
    expect(noCredit).toHaveTextContent("Not enough balance.");
    expect(within(noCredit).getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");

    mockScoreManualPosting.mockRejectedValueOnce(apiError(422, { code: "PROFILE_EMPTY", message: "x" }));
    fireEvent.click(scoreButton());

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Add your profile first: a score compares the job with it.")
    );
    expect(within(screen.getByRole("alert")).getByRole("link", { name: "Go to my profile" })).toHaveAttribute(
      "href",
      "/dashboard/profile"
    );
  });
});

describe("NewCvView: a saved or scored job (postingId)", () => {
  it("skips the paste step, shows the job's score like a scored job card and moves focus to the job", async () => {
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
    renderPage(POSTING);

    const heading = await screen.findByRole("heading", { name: "Junior Frontend Engineer" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByText("Tailor a CV for the job. Scoring it against your profile is optional.")).toBeInTheDocument();
    expect(screen.queryByText(/Paste any job posting/)).not.toBeInTheDocument();
    expect(screen.getByText("Bloom Health")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "82% Strong match" })).toBeInTheDocument();
    const requirements = screen.getByRole("group", { name: "Requirements" });
    expect(within(requirements).getByText("React and TypeScript").closest("[data-status]")).toHaveAttribute(
      "data-status",
      "met"
    );
    expect(within(requirements).getByText("WCAG 2.1 AA").closest("[data-status]")).toHaveAttribute(
      "data-status",
      "missing"
    );
    expect(within(requirements).getByText("Design systems")).toBeInTheDocument();
    expect(screen.getByText("A strong fit for the frontend work.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to chat" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /Job description/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Score job" })).not.toBeInTheDocument();
    expect(mockGetPosting).toHaveBeenCalledWith(POSTING);
  });

  it("announces the first status: its region is mounted before the job loads", async () => {
    let load: (item: FeedItem) => void = () => undefined;
    mockGetPosting
      .mockReturnValueOnce(new Promise((resolve) => (load = resolve)))
      .mockResolvedValue(makeItem({ scoring: "queued", scoringRunId: "run-1" }));
    renderPage(POSTING);

    const region = screen.getByRole("status");
    expect(region).toBeEmptyDOMElement();
    load(makeItem({ scoring: "queued", scoringRunId: "run-1" }));

    await waitFor(() => expect(region).toHaveTextContent("Waiting to be scored"));
    expect(screen.getByRole("status")).toBe(region);
  });

  it("follows a job that is waiting to be scored, then shows its score and what it cost", async () => {
    mockGetPosting
      .mockResolvedValueOnce(makeItem({ scoring: "queued", scoringRunId: "run-1" }))
      .mockResolvedValue(makeItem({ match: MATCH }));
    // The run ends when the test says so.
    let endRun: (run: MatchRun) => void = () => undefined;
    mockGetMatchRun.mockReturnValue(new Promise((resolve) => (endRun = resolve)));
    renderPage(POSTING);

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Waiting to be scored"));
    await waitFor(() => expect(mockGetMatchRun).toHaveBeenCalledWith("run-1"));
    expect(screen.queryByRole("img", { name: /match/ })).not.toBeInTheDocument();

    endRun(completedRun());

    expect(await screen.findByRole("img", { name: "82% Strong match" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Scored 1 job. Used 1 free score."));
  });

  it("follows the run a paste queued even when the job already reads as scored (a fast run)", async () => {
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
    mockGetMatchRun.mockResolvedValue(completedRun({ id: "run-7" }));
    renderPage(POSTING, { runId: "run-7" });

    await waitFor(() => expect(mockGetMatchRun).toHaveBeenCalledWith("run-7"));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Scored 1 job. Used 1 free score."));
    // Shown under the job too, hidden from screen readers there (the status region says it).
    const shown = screen.getAllByText("Scored 1 job. Used 1 free score.").find((node) => !node.closest('[role="status"]'));
    expect(shown?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it("says only that this job was scored when the run held more jobs, without the run's charge", async () => {
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
    mockGetMatchRun.mockResolvedValue(
      completedRun({
        id: "run-bulk",
        lane: "bulk",
        free: false,
        postingIds: [POSTING, "posting-2", "posting-3"],
        total: 3,
        scored: 3,
        charge: { free: false, costCents: 5, promptTokens: 30, completionTokens: 15, jobsMatched: 3, cachedJobs: 0 },
      })
    );
    renderPage(POSTING, { runId: "run-bulk" });

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/^Scored 1 job\.$/));
    expect(screen.queryByText(/Charged/)).not.toBeInTheDocument();
  });

  it("scores an unscored saved job from the page, moves focus to a refusal, then back to the job", async () => {
    mockGetPosting.mockResolvedValue(makeItem());
    mockScorePosting.mockRejectedValueOnce(apiError(402, { message: "Insufficient funds" }));
    renderPage(POSTING);

    const heading = await screen.findByRole("heading", { name: "Junior Frontend Engineer" });
    expect(await screen.findByText("Score this job, free (12 left)")).toBeInTheDocument();
    scoreButton().focus();
    fireEvent.click(scoreButton());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Not enough balance.");
    await waitFor(() => expect(alert.parentElement).toHaveFocus());
    expect(mockScorePosting).toHaveBeenCalledWith(POSTING);

    let answer: (response: { postingId: string; scoring: "scoring"; run: MatchRun }) => void = () => undefined;
    mockScorePosting.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    scoreButton().focus();
    fireEvent.click(scoreButton());
    // Kept while the request is on its way, so focus stays on it.
    expect(scoreButton()).toHaveAttribute("aria-disabled", "true");
    expect(scoreButton()).toHaveFocus();
    answer({ postingId: POSTING, scoring: "scoring", run: makeRun({ status: "running" }) });

    // The page follows the run the Score queued (the queue is read again), and the job shows it scoring.
    await waitFor(() => expect(mockGetActiveMatchRun).toHaveBeenCalledTimes(2));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Scoring the posting against your profile...");
      expect(screen.queryByRole("button", { name: "Score job" })).not.toBeInTheDocument();
    });
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it("shows a job tailored without a score (no score, no run): its own Score button and the Tailor step", async () => {
    mockGetPosting.mockResolvedValue(makeItem());
    renderPage(POSTING);

    expect(await screen.findByRole("button", { name: "Score job" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tailor CV" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /match/ })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(mockGetMatchRun).not.toHaveBeenCalled();
  });

  it("shows no cost while the free scores are loading", async () => {
    mockGetSearchStatus.mockReturnValue(new Promise(() => undefined));
    mockGetPosting.mockResolvedValue(makeItem());
    renderPage(POSTING);

    expect(await screen.findByRole("button", { name: "Score job" })).toBeInTheDocument();
    expect(screen.queryByText(/^Score this job/)).not.toBeInTheDocument();
  });

  it("says when the job is no longer in the user's list", async () => {
    mockGetPosting.mockRejectedValue(apiError(404, { code: "JOB_NOT_FOUND", message: "x" }));
    renderPage(POSTING);

    expect(await screen.findByRole("heading", { name: "This job is no longer in your list." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Paste a posting" })).toHaveAttribute("href", "/dashboard/my-cvs/new");
  });
});

describe("NewCvView: tailor", () => {
  const tailored: TailorCvResponse = {
    cvId: "cv-1",
    cvName: "Junior Frontend Engineer at Bloom Health",
    created: true,
    reused: false,
    job: {
      jobTitle: "Junior Frontend Engineer",
      companyName: "Bloom Health",
      jobDescription: DESCRIPTION,
      jobPostUrl: "https://jobs.example.com/1",
    },
  };
  const reusedCv: TailorCvResponse = { ...tailored, cvId: "cv-existing", created: false, reused: true };
  const FIRST_MESSAGE = "Tailor my CV for the Junior Frontend Engineer role at Bloom Health";

  /** The page of a scored job, its Tailor CV button ready. */
  async function renderScoredJob(item: FeedItem = makeItem({ match: MATCH }), children?: React.ReactNode) {
    mockGetPosting.mockResolvedValue(item);
    renderPage(POSTING, { children });
    await screen.findByRole("button", { name: "Tailor CV" });
  }

  it("tailors with the template from ?templateId= chosen to begin with", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
    renderPage(POSTING, { templateId: "tpl-2" });
    await screen.findByRole("button", { name: "Tailor CV" });

    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-2" }));
  });

  it("falls back to the first template when ?templateId= names one that cannot be read", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
    renderPage(POSTING, { templateId: "tpl-gone" });
    await screen.findByRole("button", { name: "Tailor CV" });

    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-1" }));
  });

  it("runs the existing generation for the job and opens the new CV's workspace with the chat", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    await renderScoredJob();

    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1"));
    expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-1" });
    expect(mockShowSnackbar).toHaveBeenCalledWith("CV ready", "success");
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({
        user_message: FIRST_MESSAGE,
        provider: "anthropic",
        context: {
          items: [
            {
              type: "cv",
              cvId: "cv-1",
              cvName: "Junior Frontend Engineer at Bloom Health",
              label: "Junior Frontend Engineer at Bloom Health",
            },
            {
              type: "job",
              postingId: POSTING,
              jobTitle: "Junior Frontend Engineer",
              companyName: "Bloom Health",
              jobDescription: DESCRIPTION,
              jobPostUrl: "https://jobs.example.com/1",
              label: "Junior Frontend Engineer",
            },
          ],
        },
      })
    );
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
    // The CV is being written by the tailor's own run (its chat session), whichever chat is shown.
    expect(useCvSuggestionStore.getState().writing["cv-1"]).toBe("tailor-session");
  });

  it("leaves no Job chip in the chat context, since the run carries the job itself", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    await renderScoredJob();

    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1"));
    expect(useChatContextStore.getState().items).toEqual([]);
    expect(mockShowSnackbar).not.toHaveBeenCalledWith(expect.stringContaining("The chat holds up to"), "warning");
  });

  it("leaves out the job fields the posting has none of", async () => {
    mockTailorPosting.mockResolvedValue({
      ...tailored,
      job: { jobTitle: "", companyName: "Bloom Health", jobDescription: DESCRIPTION, jobPostUrl: "" },
    });
    await renderScoredJob();

    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1"));
    expect(mockCreateSession).toHaveBeenCalledTimes(1);
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({
        context: {
          items: [
            expect.objectContaining({ type: "cv" }),
            {
              type: "job",
              postingId: POSTING,
              companyName: "Bloom Health",
              jobDescription: DESCRIPTION,
              label: "Bloom Health",
            },
          ],
        },
      })
    );
  });

  it("keeps every action off while the CV's workspace opens, so no second AI session can start", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    // The route never finishes loading: the page stays as it is.
    mockPush.mockReturnValue(new Promise(() => undefined));
    await renderScoredJob();

    fireEvent.click(tailorButton());
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1"));

    await waitFor(() => expect(tailorButton()).toHaveAttribute("aria-disabled", "true"));
    expect(screen.queryByText(/the AI assistant did not start/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open CV" })).not.toBeInTheDocument();
    expect(instructionsField()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Existing CV" })).toBeDisabled();
    fireEvent.click(tailorButton());

    expect(mockTailorPosting).toHaveBeenCalledTimes(1);
    expect(mockCreateSession).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("keeps Tailor CV focusable while it runs, so focus stays on it; a second press sends nothing", async () => {
    mockTailorPosting.mockReturnValue(new Promise(() => undefined));
    await renderScoredJob();

    tailorButton().focus();
    fireEvent.click(tailorButton());

    await waitFor(() => expect(tailorButton()).toHaveAttribute("aria-disabled", "true"));
    expect(tailorButton()).toBeEnabled();
    expect(tailorButton()).toHaveFocus();
    fireEvent.click(tailorButton());
    expect(mockTailorPosting).toHaveBeenCalledTimes(1);
  });

  it("sends the user's instructions for the AI in the chat's first message", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    await renderScoredJob();

    expect(instructionsField()).toHaveAttribute("maxlength", "1000");
    fireEvent.change(instructionsField(), { target: { value: "  dont add projects to this cv  " } });
    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1"));
    expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-1" });
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({ user_message: `${FIRST_MESSAGE}\n\nMy instructions: dont add projects to this cv` })
    );
  });

  it("sends no instructions line when the field only holds spaces", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    await renderScoredJob();

    fireEvent.change(instructionsField(), { target: { value: "   " } });
    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockCreateSession).toHaveBeenCalledTimes(1));
    expect(mockCreateSession).toHaveBeenCalledWith(expect.objectContaining({ user_message: FIRST_MESSAGE }));
  });

  it("loads the saved jobs again once the CV is tailored, as they name the job's tailored CV", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    const loadSaved = jest.fn().mockResolvedValue([]);
    const SavedJobs = () => {
      useSWR(SAVED_JOBS_KEY, loadSaved);
      return null;
    };
    await renderScoredJob(undefined, <SavedJobs />);
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(1));

    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(2));
  });

  it("names the CV as the server will when the user names none", async () => {
    const item = makeItem({ match: MATCH });
    await renderScoredJob({ ...item, job: { ...item.job, title: "" } });

    expect(screen.getByRole("textbox", { name: "CV name (optional)" })).toHaveAttribute("placeholder", "Bloom Health");
  });

  it("names a CV for a job with no title or company Tailored CV", async () => {
    const item = makeItem({ match: MATCH });
    await renderScoredJob({ ...item, job: { ...item.job, title: "", company: "" } });

    expect(screen.getByRole("textbox", { name: "CV name (optional)" })).toHaveAttribute("placeholder", "Tailored CV");
  });

  it("picks the template from its thumbnail, as a radio group that works with the keyboard", async () => {
    pickerState.pages = [
      { id: "tpl-1", name: "Modern", thumbnailUrl: "/modern.png" },
      { id: "tpl-2", name: "Classic", thumbnailUrl: "/classic.png" },
      { id: "tpl-3", name: "Compact", thumbnailUrl: "/compact.png" },
    ];
    mockTailorPosting.mockResolvedValue(tailored);
    await renderScoredJob();

    const group = screen.getByRole("radiogroup", { name: "Template" });
    const radio = (name: string) => within(group).getByRole("radio", { name });
    expect(radio("Modern")).toHaveAttribute("aria-checked", "true");
    expect(radio("Modern")).toHaveAttribute("tabindex", "0");
    expect(radio("Classic")).toHaveAttribute("tabindex", "-1");
    expect(screen.queryByRole("combobox", { name: "Template" })).not.toBeInTheDocument();

    fireEvent.click(radio("Compact"));
    expect(radio("Compact")).toHaveAttribute("aria-checked", "true");
    expect(radio("Modern")).toHaveAttribute("aria-checked", "false");

    // Arrows move the choice (and wrap around), Home goes to the first one.
    fireEvent.keyDown(radio("Compact"), { key: "ArrowRight" });
    expect(radio("Modern")).toHaveAttribute("aria-checked", "true");
    expect(radio("Modern")).toHaveFocus();
    fireEvent.keyDown(radio("Modern"), { key: "ArrowLeft" });
    expect(radio("Compact")).toHaveFocus();
    fireEvent.keyDown(radio("Compact"), { key: "Home" });
    fireEvent.keyDown(radio("Modern"), { key: "ArrowDown" });
    expect(radio("Classic")).toHaveAttribute("aria-checked", "true");

    fireEvent.click(tailorButton());
    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-2" }));
  });

  describe("the default template", () => {
    const WITH_PREVIEWS = [
      { id: "tpl-1", name: "Modern", thumbnailUrl: "/modern.png" },
      { id: "tpl-2", name: "Classic", thumbnailUrl: "/classic.png" },
      { id: "tpl-3", name: "Compact", thumbnailUrl: "/compact.png" },
    ];

    it("is the user's most used template, which comes first in the list", async () => {
      pickerState.pages = WITH_PREVIEWS;
      pickerState.mostUsed = [{ id: "tpl-3", name: "Compact", thumbnailUrl: "/compact.png", cv_count: 4 }];
      mockTailorPosting.mockResolvedValue(tailored);
      await renderScoredJob();

      const group = screen.getByRole("radiogroup", { name: "Template" });
      expect(within(group).getAllByRole("radio").map((radio) => radio.getAttribute("aria-label"))).toEqual(["Compact", "Modern", "Classic"]);
      expect(within(group).getByRole("radio", { name: "Compact" })).toHaveAttribute("aria-checked", "true");
      expect(within(group).getByText("4 CVs")).toBeInTheDocument();

      fireEvent.click(tailorButton());
      await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-3" }));
    });

    it("is the template of ?templateId= when there is one, though another is most used", async () => {
      pickerState.pages = WITH_PREVIEWS;
      pickerState.mostUsed = [{ id: "tpl-3", name: "Compact", thumbnailUrl: "/compact.png", cv_count: 4 }];
      mockTailorPosting.mockResolvedValue(tailored);
      mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
      renderPage(POSTING, { templateId: "tpl-2" });
      await screen.findByRole("button", { name: "Tailor CV" });

      const group = screen.getByRole("radiogroup", { name: "Template" });
      expect(within(group).getByRole("radio", { name: "Classic" })).toHaveAttribute("aria-checked", "true");

      fireEvent.click(tailorButton());
      await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-2" }));
    });

    it("waits for the most used and the first page before it shows the tiles, so it never jumps", async () => {
      pickerState.pages = WITH_PREVIEWS;
      pickerState.mostUsedLoading = true;
      await renderScoredJob();

      expect(screen.getByRole("progressbar", { name: "Loading templates" })).toBeInTheDocument();
      expect(screen.queryByRole("radiogroup", { name: "Template" })).not.toBeInTheDocument();
    });

    it("keeps Browse all templates as a text button in the header row", async () => {
      pickerState.pages = WITH_PREVIEWS;
      await renderScoredJob();

      expect(screen.getByRole("button", { name: "Browse all templates" })).toHaveClass("MuiButton-text");
    });
  });

  it("makes a new CV instead of reusing the one already tailored for the job", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    await renderScoredJob(makeItem({ match: MATCH }, { tailoredCvId: "cv-old" }));

    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-1", forceNew: true }));
  });

  it("writes the job onto an existing CV when the user picks one", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-9", "My base CV")] as never);
    mockTailorPosting.mockResolvedValue({ ...tailored, cvId: "cv-9", created: false });
    await renderScoredJob();

    fireEvent.click(screen.getByRole("button", { name: "Existing CV" }));
    choose(await screen.findByRole("combobox", { name: "CV" }), "My base CV");
    fireEvent.click(tailorButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-9"));
    expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { cvId: "cv-9" });
  });

  describe("a CV the server reuses (already tailored for the job)", () => {
    it("opens it without starting the AI again", async () => {
      mockTailorPosting.mockResolvedValue(reusedCv);
      await renderScoredJob();

      fireEvent.click(tailorButton());

      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-existing"));
      expect(mockShowSnackbar).toHaveBeenCalledWith("Opening your tailored CV", "info");
      expect(mockShowSnackbar).not.toHaveBeenCalledWith("CV ready", "success");
      expect(mockCreateSession).not.toHaveBeenCalled();
      expect(useChatContextStore.getState().items).toEqual([]);
    });

    it("starts the AI on it when the user wrote instructions", async () => {
      mockTailorPosting.mockResolvedValue(reusedCv);
      await renderScoredJob();

      fireEvent.change(instructionsField(), { target: { value: "dont add projects" } });
      fireEvent.click(tailorButton());

      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-existing"));
      expect(mockCreateSession).toHaveBeenCalledWith(
        expect.objectContaining({
          user_message: `${FIRST_MESSAGE}\n\nMy instructions: dont add projects`,
          context: { items: expect.arrayContaining([expect.objectContaining({ type: "cv", cvId: "cv-existing" })]) },
        })
      );
      expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
    });

    it("does not start the AI for instructions of only spaces", async () => {
      mockTailorPosting.mockResolvedValue(reusedCv);
      await renderScoredJob();

      fireEvent.change(instructionsField(), { target: { value: "   " } });
      fireEvent.click(tailorButton());

      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-existing"));
      expect(mockCreateSession).not.toHaveBeenCalled();
    });
  });

  it("says inline when tailoring is refused and keeps the page", async () => {
    mockTailorPosting.mockRejectedValue(apiError(409, { code: "TAILOR_IN_PROGRESS", message: "x" }));
    await renderScoredJob();

    fireEvent.click(tailorButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A CV is already being tailored for this job. Please wait a moment and try again."
    );
    expect(mockPush).not.toHaveBeenCalled();
    expect(tailorButton()).toBeEnabled();
  });

  it("asks for another CV when the chosen one no longer exists (CV_NOT_FOUND), without sending it again", async () => {
    mockFetcherCvs
      .mockResolvedValueOnce([cvRow("cv-1", "Main CV", "https://jobs.example.com/1"), cvRow("cv-2", "Other CV")] as never)
      .mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    mockTailorPosting
      .mockRejectedValueOnce(apiError(404, { code: "CV_NOT_FOUND", message: "CV not found" }))
      .mockResolvedValueOnce({ ...tailored, cvId: "cv-1", created: false });
    await renderScoredJob();

    fireEvent.click(screen.getByRole("button", { name: "Existing CV" }));
    const select = await screen.findByRole("combobox", { name: "CV" });
    await waitFor(() => expect(select).toHaveTextContent("Main CV"));
    choose(select, "Other CV");
    fireEvent.click(tailorButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("That CV no longer exists. Choose another CV.");
    expect(screen.getByRole("alert")).not.toHaveTextContent("CV not found");
    expect(mockTailorPosting).toHaveBeenLastCalledWith(POSTING, { cvId: "cv-2" });
    expect(mockPush).not.toHaveBeenCalled();
    expect(pickerState.retry).not.toHaveBeenCalled();
    // The list is loaded again without the CV that is gone, and the default is chosen again.
    await waitFor(() => expect(mockFetcherCvs).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "CV" })).toHaveTextContent("Main CV"));

    fireEvent.click(tailorButton());
    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(2));
    expect(mockTailorPosting).toHaveBeenLastCalledWith(POSTING, { cvId: "cv-1" });
  });

  it("loads the templates again when the chosen one no longer exists (TEMPLATE_NOT_FOUND), without sending it again", async () => {
    mockTailorPosting
      .mockRejectedValueOnce(apiError(404, { code: "TEMPLATE_NOT_FOUND", message: "Template not found" }))
      .mockResolvedValueOnce(tailored);
    await renderScoredJob();

    choose(screen.getByRole("combobox", { name: "Template" }), "Classic");
    fireEvent.click(tailorButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That template is no longer available. Choose another template."
    );
    expect(mockTailorPosting).toHaveBeenLastCalledWith(POSTING, { templateId: "tpl-2" });
    expect(pickerState.retry).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(tailorButton()).toBeEnabled());
    fireEvent.click(tailorButton());
    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(2));
    expect(mockTailorPosting).toHaveBeenLastCalledWith(POSTING, { templateId: "tpl-1" });
  });

  it("does not create a second CV when only the AI start failed, and keeps the instructions for the retry", async () => {
    mockTailorPosting.mockResolvedValue(tailored);
    mockCreateSession.mockImplementationOnce(() => {
      throw new Error("Chat unavailable");
    });
    await renderScoredJob();

    fireEvent.change(instructionsField(), { target: { value: "keep it to one page" } });
    fireEvent.click(tailorButton());

    expect(await screen.findByText(/is ready, but the AI assistant did not start/)).toBeInTheDocument();
    // The error's own text is never shown.
    expect(screen.queryByText(/Chat unavailable/)).not.toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
    // The other fields lock once the CV exists; the instructions can still be changed.
    expect(screen.getByRole("button", { name: "Existing CV" })).toBeDisabled();
    expect(instructionsField()).toBeEnabled();
    expect(instructionsField()).toHaveValue("keep it to one page");

    fireEvent.click(screen.getByRole("button", { name: "Open CV" }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1"));
    expect(mockTailorPosting).toHaveBeenCalledTimes(1);
    expect(mockCreateSession).toHaveBeenCalledTimes(2);
    expect(mockCreateSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ user_message: `${FIRST_MESSAGE}\n\nMy instructions: keep it to one page` })
    );
  });

  describe("a job with only a short description", () => {
    const FULL_TEXT = "We are looking for a frontend engineer. ".repeat(6);
    const ADD_DESCRIPTION = "Add the full job description (optional)";
    const shortItem = (state: Partial<JobState> = {}): FeedItem => {
      const item = makeItem({ scorable: false }, state);
      return { ...item, job: { ...item.job, descriptionComplete: false } };
    };

    it("saves a pasted full description before tailoring", async () => {
      const item = shortItem();
      mockPutDescription.mockResolvedValue({ postingId: POSTING, state: item.state });
      mockTailorPosting.mockResolvedValue(tailored);
      await renderScoredJob(item);

      expect(screen.getByText("This job only has a short description.")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: ADD_DESCRIPTION }));
      const field = screen.getByRole("textbox", { name: "Full description (optional)" });
      expect(field).toHaveFocus();

      fireEvent.change(field, { target: { value: FULL_TEXT } });
      fireEvent.click(tailorButton());

      await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(1));
      expect(mockPutDescription).toHaveBeenCalledWith(POSTING, FULL_TEXT.trim());
      expect(mockPutDescription.mock.invocationCallOrder[0]).toBeLessThan(mockTailorPosting.mock.invocationCallOrder[0]);
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1"));
    });

    it("does not tailor with a pasted text under 200 characters or when saving it fails", async () => {
      mockPutDescription.mockRejectedValue(apiError(400, { statusCode: 400, message: "text must be shorter" }));
      await renderScoredJob(shortItem());
      fireEvent.click(screen.getByRole("button", { name: ADD_DESCRIPTION }));
      const field = screen.getByRole("textbox", { name: "Full description (optional)" });

      fireEvent.change(field, { target: { value: "Short text" } });
      fireEvent.click(tailorButton());
      expect(screen.getByText("Paste at least 200 characters (10 so far).")).toBeInTheDocument();
      expect(mockPutDescription).not.toHaveBeenCalled();

      fireEvent.change(field, { target: { value: FULL_TEXT } });
      fireEvent.click(tailorButton());
      expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the description. Please try again.");
      expect(screen.queryByText(/text must be shorter/)).not.toBeInTheDocument();
      expect(mockTailorPosting).not.toHaveBeenCalled();
    });

    it("does not save the description again when tailoring is retried after a failure", async () => {
      const item = shortItem();
      mockPutDescription.mockResolvedValue({ postingId: POSTING, state: { ...item.state, hasCustomDescription: true } });
      mockTailorPosting
        .mockRejectedValueOnce(apiError(500, { statusCode: 500, message: "Internal error" }))
        .mockResolvedValueOnce(tailored);
      await renderScoredJob(item);

      fireEvent.click(screen.getByRole("button", { name: ADD_DESCRIPTION }));
      fireEvent.change(screen.getByRole("textbox", { name: "Full description (optional)" }), {
        target: { value: FULL_TEXT },
      });
      fireEvent.click(tailorButton());
      expect(await screen.findByRole("alert")).toHaveTextContent("Could not tailor your CV. Please try again.");
      expect(mockPutDescription).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Full description saved. It is written onto the CV and used for tailoring.")).toBeInTheDocument();
      expect(screen.queryByRole("textbox", { name: "Full description (optional)" })).not.toBeInTheDocument();

      await waitFor(() => expect(tailorButton()).toBeEnabled());
      fireEvent.click(tailorButton());
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1"));
      expect(mockTailorPosting).toHaveBeenCalledTimes(2);
      expect(mockPutDescription).toHaveBeenCalledTimes(1);
    });

    it("tailors without a pasted text when the field stays empty", async () => {
      mockTailorPosting.mockResolvedValue(tailored);
      await renderScoredJob(shortItem());

      fireEvent.click(tailorButton());

      await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(1));
      expect(mockPutDescription).not.toHaveBeenCalled();
    });

    it("offers no field for a job whose full description was pasted", async () => {
      await renderScoredJob({ ...shortItem({ hasCustomDescription: true }), scorable: true });

      expect(screen.queryByRole("button", { name: ADD_DESCRIPTION })).not.toBeInTheDocument();
      expect(screen.queryByRole("textbox", { name: "Full description (optional)" })).not.toBeInTheDocument();
    });
  });
});
