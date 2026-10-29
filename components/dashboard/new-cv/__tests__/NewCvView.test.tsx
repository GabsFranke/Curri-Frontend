import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import {
  getActiveMatchRun,
  getMatchRun,
  getPosting,
  getSearchStatus,
  scoreManualPosting,
  scorePosting,
  tailorPosting,
} from "@/lib/api/jobs";
import { fetcherCvs } from "@/lib/swrFetchers";
import type { FeedItem, JobMatchScore, JobState, MatchRun, SearchStatus } from "@/types/jobs.types";
import NewCvView from "../NewCvView";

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

jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: () => ({
    templates: [
      { id: "tpl-1", name: "Modern" },
      { id: "tpl-2", name: "Classic" },
    ],
    isLoading: false,
    error: undefined,
    mutate: jest.fn(),
  }),
}));
jest.mock("@/hooks/useActiveModel", () => ({
  useActiveModel: () => ({ modelId: "model-q", provider: "anthropic" }),
}));

const mockSetChatDrawerOpen = jest.fn();
const mockCreateSession = jest.fn();
const mockAddJobToContext = jest.fn();
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: mockSetChatDrawerOpen }),
}));
jest.mock("@/store/chatSessionStore", () => ({
  useChatSessionStore: (selector: (state: unknown) => unknown) =>
    selector({ createSessionWithInitialAction: mockCreateSession }),
}));
jest.mock("@/store/chatContextStore", () => ({
  useChatContextStore: (selector: (state: unknown) => unknown) =>
    selector({ addJobToContext: mockAddJobToContext, addToContext: jest.fn() }),
}));
jest.mock("@/store/userSettingsStore", () => ({
  useUserSettingsStore: () => ({ modelGroup: "quality", fastModelId: "model-f", qualityModelId: "model-q" }),
}));

const mockGetPosting = getPosting as jest.MockedFunction<typeof getPosting>;
const mockGetSearchStatus = getSearchStatus as jest.MockedFunction<typeof getSearchStatus>;
const mockScoreManualPosting = scoreManualPosting as jest.MockedFunction<typeof scoreManualPosting>;
const mockScorePosting = scorePosting as jest.MockedFunction<typeof scorePosting>;
const mockGetActiveMatchRun = getActiveMatchRun as jest.MockedFunction<typeof getActiveMatchRun>;
const mockGetMatchRun = getMatchRun as jest.MockedFunction<typeof getMatchRun>;
const mockTailorPosting = tailorPosting as jest.MockedFunction<typeof tailorPosting>;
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
  providerLastSeenAt: FOUND_AT,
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

const apiError = (statusCode: number, message: unknown) => ({
  name: "ApiError",
  message: "[object Object]",
  statusCode,
  errorData: { statusCode, message },
});

const theme = createAppTheme();

function renderPage(postingId: string | null = null) {
  return render(
    <ThemeProvider theme={theme}>
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <NewCvView postingId={postingId} />
      </SWRConfig>
    </ThemeProvider>
  );
}

const descriptionField = () => screen.getByRole("textbox", { name: /Job description/ });
const scoreButton = () => screen.getByRole("button", { name: "Score job" });

beforeEach(() => {
  jest.clearAllMocks();
  mockGetSearchStatus.mockResolvedValue(makeStatus(12));
  mockGetActiveMatchRun.mockResolvedValue({ run: null, runs: [] });
  // A run read by id has not ended unless a test says so.
  mockGetMatchRun.mockReturnValue(new Promise(() => undefined));
  mockFetcherCvs.mockResolvedValue([]);
});

describe("NewCvView: paste", () => {
  it("shows the paste fields inline with the description's length rule and the score's cost", async () => {
    renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "New CV" })).toBeInTheDocument();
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

  it("asks for a description, then for 200 characters, before sending anything", () => {
    renderPage();

    fireEvent.click(scoreButton());
    expect(screen.getByRole("alert")).toHaveTextContent("Paste the job description.");

    fireEvent.change(descriptionField(), { target: { value: "Too short" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Paste at least 200 characters (9 so far).");
    fireEvent.click(scoreButton());

    expect(mockScoreManualPosting).not.toHaveBeenCalled();
  });

  it("says a description over 12,000 characters is too long as soon as it is pasted", () => {
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: "a".repeat(12_001) } });

    expect(screen.getByRole("alert")).toHaveTextContent("Too long: 12,001 characters. Shorten it to 12,000.");
    expect(screen.getByText("12,001 / 12,000")).toBeInTheDocument();
  });

  it("scores the pasted posting with what was filled in, then continues with the stored job", async () => {
    mockScoreManualPosting.mockResolvedValue({ postingId: "posting-new", scoring: "queued", run: makeRun() });
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.change(screen.getByRole("textbox", { name: "Job title" }), { target: { value: "  Frontend Engineer " } });
    fireEvent.change(screen.getByRole("textbox", { name: "Link (optional)" }), {
      target: { value: "https://jobs.example.com/1" },
    });
    fireEvent.click(scoreButton());

    expect(scoreButton()).toBeDisabled();
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/dashboard/my-cvs/new?postingId=posting-new"));
    expect(mockScoreManualPosting).toHaveBeenCalledWith({
      description: DESCRIPTION,
      title: "Frontend Engineer",
      url: "https://jobs.example.com/1",
    });
  });

  it.each([
    [
      "the pasted jobs limit",
      apiError(409, { code: "MANUAL_POSTINGS_LIMIT", message: "server text", details: { maxPostings: 500 } }),
      "You can keep at most 500 pasted jobs.",
    ],
    ["too many pastes", apiError(429, "ThrottlerException"), "Too many requests. Please wait a moment and try again."],
    [
      "an invalid posting",
      apiError(400, ["description must be longer"]),
      "Check the posting: the description must be 200 to 12,000 characters, the title and company at most 300 characters each.",
    ],
    ["a full queue", apiError(409, { code: "MATCH_QUEUE_FULL", message: "x" }), "Too many waiting. Try again soon."],
  ])("says plainly when the score is refused for %s", async (_name, error, text) => {
    mockScoreManualPosting.mockRejectedValue(error);
    renderPage();

    fireEvent.change(descriptionField(), { target: { value: DESCRIPTION } });
    fireEvent.click(scoreButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.getByRole("alert")).not.toHaveTextContent("server text");
    expect(scoreButton()).toBeEnabled();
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
  it("skips the paste step and shows the job's score like a scored job card", async () => {
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
    renderPage(POSTING);

    expect(await screen.findByRole("heading", { name: "Junior Frontend Engineer" })).toBeInTheDocument();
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

    endRun(
      makeRun({
        status: "completed",
        queuePosition: null,
        scored: 1,
        charge: { free: true, costCents: 0, promptTokens: 10, completionTokens: 5, jobsMatched: 1, cachedJobs: 0, freeScoresUsed: 1 },
        finishedAt: FOUND_AT,
      })
    );

    expect(await screen.findByRole("img", { name: "82% Strong match" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Scored 1 job. Used 1 free score."));
  });

  it("scores an unscored saved job from the page and says when it is refused", async () => {
    mockGetPosting.mockResolvedValue(makeItem());
    mockScorePosting.mockRejectedValueOnce(apiError(402, { message: "Insufficient funds" }));
    renderPage(POSTING);

    fireEvent.click(await screen.findByRole("button", { name: "Score job" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Not enough balance.");
    expect(mockScorePosting).toHaveBeenCalledWith(POSTING);

    mockScorePosting.mockResolvedValueOnce({ postingId: POSTING, scoring: "scoring", run: makeRun({ status: "running" }) });
    fireEvent.click(screen.getByRole("button", { name: "Score job" }));

    // The page follows the run the Score queued (the queue is read again), and the job shows it scoring.
    await waitFor(() => expect(mockGetActiveMatchRun).toHaveBeenCalledTimes(2));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Scoring the posting against your profile...");
      expect(screen.queryByRole("button", { name: "Score job" })).not.toBeInTheDocument();
    });
  });

  it("says when the job is no longer in the user's list", async () => {
    mockGetPosting.mockRejectedValue(apiError(404, { code: "JOB_NOT_FOUND", message: "x" }));
    renderPage(POSTING);

    expect(await screen.findByRole("heading", { name: "This job is no longer in your list." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Paste a posting" })).toHaveAttribute("href", "/dashboard/my-cvs/new");
  });
});

describe("NewCvView: tailor", () => {
  const tailored = {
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

  it("runs the existing generation for the job and opens the new CV's workspace with the chat", async () => {
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
    mockTailorPosting.mockResolvedValue(tailored);
    renderPage(POSTING);

    fireEvent.click(await screen.findByRole("button", { name: "Tailor CV" }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1"));
    expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-1" });
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({
        target_agent_id: "application_coordinator",
        user_message: "Tailor my CV for the Junior Frontend Engineer role at Bloom Health",
        provider: "anthropic",
        context: expect.objectContaining({ cvId: "cv-1", jobTitle: "Junior Frontend Engineer" }),
      })
    );
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
  });

  it("makes a new CV instead of reusing the one already tailored for the job", async () => {
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }, { tailoredCvId: "cv-old" }));
    mockTailorPosting.mockResolvedValue(tailored);
    renderPage(POSTING);

    fireEvent.click(await screen.findByRole("button", { name: "Tailor CV" }));

    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { templateId: "tpl-1", forceNew: true }));
  });

  it("writes the job onto an existing CV when the user picks one", async () => {
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
    mockFetcherCvs.mockResolvedValue([
      { id: "cv-9", auth0_user_id: "user-1", cv_name: "My base CV", created_at: new Date(), updated_at: new Date() },
    ] as unknown as Awaited<ReturnType<typeof fetcherCvs>>);
    mockTailorPosting.mockResolvedValue({ ...tailored, cvId: "cv-9", created: false });
    renderPage(POSTING);

    fireEvent.click(await screen.findByRole("button", { name: "Existing CV" }));
    const select = await screen.findByRole("combobox", { name: "CV" });
    fireEvent.mouseDown(select);
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "My base CV" }));
    fireEvent.click(screen.getByRole("button", { name: "Tailor CV" }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-9"));
    expect(mockTailorPosting).toHaveBeenCalledWith(POSTING, { cvId: "cv-9" });
  });

  it("says inline when tailoring is refused and keeps the page", async () => {
    mockGetPosting.mockResolvedValue(makeItem({ match: MATCH }));
    mockTailorPosting.mockRejectedValue(apiError(409, { code: "TAILOR_IN_PROGRESS", message: "x" }));
    renderPage(POSTING);

    fireEvent.click(await screen.findByRole("button", { name: "Tailor CV" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A CV is already being tailored for this job. Please wait a moment and try again."
    );
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Tailor CV" })).toBeEnabled();
  });
});
