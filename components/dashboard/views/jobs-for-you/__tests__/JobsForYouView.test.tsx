import React from "react";
import { act, configure, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import { createApplication } from "@/lib/api/applications";
import { fetcherCvs } from "@/lib/swrFetchers";
import type {
  FeedFacets,
  FeedItem,
  FeedQuery,
  FeedResponse,
  JobListing,
  JobMatchScore,
  JobState,
  MatchRun,
  SavedJobSearch,
  ScoreEstimate,
  ScoreSettings,
  SearchDraft,
  SearchRun,
  SearchStatus,
} from "@/types/jobs.types";
import { TOAST_DURATION_MS } from "@/components/common/Toast";
import JobsForYouView from "../../JobsForYouView";
import { BOARD_CARRY_OVER_MESSAGE } from "../hooks/useBoardCarryOver";
import { DRAFT_SAVE_DEBOUNCE_MS } from "../hooks/useSearchDraft";
import { RUN_POLL_INTERVAL_MS } from "../hooks/useSearchRun";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

jest.mock("@/lib/api/jobs");
jest.mock("@/lib/api/applications", () => ({
  ...jest.requireActual("@/lib/api/applications"),
  createApplication: jest.fn(),
}));
jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn() }));

// Every test mounts the whole view (MUI, SWR, dialogs) in jsdom and walks
// several async steps; a full parallel run is much slower than a single file.
jest.setTimeout(30_000);

/**
 * What waits on a dialog's exit transition (the page reachable again, focus
 * given back) can outlast `waitFor`'s default 1000 ms in a loaded full run.
 */
const AFTER_DIALOG = { timeout: 5000 };

// ---------- URL: a small history that next/navigation reads through useSyncExternalStore ----------

const PATH = "/dashboard/jobs-for-you";
let mockHistory: string[] = [""];
const mockListeners = new Set<() => void>();
const mockCurrentSearch = () => mockHistory[mockHistory.length - 1];
const mockSearchOf = (href: string) => (href.includes("?") ? href.slice(href.indexOf("?") + 1) : "");
const mockNotify = () => mockListeners.forEach((listener) => listener());
const mockSubscribe = (listener: () => void) => {
  mockListeners.add(listener);
  return () => {
    mockListeners.delete(listener);
  };
};
const mockRouter = {
  push: jest.fn((href: string) => {
    mockHistory.push(mockSearchOf(href));
    mockNotify();
  }),
  replace: jest.fn((href: string) => {
    mockHistory[mockHistory.length - 1] = mockSearchOf(href);
    mockNotify();
  }),
  back: jest.fn(() => {
    if (mockHistory.length > 1) mockHistory.pop();
    mockNotify();
  }),
  prefetch: jest.fn(),
};

jest.mock("next/navigation", () => {
  const { useSyncExternalStore } = jest.requireActual("react");
  return {
    usePathname: () => "/dashboard/jobs-for-you",
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(mockSubscribe, mockCurrentSearch, mockCurrentSearch)),
    useRouter: () => mockRouter,
  };
});

// ---------- App-level hooks and stores ----------

const mockFetchBalance = jest.fn(() => Promise.resolve());
jest.mock("@/store/billingStore", () => ({
  useBillingStore: { getState: () => ({ fetchBalance: mockFetchBalance }) },
}));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

// Imported by the Tailor dialog inside the real JobCardActions.
jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: () => ({ templates: [{ id: "tpl-1", name: "Modern" }], isLoading: false, error: undefined }),
}));
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ modelId: "m", provider: "openai" }) }));
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: jest.fn() }),
}));
jest.mock("@/store/chatSessionStore", () => ({
  useChatSessionStore: (selector: (state: unknown) => unknown) => selector({ createSessionWithInitialAction: jest.fn() }),
}));
jest.mock("@/store/chatContextStore", () => ({
  useChatContextStore: (selector: (state: unknown) => unknown) => selector({ addJobToContext: jest.fn(() => true) }),
}));
jest.mock("@/store/userSettingsStore", () => ({
  useUserSettingsStore: () => ({ modelGroup: "fast", fastModelId: "m", qualityModelId: "m" }),
}));

const api = jobsApi as jest.Mocked<typeof jobsApi>;
const mockCreateApplication = createApplication as jest.MockedFunction<typeof createApplication>;
const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;

// ---------- Fixtures ----------

const POSTING_A = "0f8e9c1a-2b3c-4d5e-8f90-123456789abc";
const POSTING_B = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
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

/**
 * `POST /applications` as the server answers it: a new application (201),
 * which marked its job applied, sent with that CV (or none); or with
 * `created` false the one the posting had (200).
 */
const recordedApplication = (cvId: string | null = null, created = true) => ({
  application: { id: "app-1", cv_metadata_id: cvId, created_at: FOUND_AT } as never,
  created,
});

const makeMatch = (overall: number): JobMatchScore => ({
  jobId: "ext-1",
  source: "fixture",
  jobTitle: "Engineer 1",
  company: "Company 1",
  overall,
  tier: overall >= 80 ? "strong" : overall >= 60 ? "moderate" : "weak",
  requirements: [
    { text: "React", kind: "must", met: true, evidence: "Listed in the Skills section" },
    { text: "Go", kind: "must", met: false, evidence: null },
  ],
  experience: null,
  role: null,
  summary: "Strong on React, but the role asks for Go.",
  scoredAt: FOUND_AT,
});

const makeItem = (
  postingId: string,
  index: number,
  overrides: Omit<Partial<FeedItem>, "job" | "state"> & { job?: Partial<JobListing>; state?: Partial<JobState> } = {}
): FeedItem => {
  const { job, state, ...rest } = overrides;
  return {
    postingId,
    job: {
      id: `ext-${index}`,
      source: "fixture",
      title: `Engineer ${index}`,
      company: `Company ${index}`,
      description: "Snippet",
      url: `https://example.com/jobs/${index}`,
      location: "Berlin",
      postedDate: "2026-10-05T00:00:00.000Z",
      ...job,
    },
    state: makeState(state),
    isNew: false,
    isStale: false,
    match: null,
    scoreOutdated: false,
    outdatedReason: null,
    scorable: true,
    ...rest,
  };
};

const makeFeed = (items: FeedItem[], extra: Partial<FeedResponse> = {}): FeedResponse => ({
  items,
  total: items.length,
  page: 1,
  limit: 20,
  hasMore: false,
  counts: { new: 0, saved: 0, applied: 0, hidden: 0 },
  ...extra,
});

const makeStatus = (extra: Partial<SearchStatus> = {}): SearchStatus => ({
  freeMatchAvailable: false,
  freeMatchUsed: true,
  profileSectionsFilled: 4,
  profileSectionsRequired: 3,
  freeMatchJobLimit: 25,
  paidMatchJobLimit: 50,
  savedSearchesCount: 0,
  hasPreviousSearch: true,
  lastCompletedRun: {
    id: "search-0",
    status: "completed",
    startedAt: "2026-10-07T00:00:00.000Z",
    finishedAt: "2026-10-07T00:00:09.000Z",
    postingsFound: 2,
    newPostings: 2,
  },
  providers: ["fixture"],
  ...extra,
});

const firstTimeStatus = () =>
  makeStatus({ freeMatchAvailable: true, freeMatchUsed: false, hasPreviousSearch: false, lastCompletedRun: null });

const makeDraft = (extra: Partial<SearchDraft> = {}): SearchDraft => ({
  queries: ["React developer", "TypeScript"],
  locations: ["AR"],
  filters: {},
  sort: "found",
  aiQueryKeys: [],
  aiQueryReasons: {},
  updatedAt: "2026-10-07T00:00:00.000Z",
  providerRequests: 1,
  ...extra,
});

/** A build that charged nothing (free scores left, the cached list, or no call). */
const NO_CHARGE = null;

const makeSearchRun = (overrides: Partial<SearchRun> = {}): SearchRun => ({
  id: "search-1",
  status: "completed",
  queries: ["Frontend engineer", "React developer"],
  locations: ["AR"],
  filters: {},
  refresh: false,
  providerCalls: 2,
  postingsFound: 12,
  newPostings: 5,
  failures: [],
  error: null,
  freeMatch: null,
  createdAt: "2026-10-08T10:00:00.000Z",
  startedAt: "2026-10-08T10:00:01.000Z",
  finishedAt: "2026-10-08T10:00:09.000Z",
  ...overrides,
});

const makeMatchRun = (overrides: Partial<MatchRun> = {}): MatchRun => ({
  id: "match-1",
  status: "running",
  origin: "manual",
  lane: "bulk",
  queuePosition: null,
  estimatedCostCents: null,
  searchRunId: null,
  free: false,
  postingIds: [POSTING_A, POSTING_B, "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e"],
  total: 3,
  scored: 0,
  skipped: [],
  charge: null,
  error: null,
  createdAt: "2026-10-08T10:00:00.000Z",
  startedAt: "2026-10-08T10:00:01.000Z",
  finishedAt: null,
  ...overrides,
});

const paidEstimate = (totalJobs: number, extra: Partial<ScoreEstimate> = {}): ScoreEstimate => ({
  selectionKind: "ids",
  totalJobs,
  selectedJobs: totalJobs,
  matchingJobs: totalJobs,
  alreadyQueuedJobs: 0,
  unscorableJobs: 0,
  cachedJobs: 0,
  uncachedJobs: totalJobs,
  alreadyScoredJobs: 0,
  free: false,
  freeMatchUsed: true,
  freeMatchEligible: true,
  profileSectionsFilled: 4,
  maxJobs: 50,
  cap: 50,
  capped: false,
  estimatedCostCents: 3,
  balanceCents: 500,
  reservedCents: 0,
  availableCents: 500,
  sufficientBalance: true,
  affordableJobs: totalJobs,
  queueAhead: { runs: 0, jobs: 0 },
  ...extra,
});

const makeSettings = (extra: Partial<ScoreSettings> = {}): ScoreSettings => ({
  autoScore: true,
  limitCents: 100,
  minLimitCents: 10,
  maxLimitCents: 500,
  maxJobsPerSearch: 200,
  updatedAt: "2026-10-07T00:00:00.000Z",
  ...extra,
});

/** `match-runs/active` listing these runs. */
const active = (...runs: MatchRun[]) => ({ run: runs[0] ?? null, runs });

/** The ids selection the score dialog estimates and starts. */
const ids = (...postingIds: string[]) => ({ kind: "ids" as const, postingIds });

const FACETS: FeedFacets = {
  total: 2,
  workplace: { remote: 1, onsite: 1 },
  employmentTypes: { FULLTIME: 2, PARTTIME: 0, CONTRACTOR: 0, INTERN: 0 },
  seniorities: { intern: 0, entry: 1, mid: 1, senior: 0, lead: 0, director: 0 },
  withSalary: 0,
  matchTiers: { strong: 0, moderate: 0, weak: 0, unscored: 2 },
  companies: [{ value: "Company 1", count: 1 }],
  locations: [{ value: "Berlin", count: 2 }],
  countries: [{ value: "AR", count: 1 }],
  worldwide: 1,
  reachUnknown: 0,
};

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

/** Resolves the snapshots in order; the last one repeats. */
function script<T>(...snapshots: T[]) {
  const queue = [...snapshots];
  return async () => (queue.length > 1 ? queue.shift() : queue[0]) as T;
}

const advance = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

/** Names of the jobs API functions that were called. */
const calledApi = () =>
  Object.entries(api)
    .filter(([, value]) => jest.isMockFunction(value) && value.mock.calls.length > 0)
    .map(([name]) => name)
    .sort();

/** The detail of a key fact in the drawer (`JobFactsGrid`), by its term. */
const factDetail = (drawer: HTMLElement, term: string) =>
  within(drawer).getByText(term, { selector: "dt" }).nextElementSibling as HTMLElement;

/** Mounts the view with a fresh SWR cache at `search`; mounting again is an F5. */
const renderView = (search?: string) => {
  if (search !== undefined) mockHistory = [search];
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <JobsForYouView />
    </SWRConfig>
  );
};

const itemA = () => makeItem(POSTING_A, 1);
const itemB = () => makeItem(POSTING_B, 2);

/**
 * Engineer 1 and 2 as the server lists them once marking applied (or
 * recording the job's application) flips their state: All leaves out
 * applied jobs, Applied lists only them, the other views both. A posting
 * keeps its one application, sent with the CV it was first recorded with.
 * `undone()`: the last change was "Mark as not applied".
 */
const serveAppliedLeavingAll = () => {
  const applied = new Set<string>();
  const applications = new Map<string, string | null>();
  let undone = false;
  const withState = (item: FeedItem): FeedItem =>
    applied.has(item.postingId) ? { ...item, state: { ...item.state, appliedAt: FOUND_AT } } : item;
  api.getFeed.mockImplementation(async (query) => {
    const items = [itemA(), itemB()].map(withState);
    const view = query?.view ?? "all";
    if (view === "all") return makeFeed(items.filter((item) => !applied.has(item.postingId)));
    if (view === "applied") return makeFeed(items.filter((item) => applied.has(item.postingId)));
    return makeFeed(items);
  });
  api.markApplied.mockImplementation(async (postingId) => {
    applied.add(postingId);
    undone = false;
    return { postingId, state: makeState({ appliedAt: FOUND_AT }) };
  });
  api.unmarkApplied.mockImplementation(async (postingId) => {
    applied.delete(postingId);
    undone = true;
    return { postingId, state: makeState() };
  });
  mockCreateApplication.mockImplementation(async (request) => {
    const postingId = request.posting_id as string;
    const created = !applications.has(postingId);
    if (created) applications.set(postingId, request.cv_id ?? null);
    applied.add(postingId);
    undone = false;
    return recordedApplication(applications.get(postingId), created);
  });
  return { undone: () => undone };
};

let openSpy: jest.SpyInstance;
/** Set by `mockBrowserLanguages`; restored after every test, also a failed one. */
let languagesSpy: jest.SpyInstance | null = null;

const mockBrowserLanguages = (languages: string[]) => {
  languagesSpy = jest.spyOn(window.navigator, "languages", "get").mockReturnValue(languages);
};

beforeEach(() => {
  jest.clearAllMocks();
  // The server's answer to a new application, without a CV unless a test says otherwise.
  mockCreateApplication.mockResolvedValue(recordedApplication());
  mockHistory = [""];
  window.localStorage.clear();
  openSpy = jest.spyOn(window, "open").mockReturnValue(null);
  mockFetcherCvs.mockResolvedValue([]);

  api.getSearchStatus.mockResolvedValue(makeStatus());
  api.getSearchDraft.mockResolvedValue(makeDraft());
  api.getFeed.mockResolvedValue(makeFeed([itemA(), itemB()]));
  api.getLatestSearchRun.mockResolvedValue({ run: makeSearchRun() });
  api.getActiveMatchRun.mockResolvedValue(active());
  api.getScoreSettings.mockResolvedValue(makeSettings());
  api.listSavedSearches.mockResolvedValue([]);
  api.getFeedFacets.mockResolvedValue(FACETS);
  // The filters panel's Pay group asks for these when the panel opens.
  api.getSalaryOptions.mockResolvedValue({ defaultCurrency: "USD", currencies: ["USD", "EUR"], suggestions: [] });
  // The board had nothing new to bring (the tests that need its jobs say so).
  api.importBoardJobs.mockResolvedValue({ added: 0 });
  api.putSearchDraft.mockImplementation(async (body) =>
    makeDraft({
      queries: body.queries,
      locations: body.locations ?? ["AR"],
      filters: body.filters ?? {},
      sort: body.sort ?? "found",
    })
  );
  api.markSeen.mockImplementation(async (postingId) => ({
    postingId,
    state: makeState({ seenAt: "2026-10-08T10:00:00.000Z" }),
  }));
});

afterEach(() => {
  openSpy.mockRestore();
  languagesSpy?.mockRestore();
  languagesSpy = null;
  jest.useRealTimers();
});

describe("JobsForYouView: page load and F5", () => {
  it("says how big Curri's job board is under the subtitle, and nothing when the stats fail", async () => {
    api.getBoardStats.mockResolvedValue({
      jobs: 21509,
      companies: 1966,
      checkedAt: "2026-10-15T06:30:00.000Z",
      computedAt: "2026-10-15T20:00:00.000Z",
    });
    const view = renderView();

    expect(
      await screen.findByText("Curri has 21,509 open jobs from 1,966 companies, updated daily.")
    ).toBeInTheDocument();
    view.unmount();

    api.getBoardStats.mockRejectedValue(apiError(503, { code: "STATS_UNAVAILABLE" }));
    const failed = renderView();
    expect(await screen.findByRole("heading", { level: 1, name: "Jobs For You" })).toBeInTheDocument();
    await waitFor(() => expect(api.getBoardStats).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/open jobs from/)).not.toBeInTheDocument();
    failed.unmount();

    // An empty board says nothing either, never "0 open jobs".
    api.getBoardStats.mockResolvedValue({ jobs: 0, companies: 0, checkedAt: null, computedAt: "2026-10-15T20:00:00.000Z" });
    renderView();
    await waitFor(() => expect(api.getBoardStats).toHaveBeenCalledTimes(3));
    await act(async () => undefined);
    expect(screen.queryByText(/open jobs? from/)).not.toBeInTheDocument();
  });

  it("restores tab, view, page, sort, filters and the drawer from the URL, reading only the inbox", async () => {
    jest.useFakeTimers();
    const seen = makeState({ seenAt: "2026-10-07T00:00:00.000Z", savedAt: "2026-10-07T00:00:00.000Z" });
    const saved = makeItem(POSTING_A, 1, { state: seen });
    api.getSearchDraft.mockResolvedValue(makeDraft({ sort: "match", filters: { remote: true } }));
    api.getFeed.mockResolvedValue(
      makeFeed([saved], { page: 2, total: 21, counts: { new: 0, saved: 21, applied: 0, hidden: 0 } })
    );
    api.getPosting.mockResolvedValue(
      makeItem(POSTING_A, 1, { state: seen, job: { description: "Full description.\nSecond paragraph." } })
    );
    const url = `view=saved&sort=match&page=2&remote=true&job=${POSTING_A}`;

    // The second mount, with a fresh cache and the same URL, is an F5.
    for (const _pass of [1, 2]) {
      jest.clearAllMocks();
      const view = renderView(url);

      const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
      expect(await within(drawer).findByText(/Second paragraph/)).toBeInTheDocument();
      // Only All is filtered: the Saved tab lists every saved job, and the URL keeps the filter for All.
      expect(api.getFeed).toHaveBeenLastCalledWith({
        view: "saved",
        sort: "match",
        page: 2,
      });
      expect(api.getPosting).toHaveBeenCalledWith(POSTING_A);
      // The drawer is modal, so the page behind it is aria-hidden.
      expect(screen.getByRole("tab", { name: "Saved (21)", hidden: true })).toHaveAttribute("aria-selected", "true");
      expect(screen.getByRole("button", { name: "Sort: Best match", hidden: true })).toBeInTheDocument();
      expect(screen.getByText("Your filters apply to the All tab only.")).toBeInTheDocument();
      expect(mockCurrentSearch()).toContain("remote=true");

      await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalled());
      // A draft PUT would only go out after the autosave debounce.
      await advance(DRAFT_SAVE_DEBOUNCE_MS);
      expect(calledApi()).toEqual([
        "getActiveMatchRun",
        "getBoardStats",
        "getFeed",
        "getLatestSearchRun",
        "getPosting",
        "getScoreSettings",
        "getSearchDraft",
        "getSearchStatus",
        "listSavedSearches",
      ]);
      expect(mockRouter.push).not.toHaveBeenCalled();
      expect(mockRouter.replace).not.toHaveBeenCalled();
      view.unmount();
    }
  });

  it("seeds a URL without filters from the draft, then mirrors filter and sort changes into the draft", async () => {
    jest.useFakeTimers();
    api.getSearchDraft.mockResolvedValue(makeDraft({ sort: "posted", filters: { remote: true } }));
    renderView("");

    await waitFor(() => expect(mockCurrentSearch()).toBe("sort=posted&remote=true"));
    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith({ view: "all", sort: "posted", page: 1, remote: "true", stack: true })
    );
    // A draft PUT would only go out after the autosave debounce.
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(api.putSearchDraft).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole("button", { name: "Sort: Recently posted" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Best match" }));
    expect(mockCurrentSearch()).toBe("sort=match&remote=true");
    await waitFor(
      () =>
        expect(api.putSearchDraft).toHaveBeenCalledWith({
          queries: ["React developer", "TypeScript"],
          locations: ["AR"],
          filters: { remote: true },
          sort: "match",
        }),
      { timeout: 3000 }
    );
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("takes the draft's filters and sort again when the nav links to the bare page, and saves no empty filters", async () => {
    jest.useFakeTimers();
    renderView("remote=true");
    fireEvent.click(await screen.findByRole("button", { name: "Sort: Recently found" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently posted" }));
    await waitFor(
      () => expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ filters: { remote: true }, sort: "posted" })),
      { timeout: 3000 }
    );
    const saves = api.putSearchDraft.mock.calls.length;

    // The sidebar's (or the bottom nav's) Jobs For You link; the view stays mounted.
    act(() => mockRouter.push(PATH));

    await waitFor(() => expect(mockCurrentSearch()).toBe("sort=posted&remote=true"));
    expect(await screen.findByRole("button", { name: "Remove Remote" })).toBeInTheDocument();
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(saves);
  });

  it("takes the draft's filters again on Back to an older entry without filters", async () => {
    jest.useFakeTimers();
    mockHistory = ["", "remote=true"];
    renderView();
    await waitFor(
      () => expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ filters: { remote: true } })),
      { timeout: 3000 }
    );

    act(() => mockRouter.back());

    await waitFor(() => expect(mockCurrentSearch()).toBe("remote=true"));
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).not.toHaveBeenCalledWith(expect.objectContaining({ filters: {} }));
  });

  it.each([
    [
      "a card opened",
      "",
      async () => {
        const card = await screen.findByRole("article", { name: "Engineer 1" });
        fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
      },
      `job=${POSTING_A}`,
      `sort=posted&remote=true&job=${POSTING_A}`,
    ],
    [
      "the Saved searches tab opened",
      "",
      async () => fireEvent.click(await screen.findByRole("tab", { name: "Saved searches (0)" })),
      "tab=searches",
      "tab=searches&sort=posted&remote=true",
    ],
    [
      "a missing job's drawer closed",
      `job=${POSTING_B}`,
      () =>
        waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("This job is no longer in your list.", "info")),
      "",
      "sort=posted&remote=true",
    ],
  ])(
    "takes the draft's filters and sort when it loads after %s, and saves no empty filters",
    async (_label, search, navigate, written, expected) => {
      jest.useFakeTimers();
      api.getPosting.mockImplementation(async (postingId) => {
        if (postingId === POSTING_A) return itemA();
        throw apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Not found" });
      });
      let resolveDraft: (draft: SearchDraft) => void = () => undefined;
      api.getSearchDraft.mockReturnValue(new Promise<SearchDraft>((resolve) => (resolveDraft = resolve)));
      renderView(search);

      // The view's own write, made while the draft loads.
      await navigate();
      expect(mockCurrentSearch()).toBe(written);

      await act(async () => resolveDraft(makeDraft({ filters: { remote: true }, sort: "posted" })));

      await waitFor(() => expect(mockCurrentSearch()).toBe(expected));
      await advance(DRAFT_SAVE_DEBOUNCE_MS);
      expect(api.putSearchDraft).not.toHaveBeenCalled();
    }
  );

  it.each([
    ["Clear all", "remote=true", makeDraft({ filters: { remote: true } }), () => fireEvent.click(screen.getByRole("button", { name: "Clear all" }))],
    ["the last chip removed", "remote=true", makeDraft({ filters: { remote: true } }), () => fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }))],
    [
      "the sort set back to the default",
      "sort=posted",
      makeDraft({ sort: "posted" }),
      () => {
        fireEvent.click(screen.getByRole("button", { name: "Sort: Recently posted" }));
        fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently found" }));
      },
    ],
  ])("saves no filters and the default sort after %s while the draft loads, without taking the draft's", async (_label, search, stored, clear) => {
    jest.useFakeTimers();
    let resolveDraft: (draft: SearchDraft) => void = () => undefined;
    api.getSearchDraft.mockReturnValue(new Promise<SearchDraft>((resolve) => (resolveDraft = resolve)));
    renderView(search);
    await screen.findByRole("article", { name: "Engineer 1" });

    // The view's own write, made while the draft loads.
    clear();
    expect(mockCurrentSearch()).toBe("");

    await act(async () => resolveDraft(stored));

    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ filters: {}, sort: "found" }));
    expect(mockCurrentSearch()).toBe("");
  });

  it("keeps a Clear all made while the draft loads after Back out of a job opened since", async () => {
    jest.useFakeTimers();
    api.getPosting.mockImplementation(async () => itemA());
    let resolveDraft: (draft: SearchDraft) => void = () => undefined;
    api.getSearchDraft.mockReturnValue(new Promise<SearchDraft>((resolve) => (resolveDraft = resolve)));
    renderView("remote=true");
    const card = await screen.findByRole("article", { name: "Engineer 1" });

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    await waitFor(() => expect(mockCurrentSearch()).toBe(`job=${POSTING_A}`));
    // The browser's Back, not the drawer's Close: a navigation that keeps the filters.
    act(() => mockRouter.back());
    expect(mockCurrentSearch()).toBe("");

    await act(async () => resolveDraft(makeDraft({ filters: { remote: true } })));

    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ filters: {}, sort: "found" }));
    expect(mockCurrentSearch()).toBe("");
  });

  it.each([
    ["Clear all", makeDraft({ filters: { remote: true } }), () => fireEvent.click(screen.getByRole("button", { name: "Clear all" }))],
    ["the last chip removed", makeDraft({ filters: { remote: true } }), () => fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }))],
    [
      "the sort set back to the default",
      makeDraft({ sort: "posted" }),
      () => {
        fireEvent.click(screen.getByRole("button", { name: "Sort: Recently posted" }));
        fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently found" }));
      },
    ],
  ])("saves no filters and the default sort after %s, without taking the draft's back", async (_label, stored, clear) => {
    jest.useFakeTimers();
    api.getSearchDraft.mockResolvedValue(stored);
    renderView("");
    await waitFor(() => expect(mockCurrentSearch()).not.toBe(""));
    await screen.findByRole("article", { name: "Engineer 1" });

    clear();

    expect(mockCurrentSearch()).toBe("");
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ filters: {}, sort: "found" }));
    expect(mockCurrentSearch()).toBe("");
  });

  it("reads a legacy draft (matchTier, sources) without crashing and mirrors it in the new shape", async () => {
    jest.useFakeTimers();
    api.getSearchDraft.mockResolvedValue(
      makeDraft({ filters: { matchTier: "strong", sources: ["jsearch"], remote: true } as SearchDraft["filters"] })
    );
    renderView("");

    await waitFor(() => expect(mockCurrentSearch()).toBe("remote=true&match=strong"));
    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith({
        view: "all",
        sort: "found",
        page: 1,
        remote: "true",
        matchTiers: "strong",
        stack: true,
      })
    );
    expect(await screen.findByRole("button", { name: "Remove Strong match" })).toBeInTheDocument();
    expect(screen.queryByText(/jsearch/i)).not.toBeInTheDocument();
    // `sources` has no UI and no URL key: the mirrored draft drops it.
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["React developer", "TypeScript"],
      locations: ["AR"],
      filters: { remote: true, matchTiers: ["strong"] },
      sort: "found",
    });
  });

  it("removes the v1 localStorage visit keys on mount", async () => {
    window.localStorage.setItem("curri.jobs.seen", "[]");
    window.localStorage.setItem("curri.jobs.lastVisitAt", "2026-10-01T00:00:00.000Z");
    window.localStorage.setItem("unrelated", "kept");
    renderView();

    await screen.findByRole("article", { name: "Engineer 1" });
    expect(window.localStorage.getItem("curri.jobs.seen")).toBeNull();
    expect(window.localStorage.getItem("curri.jobs.lastVisitAt")).toBeNull();
    expect(window.localStorage.getItem("unrelated")).toBe("kept");
  });

  it("shows a running search instead of the last search's jobs, then the jobs it found once it ends", async () => {
    jest.useFakeTimers();
    api.getSearchStatus.mockResolvedValue(makeStatus());
    const running = makeSearchRun({ status: "running", finishedAt: null });
    api.getLatestSearchRun.mockImplementation(script({ run: running }, { run: makeSearchRun() }));
    // All holds the newest search's jobs: a page read before this one ended may still be the last one's.
    let ended = false;
    const pending: Array<() => void> = [];
    api.getFeed.mockImplementation(() =>
      ended
        ? new Promise((resolve) => pending.push(() => resolve(makeFeed([itemB()]))))
        : Promise.resolve(makeFeed([itemA()]))
    );
    renderView();

    expect(await screen.findByText("Searching for jobs")).toBeInTheDocument();
    expect(screen.getByText("This search's jobs show up here when it finishes.")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();

    ended = true;
    await advance(RUN_POLL_INTERVAL_MS);
    // It ended and its jobs are on their way: still searching, never the last search's jobs.
    await waitFor(() => expect(pending.length).toBeGreaterThan(0));
    expect(screen.getByText("Searching for jobs")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();

    await act(async () => pending.splice(0).forEach((resolve) => resolve()));
    expect(await screen.findByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();
    expect(screen.queryByText("Searching for jobs")).not.toBeInTheDocument();
  });

  it("says the last search did not finish when it failed, instead of blaming the search words", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus());
    api.getLatestSearchRun.mockResolvedValue({
      run: makeSearchRun({ status: "failed", error: "INTERRUPTED", postingsFound: 0, newPostings: 0 }),
    });
    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView();

    expect(await screen.findByText("The last search did not finish")).toBeInTheDocument();
    expect(screen.getByText("Search again to see its jobs.")).toBeInTheDocument();
    expect(screen.queryByText("No jobs found")).not.toBeInTheDocument();
  });

  it("resumes an active search run and an active match run on load and polls both to the end", async () => {
    jest.useFakeTimers();
    const running = makeSearchRun({ status: "running", finishedAt: null });
    const completed = makeSearchRun({ postingsFound: 7, newPostings: 3 });
    api.getLatestSearchRun.mockImplementation(script({ run: running }, { run: running }, { run: completed }));
    const scoring = makeMatchRun({ scored: 1 });
    api.getActiveMatchRun.mockImplementation(script(active(scoring), active(makeMatchRun({ scored: 2 })), active()));
    api.getMatchRun.mockResolvedValue(
      makeMatchRun({
        status: "completed",
        scored: 3,
        finishedAt: "2026-10-08T10:01:00.000Z",
        charge: {
          free: false,
          costCents: 4.2,
          promptTokens: 900,
          completionTokens: 120,
          jobsMatched: 3,
          cachedJobs: 0,
          freeMatchUsed: false,
        },
      })
    );
    renderView();

    expect(await screen.findByText("Searching 2 searches...")).toBeInTheDocument();
    expect(await screen.findByText("Scoring 1 of 3")).toBeInTheDocument();
    const feedCalls = api.getFeed.mock.calls.length;

    await advance(RUN_POLL_INTERVAL_MS);
    expect(await screen.findByText("Scoring 2 of 3")).toBeInTheDocument();
    // A new score is readable now: the visible feed page is fetched again.
    await waitFor(() => expect(api.getFeed.mock.calls.length).toBeGreaterThan(feedCalls));

    await advance(RUN_POLL_INTERVAL_MS);
    expect(await screen.findByText("Found 7 jobs, 3 new.")).toBeInTheDocument();
    expect(await screen.findByText("Scored 3 jobs. Charged $0.042.")).toBeInTheDocument();
    expect(mockFetchBalance).toHaveBeenCalledTimes(1);
    expect(api.startSearchRun).not.toHaveBeenCalled();
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });
});

describe("JobsForYouView: a new user", () => {
  beforeEach(() => {
    api.getSearchStatus.mockResolvedValue(firstTimeStatus());
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: [], providerRequests: 0, updatedAt: null }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
  });

  /** The inbox probe of `useBoardImport`: one job of the All view is enough to tell. */
  const INBOX_PROBE = { view: "all", sort: "found", page: 1, limit: 1 };

  /** Like the server: the inbox is empty until the board's jobs come in. */
  const serveImport = (jobs: FeedItem[] = [itemA(), itemB()]) => {
    let imported = false;
    api.getFeed.mockImplementation(async () => makeFeed(imported ? jobs : []));
    api.importBoardJobs.mockImplementation(async () => {
      imported = true;
      return { added: jobs.length };
    });
  };

  it("sees the same page as everyone, filled with the board's latest jobs, and nothing calls the AI", async () => {
    serveImport();
    renderView();

    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search jobs" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Find my jobs" })).not.toBeInTheDocument();
    expect(api.getFeed).toHaveBeenCalledWith(INBOX_PROBE);
    expect(api.importBoardJobs).toHaveBeenCalledTimes(1);
    expect(api.importBoardJobs).toHaveBeenCalledWith({});
    expect(api.buildQueries).not.toHaveBeenCalled();
    expect(api.suggestDraftQueries).not.toHaveBeenCalled();
    expect(api.startSearchRun).not.toHaveBeenCalled();
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it("waits for the board's jobs instead of asking for a search while they come in", async () => {
    let imported = false;
    let finish: () => void = () => undefined;
    api.getFeed.mockImplementation(async () => makeFeed(imported ? [itemA()] : []));
    api.importBoardJobs.mockReturnValue(
      new Promise((resolve) => {
        finish = () => {
          imported = true;
          resolve({ added: 1 });
        };
      })
    );
    renderView();

    expect(await screen.findByText("Loading jobs")).toBeInTheDocument();
    expect(screen.queryByText("Start a search")).not.toBeInTheDocument();
    await act(async () => finish());
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
  });

  it("asks for a search, with Build from my profile and no AI call, when the board had no jobs to bring", async () => {
    api.getFeed.mockResolvedValue(makeFeed([]));
    api.importBoardJobs.mockResolvedValue({ added: 0 });
    renderView();

    expect(await screen.findByText("Start a search")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Build from my profile" })).toBeInTheDocument();
    expect(api.buildQueries).not.toHaveBeenCalled();
  });

  it("shows the normal empty list, quietly, when the latest jobs could not come over", async () => {
    api.getFeed.mockResolvedValue(makeFeed([]));
    api.importBoardJobs.mockRejectedValue(apiError(500, "boom"));
    renderView();

    expect(await screen.findByText("Start a search")).toBeInTheDocument();
    expect(screen.queryByText(/Could not bring/)).not.toBeInTheDocument();
  });

  it("brings nothing into an inbox that already has jobs", async () => {
    api.getFeed.mockResolvedValue(makeFeed([itemA()]));
    renderView();

    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    await waitFor(() => expect(api.getFeed).toHaveBeenCalledWith(INBOX_PROBE));
    expect(api.importBoardJobs).not.toHaveBeenCalled();
  });

  it("brings nothing for a user who searched before, and asks nothing to find out", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus());
    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView();

    expect(await screen.findByText("No jobs found")).toBeInTheDocument();
    expect(api.importBoardJobs).not.toHaveBeenCalled();
    expect(api.getFeed).not.toHaveBeenCalledWith(INBOX_PROBE);
  });

  it.each<[string, SearchRun | null, boolean]>([
    [
      "brings nothing while the first search still runs (an F5 during it), and asks nothing to find out",
      makeSearchRun({ status: "running", finishedAt: null }),
      false,
    ],
    ["brings the latest jobs once it knows no search runs", null, true],
  ])("%s, deciding only once the latest search run is known", async (_label, run, imports) => {
    serveImport();
    let answer: () => void = () => undefined;
    api.getLatestSearchRun.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = () => resolve({ run });
        })
    );
    renderView();

    // The status and the draft are in; the latest search run is not yet.
    const input = await screen.findByRole("textbox", { name: "Search jobs" });
    await waitFor(() => expect(input).toBeEnabled());
    await waitFor(() => expect(api.getSearchStatus).toHaveBeenCalled());
    await act(async () => undefined);
    expect(api.getFeed).not.toHaveBeenCalledWith(INBOX_PROBE);
    expect(api.importBoardJobs).not.toHaveBeenCalled();

    await act(async () => answer());
    if (imports) {
      expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
      expect(api.getFeed).toHaveBeenCalledWith(INBOX_PROBE);
      expect(api.importBoardJobs).toHaveBeenCalledTimes(1);
    } else {
      expect(await screen.findByText("Searching for jobs")).toBeInTheDocument();
      expect(api.getFeed).not.toHaveBeenCalledWith(INBOX_PROBE);
      expect(api.importBoardJobs).not.toHaveBeenCalled();
    }
  });

  it("starts a search that scores nothing by itself (no free match of its own)", async () => {
    serveImport();
    api.getSearchDraft.mockResolvedValue(makeDraft());
    api.startSearchRun.mockResolvedValue(makeSearchRun({ status: "queued", finishedAt: null }));
    renderView();

    await screen.findByRole("article", { name: "Engineer 1" });
    const search = screen.getByRole("button", { name: "Search" });
    await waitFor(() => expect(search).toBeEnabled());
    fireEvent.click(search);
    await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledWith({}));
    expect(screen.queryByText(/free match/)).not.toBeInTheDocument();
  });

  it("says how many free scores are left by Score jobs, and that a card's Score is free", async () => {
    serveImport();
    api.getSearchStatus.mockResolvedValue({ ...firstTimeStatus(), freeScoresLeft: 25, freeScoresTotal: 25 });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(screen.getByText("25 free scores left")).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Score this job" })).toHaveAccessibleDescription(
      "Score this job, free (25 left)"
    );
  });

  it("reads the free scores left again once a card's Score queued its job", async () => {
    serveImport();
    api.getSearchStatus
      .mockResolvedValueOnce({ ...firstTimeStatus(), freeScoresLeft: 25, freeScoresTotal: 25 })
      .mockResolvedValue({ ...firstTimeStatus(), freeScoresLeft: 24, freeScoresTotal: 25 });
    api.scorePosting.mockResolvedValue({
      postingId: POSTING_A,
      scoring: "queued",
      run: makeMatchRun({ id: "card-1", lane: "single", origin: "card", free: true, postingIds: [POSTING_A], total: 1 }),
    });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(screen.getByText("25 free scores left")).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Score this job" }));
    expect(await screen.findByText("24 free scores left")).toBeInTheDocument();
  });

  it("reads the free scores left again when Score jobs finds them used up elsewhere (409 FREE_MATCH_UNAVAILABLE)", async () => {
    serveImport();
    api.getSearchStatus
      .mockResolvedValueOnce({ ...firstTimeStatus(), freeScoresLeft: 25, freeScoresTotal: 25 })
      .mockResolvedValue({ ...firstTimeStatus(), freeScoresLeft: 0, freeScoresTotal: 25 });
    api.estimateMatchRun
      .mockResolvedValueOnce(paidEstimate(2, { free: true, freeScoresLeft: 25, estimatedCostCents: 0, cap: 25 }))
      .mockResolvedValue(paidEstimate(2));
    api.startMatchRun.mockRejectedValue(
      apiError(409, { statusCode: 409, code: "FREE_MATCH_UNAVAILABLE", message: "No free scores left" })
    );
    renderView();

    await screen.findByRole("article", { name: "Engineer 1" });
    expect(screen.getByText("25 free scores left")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Score jobs" }));
    const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
    fireEvent.click(await within(dialog).findByRole("button", { name: "Score 2 jobs free" }));

    expect(await within(dialog).findByText("Estimated cost about $0.03")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("25 free scores left")).not.toBeInTheDocument());
    expect(api.getSearchStatus).toHaveBeenCalledTimes(2);
  });
});

describe("JobsForYouView: draft and saved searches", () => {
  it("autosaves draft edits and shows them with their sparkles after a remount", async () => {
    api.getSearchDraft.mockResolvedValue(
      makeDraft({ queries: ["React developer", "TypeScript", "Go developer"], aiQueryKeys: ["typescript"] })
    );
    const view = renderView();

    // Removing a chip saves the draft without searching.
    fireEvent.click(await screen.findByTitle("Remove React developer"));
    expect(within(screen.getByRole("list", { name: "Search queries" })).queryByText("React developer")).not.toBeInTheDocument();
    await waitFor(
      () =>
        expect(api.putSearchDraft).toHaveBeenCalledWith({
          queries: ["TypeScript", "Go developer"],
          locations: ["AR"],
          filters: {},
          sort: "found",
        }),
      { timeout: 3000 }
    );
    view.unmount();

    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: ["TypeScript", "Go developer"], aiQueryKeys: ["typescript"] }));
    renderView();
    const list = await screen.findByRole("list", { name: "Search queries" });
    expect(await within(list).findByText("Go developer")).toBeInTheDocument();
    expect(within(list).getAllByTitle("Suggested by AI")).toHaveLength(1);
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it.each<[string, unknown, string]>([
    [
      "failed",
      apiError(500, "boom"),
      "Your latest search changes are not saved yet. They are sent again with your next change or search.",
    ],
    [
      "found no account",
      apiError(404, { statusCode: 404, code: "ACCOUNT_NOT_FOUND", message: "Account not found" }),
      "Your account could not be found. Sign in again.",
    ],
  ])("explains an autosave that %s", async (_label, error, message) => {
    api.putSearchDraft.mockRejectedValue(error);
    renderView();

    fireEvent.click(await screen.findByTitle("Remove React developer"));

    expect(await screen.findByText(message, {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it("only adds on Enter, with free scores left too; Search adds what is typed and runs, with no free match of its own", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ freeMatchAvailable: true, freeMatchUsed: false, freeScoresLeft: 25 }));
    api.startSearchRun.mockResolvedValue(makeSearchRun({ status: "queued", finishedAt: null }));
    renderView();

    const input = await screen.findByRole("textbox", { name: "Search jobs" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "Go developer, Rust" } });
    fireEvent.keyDown(input, { key: "Enter" });

    const list = screen.getByRole("list", { name: "Search queries" });
    expect(within(list).getByText("Go developer")).toBeInTheDocument();
    expect(within(list).getByText("Rust")).toBeInTheDocument();
    expect(screen.queryByText(/free match/)).not.toBeInTheDocument();
    expect(api.startSearchRun).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "Kotlin" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledWith({}));
    expect(api.putSearchDraft).toHaveBeenCalledWith(
      expect.objectContaining({ queries: ["React developer", "TypeScript", "Go developer", "Rust", "Kotlin"] })
    );
  });

  it("shows the empty search bar under the error when the searches cannot be loaded", async () => {
    api.getSearchDraft.mockRejectedValue(apiError(500, "boom"));
    renderView();

    expect(await screen.findByText("Could not load your searches.")).toBeInTheDocument();
    expect(screen.queryByText("Loading your searches...")).not.toBeInTheDocument();
    // The Location is unknown: no summary line (the error above says why).
    expect(screen.queryByText("Choose a location to search")).not.toBeInTheDocument();
    expect(screen.queryByText("Type a job title or skill to start")).not.toBeInTheDocument();
    const location = screen.getByRole("button", { name: "Choose location" });
    expect(location).toHaveTextContent("Choose location");
    expect(location).toBeDisabled();
    expect(screen.getByRole("button", { name: "Search" })).toBeDisabled();
  });

  it("adds what was typed on Shift+Enter (Search), comma-separated, saves the draft and runs the search", async () => {
    api.startSearchRun.mockResolvedValue(makeSearchRun({ status: "queued", finishedAt: null }));
    renderView();

    const input = await screen.findByRole("textbox", { name: "Search jobs" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "Go developer, typescript, Rust" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });

    await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledWith({}));
    // "typescript" is already a search: it is searched again, not added twice.
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["React developer", "TypeScript", "Go developer", "Rust"],
      locations: ["AR"],
      filters: {},
      sort: "found",
    });
    expect(api.putSearchDraft.mock.invocationCallOrder[0]).toBeLessThan(api.startSearchRun.mock.invocationCallOrder[0]);
    expect(input).toHaveValue("");
    expect(await screen.findByText("Searching 2 searches...")).toBeInTheDocument();
  });

  it("shows why the AI suggested a search, from the draft, on its chip", async () => {
    const reason = "Your profile shows four years of TypeScript in production.";
    api.getSearchDraft.mockResolvedValue(makeDraft({ aiQueryKeys: ["typescript"], aiQueryReasons: { typescript: reason } }));
    renderView();

    const list = await screen.findByRole("list", { name: "Search queries" });
    const ai = within(list).getByText("TypeScript").closest(".MuiChip-root") as HTMLElement;
    expect(ai).toHaveAccessibleDescription(reason);
    expect(within(list).getByText("React developer").closest(".MuiChip-root")).not.toHaveAccessibleDescription();
  });

  it("only adds on Enter: the chips are saved with the draft and nothing searches", async () => {
    renderView();

    const input = await screen.findByRole("textbox", { name: "Search jobs" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "Go developer" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(within(screen.getByRole("list", { name: "Search queries" })).getByText("Go developer")).toBeInTheDocument();
    expect(input).toHaveValue("");
    await waitFor(
      () =>
        expect(api.putSearchDraft).toHaveBeenCalledWith(
          expect.objectContaining({ queries: ["React developer", "TypeScript", "Go developer"] })
        ),
      { timeout: 3000 }
    );
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("saves the current search after sending the pending draft edits", async () => {
    api.createSavedSearch.mockResolvedValue({
      id: "s1",
      name: "Go roles",
      queries: ["React developer", "TypeScript", "Go developer"],
      locations: ["AR"],
      filters: {},
      sort: "found",
      aiQueryKeys: [],
      createdAt: FOUND_AT,
      updatedAt: FOUND_AT,
    });
    renderView();

    // A removed chip leaves a draft edit waiting for its debounced save.
    fireEvent.click(await screen.findByTitle("Remove TypeScript"));

    // Save search sits at the end of the summary line and sums up what is saved.
    const save = screen.getByRole("button", { name: "Save search" });
    expect(save).toHaveClass("MuiButton-text");
    fireEvent.click(save);
    const dialog = screen.getByRole("dialog", { name: "Save this search" });
    expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue("React developer in Argentina");
    expect(within(dialog).getByText("1 search · Argentina · No filters · Sorted by Recently found")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Show details" }));
    expect(within(within(dialog).getByRole("list", { name: "Searches" })).getByText("React developer")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Name" }), { target: { value: "Go roles" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(api.createSavedSearch).toHaveBeenCalledWith({ name: "Go roles" }));
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft.mock.invocationCallOrder[0]).toBeLessThan(
      api.createSavedSearch.mock.invocationCallOrder[0]
    );
    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Search saved", "success"));
  });

  it("runs a saved search: applies it, puts its filters and sort in the URL, then starts a search run", async () => {
    const saved: SavedJobSearch = {
      id: "s1",
      name: "Remote React",
      queries: ["React"],
      locations: ["AR"],
      filters: { remote: true },
      sort: "match",
      aiQueryKeys: ["react"],
      createdAt: FOUND_AT,
      updatedAt: FOUND_AT,
    };
    api.listSavedSearches.mockResolvedValue([saved]);
    api.applySavedSearch.mockResolvedValue(
      makeDraft({ queries: ["React"], filters: { remote: true }, sort: "match", aiQueryKeys: ["react"] })
    );
    api.startSearchRun.mockResolvedValue(makeSearchRun({ status: "queued", queries: ["React"], finishedAt: null }));
    renderView("tab=searches");

    expect(await screen.findByText("Sorted by Best match")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Run search" }));

    await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledWith({}));
    expect(api.applySavedSearch).toHaveBeenCalledWith("s1");
    expect(api.applySavedSearch.mock.invocationCallOrder[0]).toBeLessThan(
      api.startSearchRun.mock.invocationCallOrder[0]
    );
    expect(mockCurrentSearch()).toBe("sort=match&remote=true");
    expect(await screen.findByText("Searching 1 search...")).toBeInTheDocument();
    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith({ view: "all", sort: "match", page: 1, remote: "true", stack: true })
    );
  });

  const remoteReact: SavedJobSearch = {
    id: "s1",
    name: "Remote React",
    queries: ["React"],
    locations: ["AR"],
    filters: { remote: true },
    sort: "match",
    aiQueryKeys: [],
    createdAt: FOUND_AT,
    updatedAt: FOUND_AT,
  };

  it("runs a saved search once on a double click", async () => {
    api.listSavedSearches.mockResolvedValue([remoteReact]);
    const pendingApplies: Array<(draft: SearchDraft) => void> = [];
    api.applySavedSearch.mockImplementation(() => new Promise<SearchDraft>((resolve) => pendingApplies.push(resolve)));
    api.startSearchRun.mockResolvedValue(makeSearchRun({ status: "queued", queries: ["React"], finishedAt: null }));
    renderView("tab=searches");

    const run = await screen.findByRole("button", { name: "Run search" });
    fireEvent.click(run);
    fireEvent.click(run);
    await waitFor(() => expect(api.applySavedSearch).toHaveBeenCalled());
    await act(async () => {
      for (const resolve of pendingApplies) resolve(makeDraft({ queries: ["React"], filters: { remote: true }, sort: "match" }));
    });

    await waitFor(() => expect(api.startSearchRun).toHaveBeenCalled());
    expect(await screen.findByText("Searching 1 search...")).toBeInTheDocument();
    expect(api.applySavedSearch).toHaveBeenCalledTimes(1);
    expect(api.startSearchRun).toHaveBeenCalledTimes(1);
  });

  it("leaves saved searches to their tab: no menu and no searches header on the Jobs tab", async () => {
    api.listSavedSearches.mockResolvedValue([remoteReact]);
    renderView();

    expect(await screen.findByRole("tab", { name: "Saved searches (1)" })).toBeInTheDocument();
    await screen.findByRole("search", { name: "Job search" });
    expect(screen.queryByRole("button", { name: "Saved searches" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your searches" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Save search$/ })).toHaveLength(1);
  });

  it("offers Save current search on the Saved searches tab", async () => {
    api.createSavedSearch.mockResolvedValue({ ...remoteReact, name: "Mine" });
    renderView("tab=searches&remote=true");

    expect(await screen.findByText("No saved searches yet")).toBeInTheDocument();
    const save = screen.getByRole("button", { name: "Save current search" });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    const dialog = screen.getByRole("dialog", { name: "Save this search" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Show details" }));
    expect(within(within(dialog).getByRole("list", { name: "Filters" })).getByText("Remote")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Name" }), { target: { value: "Mine" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.createSavedSearch).toHaveBeenCalledWith({ name: "Mine" }));
  });

  it("disables Search without a Location and autosaves a country chosen in the Location popover", async () => {
    api.getSearchDraft.mockResolvedValue(makeDraft({ locations: [] }));
    renderView();

    const location = await screen.findByRole("button", { name: "Choose location" });
    await waitFor(() => expect(location).toBeEnabled());
    expect(screen.getByText("Choose a location to search")).toBeInTheDocument();
    const search = screen.getByRole("button", { name: "Search" });
    expect(search).toBeDisabled();
    expect(search).toHaveAccessibleDescription("Add the country you can work from");
    // Refresh ran the same search as Search: it is gone.
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();

    fireEvent.click(location);
    const field = screen.getByRole("combobox", { name: "Location" });
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "chile" } });
    fireEvent.click(await screen.findByRole("option", { name: "Chile" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    expect(await screen.findByRole("button", { name: "Location: Chile" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Search" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Search" })).not.toHaveAccessibleDescription();
    expect(screen.getByText("2 searches for jobs in or open to Chile")).toBeInTheDocument();
    await waitFor(
      () =>
        expect(api.putSearchDraft).toHaveBeenCalledWith({
          queries: ["React developer", "TypeScript"],
          locations: ["CL"],
          filters: {},
          sort: "found",
        }),
      { timeout: 3000 }
    );
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("loads a saved search that leaves the draft without a Location, asks for one and does not start a run", async () => {
    api.listSavedSearches.mockResolvedValue([{ ...remoteReact, locations: [] }]);
    api.getSearchDraft.mockResolvedValue(makeDraft({ locations: [] }));
    api.applySavedSearch.mockResolvedValue(
      makeDraft({ queries: ["React"], locations: [], filters: { remote: true }, sort: "match" })
    );
    renderView("tab=searches");

    expect(await screen.findByText("Not saved: runs with your current Location")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Run search" }));

    expect(
      await screen.findByText("Add the country you can work from under Location, then search.")
    ).toBeInTheDocument();
    expect(api.applySavedSearch).toHaveBeenCalledWith("s1");
    expect(api.startSearchRun).not.toHaveBeenCalled();
    expect(mockCurrentSearch()).toBe("sort=match&remote=true");
    expect(within(screen.getByRole("list", { name: "Search queries" })).getByText("React")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search" })).toBeDisabled();
  });

  it("adds what was typed on Shift+Enter without a Location, opens the Location popover and starts nothing", async () => {
    api.getSearchDraft.mockResolvedValue(makeDraft({ locations: [] }));
    renderView();

    const input = await screen.findByRole("textbox", { name: "Search jobs" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "Go developer" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });

    expect(await screen.findByRole("dialog", { name: "Location" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Search queries", hidden: true })).getByText("Go developer")).toBeInTheDocument();
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("only adds what was typed while a search runs", async () => {
    api.getLatestSearchRun.mockResolvedValue({ run: makeSearchRun({ status: "running", finishedAt: null }) });
    renderView();

    expect(await screen.findByRole("button", { name: "Searching..." })).toBeDisabled();
    const input = screen.getByRole("textbox", { name: "Search jobs" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "Go developer" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(within(screen.getByRole("list", { name: "Search queries" })).getByText("Go developer")).toBeInTheDocument();
    expect(screen.getByText("Added. Press Search when this search finishes to include it.")).toBeInTheDocument();
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("shows the friendly message when the server refuses a search without a Location", async () => {
    api.startSearchRun.mockRejectedValue(
      apiError(400, { statusCode: 400, code: "LOCATION_REQUIRED", message: "Add a location to search." })
    );
    renderView();

    const search = await screen.findByRole("button", { name: "Search" });
    await waitFor(() => expect(search).toBeEnabled());
    fireEvent.click(search);

    expect(await screen.findByText("Add the country you can work from under Location, then search.")).toBeInTheDocument();
    expect(screen.queryByText("Add a location to search.")).not.toBeInTheDocument();
  });

  it("shows no Location hint while the draft loads, for a user who has a Location", async () => {
    mockBrowserLanguages(["es-AR"]);
    let resolveDraft: (draft: SearchDraft) => void = () => undefined;
    api.getSearchDraft.mockReturnValue(new Promise<SearchDraft>((resolve) => (resolveDraft = resolve)));
    renderView();

    // While loading, the button shows (and is named) "Location".
    const location = await screen.findByRole("button", { name: "Location" });
    expect(location).toBeDisabled();
    expect(location).toHaveTextContent("Location");
    expect(screen.getByText("Loading your searches...")).toBeInTheDocument();
    expect(screen.queryByText("Choose a location to search")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search" })).not.toHaveAccessibleDescription();

    await act(async () => resolveDraft(makeDraft({ locations: ["UY"] })));
    expect(await screen.findByRole("button", { name: "Location: Uruguay" })).toHaveTextContent("Uruguay");
    expect(screen.queryByText("Choose a location to search")).not.toBeInTheDocument();
  });

  it("does not offer Run search while a search is running", async () => {
    api.listSavedSearches.mockResolvedValue([remoteReact]);
    api.getLatestSearchRun.mockResolvedValue({ run: makeSearchRun({ status: "running", finishedAt: null }) });
    renderView("tab=searches");

    await waitFor(() => expect(screen.getByRole("button", { name: "Run search" })).toBeDisabled());
    expect(screen.getByRole("button", { name: "More for Remote React" })).toBeEnabled();
  });

  it("shows why a saved search could not run on the Saved searches tab, never the server's text", async () => {
    api.listSavedSearches.mockResolvedValue([remoteReact]);
    api.applySavedSearch.mockRejectedValue(
      apiError(404, { statusCode: 404, code: "SAVED_SEARCH_NOT_FOUND", message: "Saved search not found" })
    );
    renderView("tab=searches");

    fireEvent.click(await screen.findByRole("button", { name: "Run search" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This saved search no longer exists.");
    expect(screen.getByRole("tab", { name: "Saved searches (1)" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText("Saved search not found")).not.toBeInTheDocument();
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("asks to run a saved search again when another search is already running", async () => {
    api.listSavedSearches.mockResolvedValue([remoteReact]);
    api.applySavedSearch.mockResolvedValue(makeDraft({ queries: ["React"], filters: { remote: true }, sort: "match" }));
    api.startSearchRun.mockRejectedValue(
      apiError(409, {
        statusCode: 409,
        code: "SEARCH_IN_PROGRESS",
        message: "A search is already running",
        details: { runId: "search-9" },
      })
    );
    renderView("tab=searches");

    fireEvent.click(await screen.findByRole("button", { name: "Run search" }));

    expect(
      await screen.findByText("Another search is already running. Run this saved search again when it finishes.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/Its results will appear here/)).not.toBeInTheDocument();
  });

  it("loads the saved searches again after a failure", async () => {
    api.listSavedSearches.mockRejectedValueOnce(apiError(500, "boom")).mockResolvedValue([remoteReact]);
    renderView("tab=searches");

    expect(await screen.findByText("Could not load your saved searches.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Remote React" })).toBeInTheDocument();
    expect(screen.queryByText("Could not load your saved searches.")).not.toBeInTheDocument();
  });
});

describe("JobsForYouView: inbox", () => {
  it("says when the inbox was last searched on the summary line, and Search starts a search run", async () => {
    api.getSearchStatus.mockResolvedValue(
      makeStatus({
        lastCompletedRun: {
          id: "search-0",
          status: "completed",
          startedAt: new Date(Date.now() - 6 * 60_000).toISOString(),
          finishedAt: new Date(Date.now() - 5 * 60_000 - 5_000).toISOString(),
          postingsFound: 2,
          newPostings: 0,
        },
      })
    );
    api.getSearchDraft.mockResolvedValue(makeDraft({ providerRequests: 3 }));
    api.startSearchRun.mockResolvedValue(makeSearchRun({ status: "queued", finishedAt: null }));
    renderView();

    expect(await screen.findByText("Last searched 5 minutes ago")).toBeInTheDocument();
    expect(screen.queryByText(/^Updated /)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
    const search = await screen.findByRole("button", { name: "Search" });
    await waitFor(() => expect(search).toBeEnabled());
    expect(screen.getByText("2 searches for jobs in or open to Argentina")).toBeInTheDocument();
    expect(screen.queryByText(/provider/i)).not.toBeInTheDocument();
    fireEvent.click(search);
    await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledWith({}));
    expect(await screen.findByText("Searching 2 searches...")).toBeInTheDocument();
  });

  it("applies filters from the panel as they change: URL, feed query, draft and chips", async () => {
    renderView();
    await screen.findByRole("article", { name: "Engineer 1" });
    api.getFeed.mockClear();

    const filtersButton = screen.getByRole("button", { name: "Filters" });
    expect(filtersButton).toHaveAttribute("aria-expanded", "false");
    // The closed panel is not mounted: the button points at nothing.
    expect(filtersButton).not.toHaveAttribute("aria-controls");
    fireEvent.click(filtersButton);
    const panel = await screen.findByRole("region", { name: "Filters" });
    expect(filtersButton).toHaveAttribute("aria-expanded", "true");
    expect(filtersButton).toHaveAttribute("aria-controls", panel.id);
    // The list stays next to the panel: no modal hides it.
    expect(screen.getByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    await waitFor(() => expect(api.getFeedFacets).toHaveBeenCalledWith("all"));
    fireEvent.click(await within(panel).findByRole("button", { name: "Remote, 1 job" }));
    const excludes = within(panel).getByRole("combobox", { name: "Title excludes" });
    fireEvent.change(excludes, { target: { value: "Senior,Lead," } });

    // Applied after a short pause, with no Show results.
    await waitFor(() => expect(mockCurrentSearch()).toBe("remote=true&notTitle=Senior&notTitle=Lead"));
    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith({
        view: "all",
        sort: "found",
        page: 1,
        remote: "true",
        titleExcludes: ["Senior", "Lead"],
        stack: true,
      })
    );
    // No count request of its own: the panel's header counts the list.
    expect(api.getFeed).not.toHaveBeenCalledWith(expect.objectContaining({ limit: 1 }));
    await waitFor(
      () =>
        expect(api.putSearchDraft).toHaveBeenCalledWith({
          queries: ["React developer", "TypeScript"],
          locations: ["AR"],
          filters: { remote: true, titleExcludes: ["Senior", "Lead"] },
          sort: "found",
        }),
      { timeout: 3000 }
    );

    // Two title exclusions make one chip; its popover removes one value at a time, and the panel follows.
    expect(screen.getByText("Title not: Senior, Lead")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Title not: 2 values, show all" }));
    const values = screen.getByRole("dialog", { name: "Title not filters" });
    fireEvent.click(within(values).getByRole("button", { name: "Remove Title not: Senior" }));
    expect(mockCurrentSearch()).toBe("remote=true&notTitle=Lead");
    await waitFor(() => expect(within(panel).queryByTitle("Remove Senior")).not.toBeInTheDocument());
    expect(within(panel).getByTitle("Remove Lead")).toBeInTheDocument();

    // "Edit in Filters" shows the chip's group in the panel.
    fireEvent.click(within(screen.getByRole("dialog", { name: "Title not filters" })).getByRole("button", { name: "Edit in Filters" }));
    const role = screen.getByText("Role").closest("summary") as HTMLElement;
    await waitFor(() => expect(role).toHaveFocus());
    expect(role.parentElement).toHaveProperty("open", true);
    expect(role.closest("[data-highlighted]")).not.toBeNull();

    // The Filters button closes it, and a single value's label opens it again at its group.
    fireEvent.click(filtersButton);
    await waitFor(() => expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument(), AFTER_DIALOG);
    expect(filtersButton).toHaveAttribute("aria-expanded", "false");
    expect(filtersButton).not.toHaveAttribute("aria-controls");
    fireEvent.click(screen.getByRole("button", { name: "Remote" }));
    const reopened = await screen.findByRole("region", { name: "Filters" });
    const location = within(reopened).getByText("Location").closest("summary") as HTMLElement;
    await waitFor(() => expect(location).toHaveFocus());
    fireEvent.click(within(reopened).getByRole("button", { name: "Close filters" }));
    // Focus goes back to the Filters button, though it no longer points at the closing panel.
    expect(filtersButton).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument(), AFTER_DIALOG);
    expect(mockCurrentSearch()).toBe("remote=true&notTitle=Lead");
  });

  it("keeps the filters panel to the All tab", async () => {
    renderView("remote=true");
    await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(screen.getByRole("button", { name: "Filters, 1 active" }));
    await screen.findByRole("region", { name: "Filters" });

    fireEvent.click(screen.getByRole("tab", { name: /^Saved \(/ }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument(), AFTER_DIALOG);
    expect(screen.getByText("Your filters apply to the All tab only.")).toBeInTheDocument();
  });

  it("reads open countries and no worldwide jobs from the URL into the feed query and the filter chips", async () => {
    renderView("open=ar,BR&noWorldwide=1");

    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith({
        view: "all",
        sort: "found",
        page: 1,
        eligibleCountries: "AR,BR",
        excludeWorldwide: "true",
        stack: true,
      })
    );
    const chips = await screen.findByRole("list", { name: "Active filters" });
    expect(within(chips).getByText("Open to: Argentina, Brazil")).toBeInTheDocument();
    expect(within(chips).getByText("No worldwide jobs")).toBeInTheDocument();

    fireEvent.click(within(chips).getByRole("button", { name: "Open to: 2 values, show all" }));
    const values = screen.getByRole("dialog", { name: "Open to filters" });
    fireEvent.click(within(values).getByRole("button", { name: "Remove Open to: Argentina" }));
    expect(mockCurrentSearch()).toBe("open=BR&noWorldwide=1");
  });

  it("explains an empty filtered list and clears the filters", async () => {
    api.getFeed.mockImplementation(async (query) => (query?.remote ? makeFeed([]) : makeFeed([itemA(), itemB()])));
    renderView("remote=true&posted=week");

    expect(await screen.findByText("No jobs match these filters")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(mockCurrentSearch()).toBe("");
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
  });

  it("never filters a status view: it lists every job it holds, and the filters wait for All", async () => {
    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView("view=saved&hideViewed=1&remote=true");

    expect(await screen.findByText("No saved jobs yet")).toBeInTheDocument();
    expect(screen.queryByText("No jobs match these filters")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Filters/ })).not.toBeInTheDocument();
    expect(screen.getByText("Your filters apply to the All tab only.")).toBeInTheDocument();
    expect(api.getFeed).toHaveBeenLastCalledWith({ view: "saved", sort: "found", page: 1 });

    fireEvent.click(screen.getByRole("tab", { name: /^All/ }));
    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith(
        expect.objectContaining({ view: "all", hideViewed: "true", remote: "true" })
      )
    );
    expect(await screen.findByRole("button", { name: "Filters, 2 active" })).toBeInTheDocument();
  });

  it("shows the seniority and the years of experience in the drawer, and no provider name", async () => {
    api.getPosting.mockResolvedValue(
      makeItem(POSTING_A, 1, { job: { seniority: "senior", minYearsExperience: 5, sourceTags: ["fixture", "jsearch"] } })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByText("Senior · 5+ years experience")).toBeInTheDocument();
    expect(drawer).not.toHaveTextContent(/fixture|jsearch|via /i);
  });

  /** A Himalayas posting as the backend maps it (contract 1.3 and 1.6), from the saved real response. */
  const himalayasJob = (overrides: Partial<JobListing> = {}): Partial<JobListing> => ({
    id: "newsela--contractor-senior-software-engineer-remote-argentina-brazil-chile-colombia-5007625389",
    source: "himalayas",
    title: "Contractor: Senior Software Engineer",
    company: "Newsela",
    url: "https://himalayas.app/companies/newsela/jobs/contractor-senior-software-engineer-remote-argentina-brazil-chile-colombia-5007625389",
    location: "Remote: Argentina, Brazil +5",
    isRemote: true,
    remoteScope: "restricted",
    locationRestrictions: ["AR", "BR", "CL", "CO", "CR", "EC", "MX"],
    timezoneRestrictions: [-8, -7, -6, -5, -4, -3, -2],
    expiresAt: "2026-11-23T00:00:00.000Z",
    attribution: {
      name: "Himalayas",
      url: "https://himalayas.app/companies/newsela/jobs/contractor-senior-software-engineer-remote-argentina-brazil-chile-colombia-5007625389",
    },
    syndicationAllowed: false,
    ...overrides,
  });

  it("shows the Himalayas credit under the list, and who can apply, the time zones and View on Himalayas in the drawer", async () => {
    const himalayas = makeItem(POSTING_A, 1, { job: himalayasJob() });
    api.getFeed.mockResolvedValue(makeFeed([himalayas, itemB()]));
    api.getPosting.mockResolvedValue(himalayas);
    renderView();

    const credit = await screen.findByRole("link", { name: "Remote jobs from Himalayas" });
    expect(credit).toHaveAttribute("href", "https://himalayas.app");
    expect(credit).toHaveAttribute("target", "_blank");
    expect(screen.getAllByRole("link", { name: /Remote jobs from/ })).toHaveLength(1);
    const list = screen.getByRole("list", { name: "Your jobs" });
    expect(list.compareDocumentPosition(credit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const card = screen.getByRole("article", { name: "Contractor: Senior Software Engineer" });
    fireEvent.click(within(card).getByRole("button", { name: "Contractor: Senior Software Engineer" }));
    const drawer = await screen.findByRole("dialog", { name: "Contractor: Senior Software Engineer" });
    const terms = within(drawer).getAllByRole("term").map((term) => term.textContent);
    expect(terms).toEqual(["Location", "Who can apply", "Time zones", "Posted"]);
    const whoCanApply = () => factDetail(drawer, "Who can apply");
    expect(whoCanApply()).toHaveTextContent("Candidates in Argentina, Brazil, Chile, Colombia, Costa Rica, Ecuador and 1 more");
    expect(factDetail(drawer, "Time zones")).toHaveTextContent("UTC-8 to UTC-2");

    const more = within(drawer).getByRole("button", { name: "and 1 more" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(whoCanApply()).toHaveTextContent(
      "Candidates in Argentina, Brazil, Chile, Colombia, Costa Rica, Ecuador, Mexico Show fewer"
    );
    expect(within(drawer).getByRole("button", { name: "Show fewer" })).toHaveAttribute("aria-expanded", "true");

    const original = within(drawer).getByRole("link", { name: /View on Himalayas/ });
    expect(original).toHaveAttribute("href", himalayasJob().attribution?.url);
    expect(original).toHaveAttribute("target", "_blank");
    expect(original).toHaveAttribute("rel", "noopener");
    expect(within(drawer).queryByRole("link", { name: /View original posting/ })).not.toBeInTheDocument();
    expect(within(drawer).getByText("Job data from Himalayas")).toBeInTheDocument();
  });

  it.each<[string, Partial<JobListing>, string, string | null]>([
    [
      "worldwide, any time zone",
      { remoteScope: "worldwide", locationRestrictions: [], timezoneRestrictions: Array.from({ length: 27 }, (_, i) => i - 12) },
      "Anyone, worldwide",
      "Any time zone",
    ],
    ["not stated (legacy remote rows)", { remoteScope: "unknown", locationRestrictions: [], timezoneRestrictions: [] }, "Not stated", null],
    ["one time zone", { locationRestrictions: ["AR"], timezoneRestrictions: [-3] }, "Candidates in Argentina", "UTC-3"],
  ])("says who can apply: %s", async (_label, job, whoCanApply, timeZones) => {
    api.getPosting.mockResolvedValue(makeItem(POSTING_A, 1, { job: himalayasJob(job) }));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Contractor: Senior Software Engineer" });
    expect(factDetail(drawer, "Who can apply").textContent).toBe(whoCanApply);
    if (timeZones) expect(factDetail(drawer, "Time zones").textContent).toBe(timeZones);
    else expect(within(drawer).queryByText("Time zones", { selector: "dt" })).not.toBeInTheDocument();
  });

  it("never scores a Careerjet excerpt: it offers to add the description instead, and credits Jobs from Careerjet", async () => {
    const careerjet = makeItem(POSTING_A, 1, {
      job: {
        id: "0caa00a94345e8c3368509cfe66dfd32",
        source: "careerjet",
        title: "Desarrollador Python",
        location: "Hybrid: Buenos Aires",
        isRemote: false,
        remoteScope: null,
        locationRestrictions: [],
        timezoneRestrictions: [],
        description: "Buscamos un desarrollador Python para...",
        descriptionComplete: false,
        url: "https://jobviewtrack.com/v2/abc",
        attribution: { name: "Careerjet", url: "https://jobviewtrack.com/v2/abc" },
        syndicationAllowed: false,
      },
      scorable: false,
    });
    api.getFeed.mockResolvedValue(makeFeed([careerjet, itemB()]));
    api.getPosting.mockResolvedValue(careerjet);
    renderView();

    const credit = await screen.findByRole("link", { name: "Jobs from Careerjet" });
    expect(credit).toHaveAttribute("href", "https://www.careerjet.com");
    const card = screen.getByRole("article", { name: "Desarrollador Python" });
    expect(within(card).getByText("Short description, so this job is not scored")).toBeInTheDocument();
    // In Score's place, and only there.
    const add = within(card).getByRole("button", { name: "Add the full description to score this job" });
    expect(add).toHaveTextContent("Add description");
    expect(add).toHaveAccessibleDescription("Paste the full description from the job posting to score this job");
    expect(within(card).queryByRole("button", { name: "Score this job" })).not.toBeInTheDocument();
    const other = screen.getByRole("article", { name: "Engineer 2" });
    expect(other).not.toHaveTextContent(/Short description|short description/);
    expect(within(other).getByRole("button", { name: "Score this job" })).toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: "Desarrollador Python" }));
    const drawer = await screen.findByRole("dialog", { name: "Desarrollador Python" });
    // The description section keeps its own note and its Add (Save only).
    expect(within(drawer).getByText("Short description: open the posting for full details")).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: "Add the full description" })).toBeInTheDocument();
    const matchSection = within(drawer).getByRole("region", { name: "How you match" });
    expect(
      within(matchSection).getByText(
        "This job only has a short description, so it is not scored. Add the full description from the posting to score it."
      )
    ).toBeInTheDocument();
    expect(within(matchSection).getByRole("button", { name: "Add description and score" })).toBeInTheDocument();
    expect(within(matchSection).queryByRole("button", { name: "See how you match" })).not.toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: /View on Careerjet/ })).toHaveAttribute(
      "href",
      "https://jobviewtrack.com/v2/abc"
    );
  });

  it("shows a converted salary in USD in the drawer and credits the exchange rates under the list", async () => {
    const ars = makeItem(POSTING_A, 1, {
      job: {
        location: "Buenos Aires, AR",
        salaryMin: 24_000_000,
        salaryMax: 30_000_000,
        salaryCurrency: "ARS",
        salaryMinUsd: 15806,
        salaryMaxUsd: 19757,
      },
    });
    api.getFeed.mockResolvedValue(makeFeed([ars, itemB()]));
    api.getPosting.mockResolvedValue(ars);
    renderView();

    const rates = await screen.findByRole("link", { name: "Rates By Exchange Rate API" });
    expect(rates).toHaveAttribute("href", "https://www.exchangerate-api.com");
    const list = screen.getByRole("list", { name: "Your jobs" });
    expect(list.compareDocumentPosition(rates) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const card = screen.getByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(factDetail(drawer, "Salary")).toHaveTextContent(/^ARS 24M - 30M\/yr/);
    expect(within(drawer).getByText(/^about \$16K - \$20K USD a year/)).toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: "Rates By Exchange Rate API" })).toHaveAttribute(
      "href",
      "https://www.exchangerate-api.com"
    );
  });

  it("credits the exchange rates under the list while a USD minimum filters it, converted salaries or not", async () => {
    renderView("salaryMin=100000");

    const rates = await screen.findByRole("link", { name: "Rates By Exchange Rate API" });
    expect(rates).toHaveAttribute("href", "https://www.exchangerate-api.com");
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Active filters" })).toHaveTextContent("$100K+/yr");
  });

  it("shows a salary per hour as posted, with its yearly USD estimate on the card and in the drawer", async () => {
    // The Himalayas posting: PLN 120 - 180 per hour, stored annualized (x2080) with its USD amounts.
    const pln = makeItem(POSTING_A, 1, {
      job: {
        salaryMin: 249_600,
        salaryMax: 374_400,
        salaryCurrency: "PLN",
        salaryPeriod: "hour",
        salaryMinUsd: 63_808,
        salaryMaxUsd: 95_713,
      },
    });
    api.getFeed.mockResolvedValue(makeFeed([pln, itemB()]));
    api.getPosting.mockResolvedValue(pln);
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    const salary = within(card).getByText("PLN 120 - 180/hour").closest(".MuiChip-root");
    expect(salary).toHaveAttribute("title", "about $64K - $96K USD a year (full-time estimate)");
    expect(salary).toHaveAttribute("tabindex", "0");

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(factDetail(drawer, "Salary")).toHaveTextContent(/^PLN 120 - 180\/hour/);
    expect(
      within(drawer).getByText(/^about \$64K - \$96K USD a year \(full-time estimate\)/)
    ).toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: "Rates By Exchange Rate API" })).toBeInTheDocument();
  });

  it("estimates a USD salary per hour without crediting the rates", async () => {
    const usd = makeItem(POSTING_A, 1, {
      job: { salaryMin: 52_000, salaryMax: 62_400, salaryCurrency: "USD", salaryPeriod: "hour", salaryMinUsd: 52_000, salaryMaxUsd: 62_400 },
    });
    api.getFeed.mockResolvedValue(makeFeed([usd]));
    api.getPosting.mockResolvedValue(usd);
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(factDetail(drawer, "Salary")).toHaveTextContent(/^\$25 - \$30\/hour/);
    expect(within(drawer).getByText("about $52K - $62K USD a year (full-time estimate)")).toBeInTheDocument();
    expect(within(drawer).queryByRole("link", { name: "Rates By Exchange Rate API" })).not.toBeInTheDocument();
  });

  it("reads a salary minimum in a local currency per month from the URL into the feed query and its chip", async () => {
    renderView("salaryMin=2000000&salaryCur=ARS&salaryPer=month");

    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith({
        view: "all",
        sort: "found",
        page: 1,
        salaryMin: 2000000,
        salaryCurrency: "ARS",
        salaryPeriod: "month",
        stack: true,
      })
    );
    const chips = await screen.findByRole("list", { name: "Active filters" });
    expect(within(chips).getByText(/^ARS.2M\+\/month$/)).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Rates By Exchange Rate API" })).toBeInTheDocument();
  });

  it("explains a currency the salary filter cannot use (400 UNKNOWN_CURRENCY)", async () => {
    api.getFeed.mockRejectedValue(
      apiError(400, { statusCode: 400, code: "UNKNOWN_CURRENCY", message: "Unknown currency XAU" })
    );
    renderView("salaryMin=10&salaryCur=XAU");

    expect(
      await screen.findByText(
        "Salaries in that currency cannot be compared yet. Choose another currency for the salary filter.",
        {},
        { timeout: 5000 }
      )
    ).toBeInTheDocument();
  });

  it("shows no USD line and no rates credit for salaries in USD", async () => {
    const usd = makeItem(POSTING_A, 1, {
      job: { salaryMin: 90000, salaryMax: 120000, salaryCurrency: "USD", salaryMinUsd: 90000, salaryMaxUsd: 120000 },
    });
    api.getFeed.mockResolvedValue(makeFeed([usd]));
    api.getPosting.mockResolvedValue(usd);
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(factDetail(drawer, "Salary").textContent).toBe("$90K - $120K/yr");
    expect(drawer).not.toHaveTextContent(/USD a year/);
    expect(screen.queryByRole("link", { name: "Rates By Exchange Rate API", hidden: true })).not.toBeInTheDocument();
  });

  it("shows no eligibility and no credit for an on-site posting without attribution", async () => {
    api.getPosting.mockResolvedValue(
      makeItem(POSTING_A, 1, { job: { remoteScope: null, locationRestrictions: [], timezoneRestrictions: [], attribution: null } })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByRole("link", { name: /View original posting/ })).toBeInTheDocument();
    expect(within(drawer).queryByText("Who can apply", { selector: "dt" })).not.toBeInTheDocument();
    expect(within(drawer).queryByText("Time zones", { selector: "dt" })).not.toBeInTheDocument();
    expect(drawer).not.toHaveTextContent(/Job data from/);
    expect(screen.queryByRole("link", { name: /Remote jobs from/ })).not.toBeInTheDocument();
  });

  it("closes the drawer after Add to Chat added its job, so the chat shows; a card's Add to Chat changes nothing else", async () => {
    // As getPosting returns it: with the pasted description (none).
    api.getPosting.mockResolvedValue(
      makeItem(POSTING_A, 1, { job: { description: "Full description." }, customDescription: null })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    await within(drawer).findByText("Full description.");
    fireEvent.click(within(drawer).getByRole("button", { name: "Add to Chat" }));

    expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Engineer 1" to chat context', "success");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockCurrentSearch()).toBe("");

    // From a card: added, and nothing opens or closes.
    jest.clearAllMocks();
    api.getPosting.mockResolvedValue(makeItem(POSTING_B, 2, { job: { description: "Full description." } }));
    const card = screen.getByRole("article", { name: "Engineer 2" });
    fireEvent.click(within(card).getByRole("button", { name: "Add to Chat" }));
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Engineer 2" to chat context', "success")
    );
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("adds the job but leaves the URL alone when the drawer closed and a filter changed during Add to Chat", async () => {
    let answer: (detail: FeedItem) => void = () => undefined;
    // The drawer's own read never ends, so Add to Chat reads the posting itself.
    api.getPosting
      .mockReturnValueOnce(new Promise(() => undefined))
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(await within(drawer).findByRole("button", { name: "Add to Chat" }));
    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // A filter changes before the read ends.
    act(() => mockRouter.replace(`${PATH}?remote=true`));
    jest.clearAllMocks();

    await act(async () => answer(makeItem(POSTING_A, 1, { customDescription: null })));

    expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Engineer 1" to chat context', "success");
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(mockCurrentSearch()).toBe("remote=true");
  });

  it("leaves the drawer open on another job when an earlier job's Add to Chat ends", async () => {
    let answer: (detail: FeedItem) => void = () => undefined;
    api.getPosting.mockImplementation((postingId: string) =>
      postingId === POSTING_A
        ? new Promise(() => undefined)
        : Promise.resolve(makeItem(POSTING_B, 2, { customDescription: null }))
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    api.getPosting.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    fireEvent.click(await within(drawer).findByRole("button", { name: "Add to Chat" }));
    // The drawer moves on to another job before the read ends.
    act(() => mockRouter.replace(`${PATH}?job=${POSTING_B}`));
    expect(await screen.findByRole("dialog", { name: "Engineer 2" })).toBeInTheDocument();
    jest.clearAllMocks();

    await act(async () => answer(makeItem(POSTING_A, 1, { customDescription: null })));

    expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Engineer 1" to chat context', "success");
    expect(screen.getByRole("dialog", { name: "Engineer 2" })).toBeInTheDocument();
    expect(mockCurrentSearch()).toBe(`job=${POSTING_B}`);
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("keeps the drawer open when Add to Chat could not add its job", async () => {
    // The drawer's own read never ends, so Add to Chat reads the posting itself, and fails.
    api.getPosting
      .mockReturnValueOnce(new Promise(() => undefined))
      .mockRejectedValueOnce(apiError(500, "Internal server error"));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(await within(drawer).findByRole("button", { name: "Add to Chat" }));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not add this job to the chat. Please try again.", "error")
    );
    expect(screen.getByRole("dialog", { name: "Engineer 1" })).toBeInTheDocument();
    expect(mockCurrentSearch()).toBe(`job=${POSTING_A}`);
  });

  it("opens the drawer from a card, marks the job seen once, shows the full description and closes with back", async () => {
    api.getPosting.mockResolvedValue(makeItem(POSTING_A, 1, { job: { description: "Full description.\nSecond paragraph." } }));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(`${PATH}?job=${POSTING_A}`, { scroll: false });

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByText(/Second paragraph/)).toBeInTheDocument();
    await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(POSTING_A));
    const original = within(drawer).getByRole("link", { name: /View original posting/ });
    expect(original).toHaveAttribute("href", "https://example.com/jobs/1");
    expect(original).toHaveAttribute("rel", "noopener noreferrer");
    expect(original).toHaveAttribute("target", "_blank");
    expect(openSpy).not.toHaveBeenCalled();

    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockCurrentSearch()).toBe("");
    expect(api.markSeen).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the job is no longer in the list (404)", POSTING_B, apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Not found" })],
    [
      // UUID shaped, so the URL keeps it, but no UUID version: ParseUUIDPipe answers 400.
      "the job param is not a valid posting id (400)",
      "00000000-0000-0000-0000-000000000001",
      apiError(400, { statusCode: 400, message: "Validation failed (uuid is expected)" }),
    ],
  ])("closes the drawer with a message when %s", async (_label, job, error) => {
    api.getPosting.mockRejectedValue(error);
    renderView(`job=${job}&page=1`);

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("This job is no longer in your list.", "info"));
    await waitFor(() => expect(mockCurrentSearch()).toBe(""));
    expect(api.getPosting).toHaveBeenCalledTimes(1);
  });

  it("says when the drawer could only show the card's details, and tries again", async () => {
    let failDetail: (error: unknown) => void = () => undefined;
    api.getPosting
      .mockReturnValueOnce(new Promise<FeedItem>((_resolve, reject) => (failDetail = reject)))
      .mockResolvedValue(makeItem(POSTING_A, 1, { job: { description: "Full description.\nSecond paragraph." } }));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(within(drawer).getByText("Snippet")).toBeInTheDocument();
    expect(within(drawer).queryByText("Could not load all the details of this job.")).not.toBeInTheDocument();

    await act(async () => failDetail(apiError(500, "boom")));
    expect(await within(drawer).findByText("Could not load all the details of this job.")).toBeInTheDocument();
    expect(within(drawer).getByText("Snippet")).toBeInTheDocument();
    expect(within(drawer).queryByText("boom")).not.toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole("button", { name: "Try again" }));
    expect(await within(drawer).findByText(/Second paragraph/)).toBeInTheDocument();
    expect(within(drawer).queryByText("Could not load all the details of this job.")).not.toBeInTheDocument();
  });

  it("keeps the earlier list when the list cannot be updated, says so and tries again", async () => {
    renderView();
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();

    api.getFeed.mockRejectedValue(apiError(500, "Invalid prisma.jobPosting.findMany() invocation"));
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    expect(await screen.findByText("Could not update the list. Showing earlier results.")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.queryByText(/prisma/)).not.toBeInTheDocument();

    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_B, 2, { state: { savedAt: FOUND_AT } })]));
    fireEvent.click(screen.getByRole("button", { name: "Try again to load the list" }));

    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    expect(screen.getByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    expect(screen.queryByText("Could not update the list. Showing earlier results.")).not.toBeInTheDocument();
  });

  it("keeps a closed list warning closed while that list keeps failing, and says it again for another list", async () => {
    // One quick automatic retry, as SWR makes after a failure (each one a new error).
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, errorRetryCount: 1, errorRetryInterval: 400 }}>
        <JobsForYouView />
      </SWRConfig>
    );
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();

    const reads = api.getFeed.mock.calls.length;
    api.getFeed.mockImplementation(() => Promise.reject(apiError(500, "boom")));
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));
    const warning = (await screen.findByText("Could not update the list. Showing earlier results.")).closest(
      '[role="alert"]'
    ) as HTMLElement;
    fireEvent.click(within(warning).getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/Showing earlier results/)).not.toBeInTheDocument();

    // The retry fails too: still closed.
    await waitFor(() => expect(api.getFeed.mock.calls.length).toBeGreaterThanOrEqual(reads + 2), { timeout: 3000 });
    await act(async () => undefined);
    expect(screen.queryByText(/Showing earlier results/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /^Applied/ }));
    expect(await screen.findByText("Could not update the list. Showing earlier results.")).toBeInTheDocument();
  });

  it("explains a refused list request over the earlier list, without a Try again that cannot help", async () => {
    renderView();
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();

    api.getFeed.mockRejectedValue(
      apiError(400, { statusCode: 400, code: "UNKNOWN_CURRENCY", message: "Unknown currency XAU" })
    );
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    expect(
      await screen.findByText(
        "Salaries in that currency cannot be compared yet. Choose another currency for the salary filter. " +
          "Showing earlier results."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Try again/ })).not.toBeInTheDocument();
  });

  it.each<[string, unknown, string]>([
    [
      "the server could not be reached",
      Object.assign(new Error("Network Error: No response received"), { statusCode: 503 }),
      "Could not reach Curri. Check your connection and try again. Showing earlier results.",
    ],
    [
      "too many requests were made",
      apiError(429, "ThrottlerException: Too Many Requests"),
      "Too many requests. Please wait a moment and try again. Showing earlier results.",
    ],
  ])("says why the list was not updated when %s, and that earlier results show", async (_label, error, message) => {
    renderView();
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();

    api.getFeed.mockRejectedValue(error);
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again to load the list" })).toBeInTheDocument();
  });

  it("names the list's Try again apart from the searches' Try again", async () => {
    api.getSearchDraft.mockRejectedValue(apiError(500, "boom"));
    renderView();
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(await screen.findByText("Could not load your searches.")).toBeInTheDocument();

    api.getFeed.mockRejectedValue(apiError(500, "boom"));
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    expect(await screen.findByRole("button", { name: "Try again to load the list" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("states nothing about a view whose list could not load, while an empty earlier list stays", async () => {
    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView();
    expect(await screen.findByText("No jobs found")).toBeInTheDocument();

    api.getFeed.mockRejectedValue(apiError(500, "boom"));
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    // No earlier results to point at: the reason alone.
    expect(await screen.findByText("Could not load this list.")).toBeInTheDocument();
    expect(screen.queryByText(/Showing earlier results/)).not.toBeInTheDocument();
    expect(screen.queryByText("No saved jobs yet")).not.toBeInTheDocument();
    expect(screen.queryByText("No jobs found")).not.toBeInTheDocument();
  });

  it("explains a list that cannot load without showing the server's text", async () => {
    api.getFeed.mockRejectedValue(apiError(500, "Invalid prisma.jobPosting.findMany() invocation"));
    renderView();

    expect(await screen.findByText("Could not load your jobs. Please try again.")).toBeInTheDocument();
    expect(screen.queryByText("Could not update the list. Showing earlier results.")).not.toBeInTheDocument();
    expect(screen.queryByText(/prisma/)).not.toBeInTheDocument();
  });

  it("points to the Hidden tab when every job found is hidden", async () => {
    api.getFeed.mockResolvedValue(makeFeed([], { counts: { new: 0, saved: 0, applied: 0, hidden: 3 } }));
    const view = renderView();

    expect(await screen.findByText("No jobs to show")).toBeInTheDocument();
    expect(screen.getByText("Jobs you hid are in the Hidden tab. Try different or broader searches.")).toBeInTheDocument();
    expect(screen.queryByText("No jobs found")).not.toBeInTheDocument();
    view.unmount();

    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView();
    expect(await screen.findByText("No jobs found")).toBeInTheDocument();
    expect(screen.getByText("Try different or broader searches.")).toBeInTheDocument();
  });

  it.each<[string, () => void, string, string]>([
    [
      "built nothing",
      () =>
        api.buildQueries.mockResolvedValue({
          built: { queries: [], aiQueries: [] },
          charge: NO_CHARGE,
          draft: makeDraft({ queries: [] }),
        }),
      "We could not build searches from your profile yet. Add job titles or skills to your profile, or add searches yourself.",
      "info",
    ],
    [
      "was a paid build",
      () =>
        api.buildQueries.mockResolvedValue({
          built: { queries: ["Frontend engineer", "React developer", "UI engineer"], aiQueries: [] },
          charge: { free: false, costCents: 4.2, promptTokens: 3300, completionTokens: 600 },
          draft: makeDraft({ queries: ["Frontend engineer", "React developer", "UI engineer"] }),
        }),
      "Added 3 searches (charged $0.042)",
      "success",
    ],
    [
      "was a paid build that found nothing",
      () =>
        api.buildQueries.mockResolvedValue({
          built: { queries: [], aiQueries: [] },
          charge: { free: false, costCents: 4.2, promptTokens: 3300, completionTokens: 20 },
          draft: makeDraft({ queries: [] }),
        }),
      "No searches could be built from your profile this time (charged $0.042)",
      "info",
    ],
  ])("says so when Build from my profile %s", async (_label, mockBuild, message, severity) => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    mockBuild();
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith(message, severity));
    expect(api.buildQueries).toHaveBeenCalledWith("seed");
  });

  it.each<[string, unknown, string]>([
    ["failed", apiError(500, "Invalid prisma.profile.findUnique() invocation"), "Could not build searches from your profile."],
    [
      "found the AI model down (503)",
      apiError(503, { statusCode: 503, message: "AI model unavailable" }),
      "Could not build searches from your profile.",
    ],
    [
      "met a build or suggestion already running (409)",
      apiError(409, {
        statusCode: 409,
        code: "MATCH_IN_PROGRESS",
        message: "A query suggestion or build is already running for this account. Wait for it to finish.",
      }),
      "A query suggestion or build is already running for this account. Wait for it to finish.",
    ],
  ])("shows why Build from my profile %s in a toast, with Try again", async (_label, error, message) => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    api.buildQueries.mockRejectedValueOnce(error).mockResolvedValueOnce({
      built: { queries: ["Frontend engineer"], aiQueries: ["Frontend engineer"] },
      charge: NO_CHARGE,
      draft: makeDraft({ queries: ["Frontend engineer"], aiQueryKeys: ["frontend engineer"] }),
    });
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
    const alert = (await screen.findByText(message)).closest(".MuiAlert-root") as HTMLElement;
    // A toast (filled), not a line on the page.
    expect(alert).toHaveClass("MuiAlert-filled", "MuiAlert-colorError");
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(api.buildQueries).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(message)).not.toBeInTheDocument());
    expect(within(await screen.findByRole("list", { name: "Search queries" })).getByText("Frontend engineer")).toBeInTheDocument();
  });

  it("keeps a search added while a paid build runs, with the built ones, and names what was added", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    let answer: (response: Awaited<ReturnType<typeof api.buildQueries>>) => void = () => undefined;
    api.buildQueries.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
    await waitFor(() => expect(api.buildQueries).toHaveBeenCalledWith("seed"));
    const input = screen.getByRole("textbox", { name: "Search jobs" });
    fireEvent.change(input, { target: { value: "Go developer" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await act(async () =>
      answer({
        built: { queries: ["Frontend engineer", "React developer", "UI engineer"], aiQueries: [] },
        charge: { free: false, costCents: 4.2, promptTokens: 3300, completionTokens: 600 },
        draft: makeDraft({ queries: ["Frontend engineer", "React developer", "UI engineer"] }),
      })
    );

    const list = await screen.findByRole("list", { name: "Search queries" });
    await waitFor(() =>
      expect(within(list).getAllByRole("listitem").map((item) => item.textContent?.replace(/Remove .*$/, ""))).toEqual([
        "Go developer",
        "Frontend engineer",
        "React developer",
        "UI engineer",
      ])
    );
    expect(mockShowSnackbar).toHaveBeenCalledWith("Added 3 searches (charged $0.042)", "success");
  });

  it("says nothing about the cost of a free or cached build", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    api.buildQueries.mockResolvedValue({
      built: { queries: ["Frontend engineer"], aiQueries: ["Frontend engineer"] },
      charge: NO_CHARGE,
      draft: makeDraft({ queries: ["Frontend engineer"], aiQueryKeys: ["frontend engineer"] }),
    });
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
    expect(await within(await screen.findByRole("list", { name: "Search queries" })).findByText("Frontend engineer")).toBeInTheDocument();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(mockFetchBalance).not.toHaveBeenCalled();
  });

  it("shows the top-up toast when Build from my profile has no balance for its AI call (402)", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    api.buildQueries.mockRejectedValue(
      apiError(402, {
        statusCode: 402,
        message: "Insufficient funds",
        error: "InsufficientFunds",
        details: { requiredCents: 6, availableCents: 1, shortfallCents: 5 },
      })
    );
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
    expect(await screen.findByText("Insufficient balance")).toBeInTheDocument();
    expect(screen.getByText("Insufficient balance").closest('[role="alert"]')).toHaveClass("MuiAlert-filled", "MuiAlert-colorWarning");
    expect(screen.getByText("Required $0.06, available $0.01, short by $0.05.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  describe("a build's alert once the list has searches", () => {
    const noBalance = () =>
      apiError(402, {
        statusCode: 402,
        message: "Insufficient funds",
        error: "InsufficientFunds",
        details: { requiredCents: 6, availableCents: 1, shortfallCents: 5 },
      });

    beforeEach(() => {
      api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
      api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
      api.getLatestSearchRun.mockResolvedValue({ run: null });
      api.getFeed.mockResolvedValue(makeFeed([]));
    });

    const addSearch = (query: string) => {
      const input = screen.getByRole("textbox", { name: "Search jobs" });
      fireEvent.change(input, { target: { value: query } });
      fireEvent.keyDown(input, { key: "Enter" });
    };

    it.each<[string, () => unknown, string]>([
      ["failed", () => apiError(500, "Internal server error"), "Could not build searches from your profile."],
      ["had no balance (402)", noBalance, "Insufficient balance"],
    ])("drops the alert of a build that %s once the user adds a search", async (_label, error, text) => {
      api.buildQueries.mockRejectedValue(error());
      renderView();

      fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
      expect(await screen.findByText(text)).toBeInTheDocument();

      addSearch("Go developer");
      await waitFor(() => expect(screen.queryByText(text)).not.toBeInTheDocument());
      // No Try again left that would send a build into a list that is no longer empty.
      expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Add balance" })).not.toBeInTheDocument();
      expect(api.buildQueries).toHaveBeenCalledTimes(1);
    });

    it("shows no alert for a build that fails after the user added a search while it ran", async () => {
      let fail: (err: unknown) => void = () => undefined;
      api.buildQueries.mockImplementation(() => new Promise((_resolve, reject) => (fail = reject)));
      renderView();

      fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
      await waitFor(() => expect(api.buildQueries).toHaveBeenCalledTimes(1));
      addSearch("Go developer");
      await act(async () => fail(apiError(500, "Internal server error")));

      expect(within(screen.getByRole("list", { name: "Search queries" })).getByText("Go developer")).toBeInTheDocument();
      expect(screen.queryByText("Could not build searches from your profile.")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    });
  });

  it("says that active filters may hide some of the jobs a search found", async () => {
    jest.useFakeTimers();
    api.startSearchRun.mockResolvedValue(makeSearchRun({ status: "queued", finishedAt: null }));
    renderView("remote=true");

    const search = await screen.findByRole("button", { name: "Search" });
    await waitFor(() => expect(search).toBeEnabled());
    fireEvent.click(search);
    await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledTimes(1));
    await advance(RUN_POLL_INTERVAL_MS);

    const summary = await screen.findByText("Found 12 jobs, 5 new. Your filters may hide some of them.");

    // Said once: removing the filter afterwards does not rewrite (and announce again) the summary.
    fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }));
    await waitFor(() => expect(mockCurrentSearch()).toBe(""));
    expect(summary).toHaveTextContent("Found 12 jobs, 5 new. Your filters may hide some of them.");
  });

  it("labels the job list as the tab panel of the selected status view", async () => {
    renderView();

    const tab = await screen.findByRole("tab", { name: "All" });
    const panel = await screen.findByRole("tabpanel", { name: "All" });
    expect(tab).toHaveAttribute("aria-selected", "true");
    expect(tab).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveAttribute("aria-labelledby", tab.id);
    expect(await within(panel).findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
  });

  it("switches to the Hidden view and unhides a job", async () => {
    const hidden = makeItem(POSTING_B, 2, { state: { hiddenAt: "2026-10-07T00:00:00.000Z" } });
    let hiddenFeed = makeFeed([hidden], { counts: { new: 0, saved: 0, applied: 0, hidden: 1 } });
    api.getFeed.mockImplementation(async (query) =>
      query?.view === "hidden"
        ? hiddenFeed
        : makeFeed([itemA()], { counts: { new: 0, saved: 0, applied: 0, hidden: hiddenFeed.counts.hidden } })
    );
    api.unhidePosting.mockResolvedValue({ postingId: POSTING_B, state: makeState() });
    renderView();

    fireEvent.click(await screen.findByRole("tab", { name: "Hidden (1)" }));
    expect(mockCurrentSearch()).toBe("view=hidden");
    const card = await screen.findByRole("article", { name: "Engineer 2" });
    expect(within(card).getByText("Hidden")).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Not interested" })).not.toBeInTheDocument();
    expect(api.getFeed).toHaveBeenLastCalledWith({ view: "hidden", sort: "found", page: 1 });

    hiddenFeed = makeFeed([], { counts: { new: 0, saved: 0, applied: 0, hidden: 0 } });
    fireEvent.click(within(card).getByRole("button", { name: "Unhide" }));
    await waitFor(() => expect(api.unhidePosting).toHaveBeenCalledWith(POSTING_B));
    expect(await screen.findByText("No hidden jobs")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Hidden (0)" })).toHaveAttribute("aria-selected", "true");
  });

  it("hides a job with an undo", async () => {
    api.hidePosting.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hiddenAt: FOUND_AT }) });
    api.unhidePosting.mockResolvedValue({ postingId: POSTING_A, state: makeState() });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Not interested" }));
    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    expect(api.hidePosting).toHaveBeenCalledWith(POSTING_A);
    expect(await screen.findByText('Hidden "Engineer 1"')).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(api.unhidePosting).toHaveBeenCalledWith(POSTING_A));
  });

  it("shows May be closed and Score may be outdated, and Re-score opens the score dialog for that job", async () => {
    const stale = makeItem(POSTING_A, 1, {
      isStale: true,
      scoreOutdated: true,
      outdatedReason: "description",
      match: makeMatch(72),
    });
    api.getFeed.mockResolvedValue(makeFeed([stale, itemB()]));
    api.estimateMatchRun.mockResolvedValue(paidEstimate(1));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).getByText("May be closed")).toBeInTheDocument();
    expect(within(card).getByText("Score may be outdated")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Score jobs" })).toBeEnabled();

    fireEvent.click(within(card).getByRole("button", { name: "Re-score" }));
    expect(await screen.findByRole("dialog", { name: "Score 1 job" })).toBeInTheDocument();
    expect(api.estimateMatchRun).toHaveBeenCalledWith(ids(POSTING_A));
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it("never opens a score dialog by itself when a search ends, an older run's free match outcome included", async () => {
    jest.useFakeTimers();
    const requested = { status: "requested" as const, matchRunId: null, postingIds: [], reason: null };
    api.getLatestSearchRun.mockImplementation(
      script(
        { run: makeSearchRun({ status: "running", finishedAt: null, freeMatch: requested }) },
        {
          run: makeSearchRun({
            freeMatch: {
              status: "unavailable",
              matchRunId: null,
              postingIds: [POSTING_A, POSTING_B],
              reason: "FREE_MATCH_UNAVAILABLE",
            },
          }),
        }
      )
    );
    renderView();
    await advance(RUN_POLL_INTERVAL_MS);

    expect(await screen.findByText("Found 12 jobs, 5 new.")).toBeInTheDocument();
    expect(screen.queryByText(/free match/)).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.estimateMatchRun).not.toHaveBeenCalled();
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it("Apply asks Did you apply? on the card; Yes, I applied without a CV records the application, which marks the job, and it leaves All with an Undo", async () => {
    const { undone } = serveAppliedLeavingAll();
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    const feedCalls = api.getFeed.mock.calls.length;
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    expect(openSpy).toHaveBeenCalledWith("https://example.com/jobs/1", "_blank", "noopener,noreferrer");

    const panel = within(card).getByRole("group", { name: "Did you apply?" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(await within(panel).findByRole("button", { name: "Yes, I applied" }));

    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    const toast = (await screen.findByText('Marked "Engineer 1" as applied')).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    expect(screen.getByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    // The new application marked the job applied on the server: no second request.
    expect(api.markApplied).not.toHaveBeenCalled();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(mockCreateApplication).toHaveBeenCalledWith({
      posting_id: POSTING_A,
      application_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      status: "APPLIED",
    });
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    await waitFor(() => expect(api.getFeed.mock.calls.length).toBeGreaterThan(feedCalls));

    // Undo marks it not applied: it comes back to All, and its Apply asks again.
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(api.unmarkApplied).toHaveBeenCalledWith(POSTING_A));
    expect(undone()).toBe(true);
    const back = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(back).getByRole("button", { name: "Apply" }));
    expect(await within(back).findByRole("button", { name: "Yes, I applied" })).toBeInTheDocument();
  });

  it("Mark as applied asks Did you apply? without opening the posting, and Mark as not applied in Applied brings the job back", async () => {
    serveAppliedLeavingAll();
    const view = renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Mark as applied" }));
    expect(openSpy).not.toHaveBeenCalled();
    const panel = within(card).getByRole("group", { name: "Did you apply?" });
    expect(panel).toHaveFocus();
    fireEvent.click(await within(panel).findByRole("button", { name: "Yes, I applied" }));
    expect(await screen.findByText('Marked "Engineer 1" as applied')).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledWith(expect.objectContaining({ posting_id: POSTING_A }));
    view.unmount();

    renderView("view=applied");
    const applied = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(applied).getByText("Applied")).toBeInTheDocument();
    fireEvent.click(within(applied).getByRole("button", { name: "Mark as not applied" }));
    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    expect(api.unmarkApplied).toHaveBeenCalledWith(POSTING_A);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("says why Mark as not applied failed, and keeps the job in Applied", async () => {
    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_A, 1, { state: { appliedAt: FOUND_AT } })]));
    api.unmarkApplied.mockRejectedValue(apiError(500, { statusCode: 500, message: "boom" }));
    renderView("view=applied");

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Mark as not applied" }));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not mark the job as not applied.", "error")
    );
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
  });
});

describe("JobsForYouView: Apply and seen cards", () => {
  const panelOf = (container: HTMLElement) => within(container).queryByRole("group", { name: "Did you apply?" });

  /**
   * A CV linked to Engineer 1's URL (preselected), the application the
   * posting had already (so the panel marks the job itself), and a mark
   * that fails once.
   */
  const failMarkAfterRecording = () => {
    mockFetcherCvs.mockResolvedValue([
      { id: "cv-1", auth0_user_id: "user-1", cv_name: "Main CV", job_post_url: "https://example.com/jobs/1", created_at: new Date("2026-01-01"), updated_at: new Date("2026-01-01") },
    ] as never);
    mockCreateApplication.mockResolvedValue(recordedApplication("cv-1", false));
    api.markApplied
      .mockRejectedValueOnce(apiError(500, { statusCode: 500, message: "boom" }))
      .mockResolvedValue({ postingId: POSTING_A, state: makeState({ appliedAt: FOUND_AT }) });
  };

  /** Applies from the panel with the preselected CV and waits for the failed mark. */
  const recordThenFailMark = async (panel: HTMLElement) => {
    await waitFor(() => expect(within(panel).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(panel).getByRole("button", { name: "Yes, I applied" }));
    expect(await within(panel).findByRole("alert")).toHaveTextContent("Could not mark this job as applied. Please try again.");
    // Shown in the open panel only, not in a snackbar too.
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
  };

  it("closes a card's panel when the card leaves the screen; back there, nothing takes focus and a retry records no second application", async () => {
    failMarkAfterRecording();
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    await recordThenFailMark(panelOf(card) as HTMLElement);

    const searchesTab = screen.getByRole("tab", { name: /^Saved searches/ });
    searchesTab.focus();
    fireEvent.click(searchesTab);
    await waitFor(() => expect(searchesTab).toHaveAttribute("aria-selected", "true"));
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();
    const jobsTab = screen.getByRole("tab", { name: "Jobs" });
    jobsTab.focus();
    fireEvent.click(jobsTab);
    const back = await screen.findByRole("article", { name: "Engineer 1" });
    await act(async () => undefined);
    expect(panelOf(back)).not.toBeInTheDocument();
    expect(jobsTab).toHaveFocus();

    fireEvent.click(within(back).getByRole("button", { name: "Apply" }));
    const again = panelOf(back) as HTMLElement;
    expect(again).toHaveFocus();
    expect(within(again).getByText("The application is tracked in Applications. Retry to mark this job as applied.")).toBeInTheDocument();
    fireEvent.click(within(again).getByRole("button", { name: "Yes, I applied" }));
    // Marked applied, it leaves All: the toast says it.
    expect(await screen.findByText('Marked "Engineer 1" as applied')).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(api.markApplied).toHaveBeenCalledTimes(2);
  });

  it("says Marked as applied in a toast with Undo, not a snackbar, when the applied card leaves All", async () => {
    serveAppliedLeavingAll();
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    fireEvent.click(await within(panel).findByRole("button", { name: "Yes, I applied" }));

    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    const toast = (await screen.findByText('Marked "Engineer 1" as applied')).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    expect(within(toast).getByRole("button", { name: "Undo" })).toBeInTheDocument();
    expect(screen.getAllByText('Marked "Engineer 1" as applied')).toHaveLength(1);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(api.markApplied).not.toHaveBeenCalled();
  });

  it("records no second application when a job seen in Applied and marked not applied is answered again", async () => {
    serveAppliedLeavingAll();
    mockFetcherCvs.mockResolvedValue([
      { id: "cv-1", auth0_user_id: "user-1", cv_name: "Main CV", job_post_url: "https://example.com/jobs/1", created_at: new Date("2026-01-01"), updated_at: new Date("2026-01-01") },
    ] as never);
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    await waitFor(() => expect(within(panel).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(panel).getByRole("button", { name: "Yes, I applied" }));
    expect(await screen.findByText('Marked "Engineer 1" as applied')).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);

    // The Applied tab lists it as applied, then it is marked not applied there.
    fireEvent.click(screen.getByRole("tab", { name: /^Applied/ }));
    const applied = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(applied).getByRole("button", { name: "Mark as not applied" }));
    await waitFor(() => expect(api.unmarkApplied).toHaveBeenCalledWith(POSTING_A));

    fireEvent.click(screen.getByRole("tab", { name: /^All/ }));
    const back = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(back).getByRole("button", { name: "Mark as applied" }));
    const again = panelOf(back) as HTMLElement;
    expect(within(again).getByText("The application is tracked in Applications. Retry to mark this job as applied.")).toBeInTheDocument();
    fireEvent.click(within(again).getByRole("button", { name: "Yes, I applied" }));
    // Only the second answer marks the job: the first one's new application did.
    await waitFor(() => expect(api.markApplied).toHaveBeenCalledTimes(1));
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
  });

  it("moves focus to the Mark as applied of the job that takes the applied card's place in its stack", async () => {
    const stack = (count: number) =>
      Array.from({ length: count }, (_, at) =>
        makeItem(`9a0b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2${at}`, at + 1, { job: { company: "Acme" } })
      );
    const jobs = stack(2);
    const applied = new Set<string>();
    api.getFeed.mockImplementation(async () => {
      const left = jobs.filter((item) => !applied.has(item.postingId));
      return makeFeed(left, {
        stacks: [{ key: "acme", company: "Acme", total: left.length, postingIds: left.map((item) => item.postingId) }],
        stackTotal: 1,
      });
    });
    mockCreateApplication.mockImplementation(async (request) => {
      applied.add(request.posting_id as string);
      return recordedApplication();
    });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Mark as applied" }));
    fireEvent.click(await within(panelOf(card) as HTMLElement).findByRole("button", { name: "Yes, I applied" }));

    const next = await screen.findByRole("article", { name: "Engineer 2" });
    await waitFor(() => expect(within(next).getByRole("button", { name: "Mark as applied" })).toHaveFocus());
    expect(await screen.findByText('Marked "Engineer 1" as applied')).toBeInTheDocument();
  });

  it("shows a job as applied on its card at once, before the list answers again (Saved, where it stays)", async () => {
    let listPending = false;
    const saved = { state: { savedAt: FOUND_AT } };
    api.getFeed.mockImplementation(() =>
      listPending
        ? new Promise<FeedResponse>(() => undefined)
        : Promise.resolve(makeFeed([makeItem(POSTING_A, 1, saved), makeItem(POSTING_B, 2, saved)]))
    );
    renderView("view=saved");

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).queryByText("Applied")).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    const yes = await within(panel).findByRole("button", { name: "Yes, I applied" });
    listPending = true;
    fireEvent.click(yes);

    expect(await within(card).findByText("Marked as applied")).toBeInTheDocument();
    expect(within(card).getByText("Applied")).toBeInTheDocument();
  });

  /** Starts "Yes, I applied" on Engineer 1's card with a new application that waits, then opens the job's drawer (URL). */
  const startOnCardThenOpenDrawer = async () => {
    failMarkAfterRecording();
    api.markApplied.mockReset();
    api.markApplied.mockResolvedValue({ postingId: POSTING_A, state: makeState({ appliedAt: FOUND_AT }) });
    let finishRecording: () => void = () => undefined;
    mockCreateApplication.mockReturnValue(
      new Promise((resolve) => (finishRecording = () => resolve(recordedApplication("cv-1"))))
    );
    api.getPosting.mockResolvedValue(itemA());
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    await waitFor(() => expect(within(panel).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(panel).getByRole("button", { name: "Yes, I applied" }));
    await waitFor(() => expect(mockCreateApplication).toHaveBeenCalledTimes(1));

    act(() => mockRouter.push(`${PATH}?job=${POSTING_A}`));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    return { drawer, inline: panelOf(drawer) as HTMLElement, finishRecording };
  };

  it("keeps the drawer's panel busy while the card's answer runs, then shows its result, recording once", async () => {
    const { drawer, inline, finishRecording } = await startOnCardThenOpenDrawer();
    expect(within(inline).getByRole("button", { name: "Yes, I applied" })).toBeDisabled();
    expect(within(inline).getByRole("combobox", { name: "Sent with" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(within(inline).getByRole("button", { name: "Yes, I applied" }));

    await act(async () => finishRecording());
    expect(await within(drawer).findByText("Marked as applied")).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(api.markApplied).not.toHaveBeenCalled();
  });

  it("adds no Marked as applied snackbar when the job's panel at the other placement confirms it", async () => {
    const { drawer, finishRecording } = await startOnCardThenOpenDrawer();
    await act(async () => finishRecording());
    expect(await within(drawer).findByText("Marked as applied")).toBeInTheDocument();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("writes only appliedAt from the answer, keeping a save made while the panel was open (Hidden, where it stays)", async () => {
    let listPending = false;
    const hidden = { state: { hiddenAt: FOUND_AT } };
    api.getFeed.mockImplementation(() =>
      listPending
        ? new Promise<FeedResponse>(() => undefined)
        : Promise.resolve(makeFeed([makeItem(POSTING_A, 1, hidden), makeItem(POSTING_B, 2, hidden)]))
    );
    api.savePosting.mockReturnValue(new Promise(() => undefined));
    // The posting had its application, so the panel marks the job; the answer carries the state from before the save.
    mockCreateApplication.mockResolvedValue(recordedApplication(null, false));
    api.markApplied.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hiddenAt: FOUND_AT, appliedAt: FOUND_AT }) });
    renderView("view=hidden");

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    listPending = true;
    fireEvent.click(within(card).getByRole("button", { name: "Save job" }));
    expect(await within(card).findByText("Saved")).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    fireEvent.click(await within(panelOf(card) as HTMLElement).findByRole("button", { name: "Yes, I applied" }));

    expect(await within(card).findByText("Applied")).toBeInTheDocument();
    expect(within(card).getByText("Saved")).toBeInTheDocument();
  });

  it("never asks again, nor records twice, for a job answered while the list and the drawer still say otherwise", async () => {
    // Every list and detail answer stays the one from before the job was marked applied (in Saved, where it stays).
    failMarkAfterRecording();
    api.markApplied.mockReset();
    api.markApplied.mockResolvedValue({ postingId: POSTING_A, state: makeState({ savedAt: FOUND_AT, appliedAt: FOUND_AT }) });
    const saved = makeItem(POSTING_A, 1, { state: { savedAt: FOUND_AT } });
    api.getFeed.mockResolvedValue(makeFeed([saved, makeItem(POSTING_B, 2, { state: { savedAt: FOUND_AT } })]));
    api.getPosting.mockResolvedValue(saved);
    renderView("view=saved");

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    await waitFor(() => expect(within(panel).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(panel).getByRole("button", { name: "Yes, I applied" }));
    expect(await within(card).findByText("Marked as applied")).toBeInTheDocument();
    await waitFor(() => expect(panelOf(card)).not.toBeInTheDocument(), { timeout: 4000 });
    // The list answered again with the old state.
    await waitFor(() => expect(within(card).queryByText("Applied")).not.toBeInTheDocument());

    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const again = panelOf(card) as HTMLElement;
    expect(within(again).getByText("Marked as applied")).toBeInTheDocument();
    expect(within(again).queryByRole("button", { name: "Yes, I applied" })).not.toBeInTheDocument();
    await waitFor(() => expect(panelOf(card)).not.toBeInTheDocument(), { timeout: 4000 });

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    const inline = panelOf(drawer) as HTMLElement;
    expect(within(inline).getByText("Marked as applied")).toBeInTheDocument();
    expect(within(inline).queryByRole("combobox", { name: "Sent with" })).not.toBeInTheDocument();

    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(api.markApplied).toHaveBeenCalledTimes(1);
  });

  it("adds no snackbar when the drawer closes over its own Marked as applied", async () => {
    api.getPosting.mockResolvedValue(itemA());
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    fireEvent.click(await within(panelOf(drawer) as HTMLElement).findByRole("button", { name: "Yes, I applied" }));
    expect(await within(drawer).findByText("Marked as applied")).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("says why Yes, I applied failed when the drawer closed while it ran", async () => {
    // The posting had its application, so the panel marks the job.
    mockCreateApplication.mockResolvedValue(recordedApplication(null, false));
    let failMark: (error: unknown) => void = () => undefined;
    api.markApplied.mockReturnValue(new Promise((_resolve, reject) => (failMark = reject)));
    api.getPosting.mockResolvedValue(itemA());
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    const inline = panelOf(drawer) as HTMLElement;
    fireEvent.click(await within(inline).findByRole("button", { name: "Yes, I applied" }));
    await waitFor(() => expect(api.markApplied).toHaveBeenCalledTimes(1));

    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await act(async () => failMark(apiError(500, { statusCode: 500, message: "boom" })));

    expect(mockShowSnackbar).toHaveBeenCalledWith("Could not mark this job as applied. Please try again.", "error");
    expect(mockShowSnackbar).not.toHaveBeenCalledWith("boom", expect.anything());
  });

  it("keeps a recorded application through Not yet, and the drawer's panel for the same job knows it", async () => {
    failMarkAfterRecording();
    api.getPosting.mockResolvedValue(itemA());
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    await recordThenFailMark(panel);
    await waitFor(() => expect(within(panel).getByRole("button", { name: "Not yet" })).toBeEnabled());
    fireEvent.click(within(panel).getByRole("button", { name: "Not yet" }));
    expect(panelOf(card)).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    const inline = panelOf(drawer) as HTMLElement;
    expect(within(inline).getByText("The application is tracked in Applications. Retry to mark this job as applied.")).toBeInTheDocument();
    expect(within(inline).getByRole("combobox", { name: "Sent with" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(within(inline).getByRole("button", { name: "Yes, I applied" }));

    expect(await within(drawer).findByText("Marked as applied")).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(api.markApplied).toHaveBeenCalledTimes(2);
  });

  it("shows Did you apply? over each card that applied, several at once, never as a dialog", async () => {
    renderView();

    const cardA = await screen.findByRole("article", { name: "Engineer 1" });
    const cardB = screen.getByRole("article", { name: "Engineer 2" });
    fireEvent.click(within(cardA).getByRole("button", { name: "Apply" }));
    fireEvent.click(within(cardB).getByRole("button", { name: "Apply" }));

    expect(openSpy).toHaveBeenCalledTimes(2);
    expect(panelOf(cardA)).toBeInTheDocument();
    expect(panelOf(cardB)).toBeInTheDocument();
    expect(within(panelOf(cardB) as HTMLElement).getByText("Engineer 2")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // The card under the panel is out of reach until the panel closes.
    expect(within(cardA).getByRole("button", { name: "Engineer 1" }).closest("[inert]")).not.toBeNull();
    expect(api.markApplied).not.toHaveBeenCalled();
  });

  it("closes the panel with Escape or Not yet and gives focus back to Apply", async () => {
    renderView();

    const cardA = await screen.findByRole("article", { name: "Engineer 1" });
    const applyA = within(cardA).getByRole("button", { name: "Apply" });
    fireEvent.click(applyA);
    const panelA = panelOf(cardA) as HTMLElement;
    expect(panelA).toHaveFocus();
    fireEvent.keyDown(panelA, { key: "Escape" });
    expect(panelOf(cardA)).not.toBeInTheDocument();
    expect(applyA).toHaveFocus();

    const cardB = screen.getByRole("article", { name: "Engineer 2" });
    const applyB = within(cardB).getByRole("button", { name: "Apply" });
    fireEvent.click(applyB);
    fireEvent.click(within(panelOf(cardB) as HTMLElement).getByRole("button", { name: "Not yet" }));
    expect(panelOf(cardB)).not.toBeInTheDocument();
    expect(applyB).toHaveFocus();
    expect(api.markApplied).not.toHaveBeenCalled();
  });

  it("only opens the posting of a job already applied to", async () => {
    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_A, 1, { state: { appliedAt: FOUND_AT } }), itemB()]));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).getByText("Applied")).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));

    expect(openSpy).toHaveBeenCalledWith("https://example.com/jobs/1", "_blank", "noopener,noreferrer");
    expect(panelOf(card)).not.toBeInTheDocument();
  });

  it("lays the drawer out as a job page: header, actions, chips, How you match, facts, description, credit", async () => {
    const scored = makeItem(POSTING_A, 1, {
      job: { company: "Acme Robotics", location: "Berlin, DE", isRemote: true, minYearsExperience: 3, description: "Intro.\n\nTasks:\n- Build" },
      state: { savedAt: FOUND_AT },
      match: {
        ...makeMatch(82),
        experience: {
          verdict: "meets",
          note: "Four years against the three asked.",
          candidateYears: 4,
          candidateLevel: "mid",
          requiredYears: 3,
          requiredLevel: "mid",
        },
        role: { verdict: "match", note: "Frontend is the main work.", category: "frontend" },
      },
      scoreOutdated: true,
      outdatedReason: "description",
      isStale: true,
    });
    api.getPosting.mockResolvedValue(scored);
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(within(drawer).getByRole("heading", { level: 2, name: "Engineer 1" })).toBeInTheDocument();
    expect(within(drawer).getByText("A")).toHaveAttribute("aria-hidden", "true");
    expect(within(drawer).getByText("Acme Robotics")).toBeInTheDocument();
    expect(factDetail(drawer, "Location").textContent).toBe("Berlin, DE (Remote)");
    expect(within(drawer).getByText("82% Strong match")).toBeInTheDocument();
    for (const chip of ["Remote", "3+ yrs", "May be closed", "Saved"]) expect(within(drawer).getByText(chip)).toBeInTheDocument();
    expect(within(drawer).queryByText("New")).not.toBeInTheDocument();

    const buttons = within(drawer).getAllByRole("button").map((button) => button.textContent);
    expect(buttons.indexOf("Apply")).toBeLessThan(buttons.indexOf("Tailor CV"));
    expect(within(drawer).getByRole("button", { name: "Re-score this job" })).toBeInTheDocument();

    const match = within(drawer).getByRole("region", { name: "How you match" });
    expect(within(match).getByText("82%")).toBeInTheDocument();
    expect(within(match).getByText("Strong match")).toBeInTheDocument();
    expect(within(match).getByText("Score may be outdated")).toBeInTheDocument();
    expect(within(match).getByText("Strong on React, but the role asks for Go.")).toBeInTheDocument();
    // The judge's checklist: each requirement met or missing with its evidence, then the experience and the role.
    const mustHave = within(match).getByRole("list", { name: "Must-have" });
    expect(within(mustHave).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Met: ReactListed in the Skills section",
      "Missing: GoNot found in your profile",
    ]);
    expect(within(match).getByText("Meets the experience asked. Four years against the three asked.")).toBeInTheDocument();
    expect(within(match).getByText("You: 4 years, mid. Asks: 3+ years, mid.")).toBeInTheDocument();
    expect(within(match).getByText("Frontend: your main kind of work. Frontend is the main work.")).toBeInTheDocument();
    expect(within(match).queryByRole("table")).not.toBeInTheDocument();
    expect(within(match).queryByRole("button", { name: /score breakdown/ })).not.toBeInTheDocument();

    expect(factDetail(drawer, "Experience").textContent).toBe("3+ years experience");
    const description = within(drawer).getByRole("region", { name: "Job description" });
    expect(within(description).getByRole("heading", { level: 4, name: "Tasks" })).toBeInTheDocument();
    expect(within(within(description).getByRole("list")).getByText("Build")).toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: /View original posting/ })).toBeInTheDocument();
  });

  it("shows the title, the company and Close in the header, the actions in a row and the match badge in the chips row", async () => {
    api.getPosting.mockResolvedValue(
      makeItem(POSTING_A, 1, { job: { company: "Acme Robotics", isRemote: true }, match: makeMatch(82), state: { savedAt: FOUND_AT } })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const title = within(drawer).getByRole("heading", { level: 2, name: "Engineer 1" });
    const header = title.parentElement?.parentElement as HTMLElement;
    expect(within(header).getByText("Acme Robotics")).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Close job details" })).toBeInTheDocument();

    // The actions are a fixed row between the header and the scrolling body.
    const body = within(drawer).getByRole("region", { name: "Engineer 1" });
    const apply = within(drawer).getByRole("button", { name: "Apply" });
    expect(body).not.toContainElement(apply);
    expect(header.compareDocumentPosition(apply) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // The chips row is the body's first row: the match badge, then the fact and state chips.
    const chipsRow = within(drawer).getByText("82% Strong match").closest(".MuiChip-root")?.parentElement as HTMLElement;
    expect(body.firstElementChild).toBe(chipsRow);
    expect(within(chipsRow).getByText("Remote")).toBeInTheDocument();
    expect(within(chipsRow).getByText("Saved")).toBeInTheDocument();
  });

  it("shows the panel inline in the drawer, where Escape closes the panel and not the drawer", async () => {
    api.getPosting.mockResolvedValue(itemA());
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const apply = within(drawer).getByRole("button", { name: "Apply" });
    expect(apply).toHaveClass("MuiButton-contained");
    fireEvent.click(apply);

    const panel = panelOf(drawer) as HTMLElement;
    expect(panel).toHaveFocus();
    // Above the match section, under the action bar.
    const match = within(drawer).getByRole("region", { name: "How you match" });
    expect(panel.compareDocumentPosition(match) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const card = screen.getByRole("article", { name: "Engineer 1", hidden: true });
    expect(within(card).queryByRole("group", { name: "Did you apply?", hidden: true })).not.toBeInTheDocument();

    fireEvent.keyDown(panel, { key: "Escape" });
    expect(panelOf(drawer)).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Engineer 1" })).toBeInTheDocument();
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(apply).toHaveFocus();
  });

  it("dims a card as seen as soon as its drawer opens, and keeps it so when focus returns to its title", async () => {
    const SEEN_AT = "2026-10-08T10:00:00.000Z";
    // The server says seen once the request is through.
    let serverSeen = false;
    api.getFeed.mockImplementation(async () =>
      makeFeed([makeItem(POSTING_A, 1, { state: { seenAt: serverSeen ? SEEN_AT : null } }), itemB()])
    );
    let finishSeen: () => void = () => undefined;
    api.markSeen.mockReturnValue(
      new Promise((resolve) => {
        finishSeen = () => {
          serverSeen = true;
          resolve({ postingId: POSTING_A, state: makeState({ seenAt: SEEN_AT }) });
        };
      })
    );
    api.getPosting.mockResolvedValue(itemA());
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(card).not.toHaveAttribute("data-seen");
    const title = within(card).getByRole("button", { name: "Engineer 1" });
    title.focus();
    fireEvent.click(title);
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });

    // Optimistic: seen before the request answers.
    await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(POSTING_A));
    expect(screen.getByRole("article", { name: "Engineer 1", hidden: true })).toHaveAttribute("data-seen", "true");
    await act(async () => finishSeen());

    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const seenCard = screen.getByRole("article", { name: "Engineer 1" });
    expect(seenCard).toHaveAttribute("data-seen", "true");
    expect(seenCard).toHaveTextContent("Viewed");
    await waitFor(() => expect(within(seenCard).getByRole("button", { name: "Engineer 1" })).toHaveFocus());
  });
});

describe("JobsForYouView: full descriptions", () => {
  const FULL_TEXT = "We are looking for a frontend engineer to build our product. ".repeat(5).trim();
  const EXCERPT = "We are looking for a frontend engineer...";

  const shortItem = (state: Partial<JobState> = {}) =>
    makeItem(POSTING_A, 1, {
      job: { description: EXCERPT, descriptionComplete: false },
      state,
      scorable: state.hasCustomDescription === true,
    });
  const withCustom = (item: FeedItem, customDescription: string | null): FeedItem => ({ ...item, customDescription });

  it("adds the full description of a short job from the drawer and shows it with Edit and Remove", async () => {
    api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
    api.getPosting
      .mockResolvedValueOnce(withCustom(shortItem(), null))
      .mockResolvedValue(withCustom(shortItem({ hasCustomDescription: true }), FULL_TEXT));
    api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByText("Short description: open the posting for full details")).toBeInTheDocument();
    expect(within(drawer).queryByRole("button", { name: "Replace description" })).not.toBeInTheDocument();
    const feedCalls = api.getFeed.mock.calls.length;
    fireEvent.click(within(drawer).getByRole("button", { name: "Add the full description" }));

    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    expect(
      within(dialog).getByText(
        "Copy it from the original posting. It is saved for you only and used for scoring and CV tailoring."
      )
    ).toBeInTheDocument();
    expect(within(dialog).getByText("0 / 12,000")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
    const field = within(dialog).getByRole("textbox", { name: "Full description" });
    fireEvent.change(field, { target: { value: "Too short" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText("Paste at least 200 characters (9 so far).")).toBeInTheDocument();
    expect(api.putPostingDescription).not.toHaveBeenCalled();

    fireEvent.change(field, { target: { value: `\n${FULL_TEXT}\n` } });
    expect(within(dialog).getByText(`${FULL_TEXT.length} / 12,000`)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    // The drawer is reachable again once the dialog has closed.
    expect(await within(drawer).findByRole("button", { name: "Edit the full description you added" }, AFTER_DIALOG)).toBeInTheDocument();
    expect(api.putPostingDescription).toHaveBeenCalledWith(POSTING_A, FULL_TEXT);
    expect(within(drawer).getByText("Full description you added")).toBeInTheDocument();
    expect(within(drawer).getByText(FULL_TEXT)).toBeInTheDocument();
    expect(within(drawer).queryByText(/Short description: open the posting/)).not.toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: "Remove the full description you added" })).toBeInTheDocument();
    // "Add the full description" is gone: focus moves to the section heading.
    await waitFor(() => expect(within(drawer).getByRole("heading", { name: "Job description" })).toHaveFocus(), AFTER_DIALOG);
    await waitFor(() => expect(api.getFeed.mock.calls.length).toBeGreaterThan(feedCalls));
    await waitFor(() => expect(api.getPosting).toHaveBeenCalledTimes(2));
  });

  it("edits and removes a pasted description, after a confirmation", async () => {
    const custom = shortItem({ hasCustomDescription: true });
    api.getFeed.mockResolvedValue(makeFeed([custom, itemB()]));
    api.getPosting
      .mockResolvedValueOnce(withCustom(custom, "My pasted description"))
      .mockResolvedValue(withCustom(shortItem(), null));
    api.deletePostingDescription.mockResolvedValue(undefined);
    renderView();

    // The card no longer calls the description short.
    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).queryByText(/Short description/)).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByText("My pasted description")).toBeInTheDocument();
    expect(within(drawer).getByText("Full description you added")).toBeInTheDocument();
    expect(within(drawer).queryByText(/Short description: open the posting/)).not.toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole("button", { name: "Edit the full description you added" }));
    const editor = await screen.findByRole("dialog", { name: "Edit the full description" });
    expect(within(editor).getByRole("textbox", { name: "Full description" })).toHaveValue("My pasted description");
    fireEvent.click(within(editor).getByRole("button", { name: "Cancel" }));

    fireEvent.click(await within(drawer).findByRole("button", { name: "Remove the full description you added" }, AFTER_DIALOG));
    expect(await screen.findByRole("dialog", { name: "Remove the description you added?" })).toHaveAccessibleDescription(
      "The job's own description shows again, and scoring and CV tailoring use it."
    );
    expect(api.deletePostingDescription).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(api.deletePostingDescription).toHaveBeenCalledWith(POSTING_A));
    expect(await within(drawer).findByRole("button", { name: "Add the full description" }, AFTER_DIALOG)).toBeInTheDocument();
    expect(within(drawer).getByText(EXCERPT)).toBeInTheDocument();
    expect(within(drawer).getByText("Short description: open the posting for full details")).toBeInTheDocument();
    expect(within(drawer).queryByText("Full description you added")).not.toBeInTheDocument();
    await waitFor(() => expect(within(drawer).getByRole("heading", { name: "Job description" })).toHaveFocus(), AFTER_DIALOG);
  });

  it("keeps the pasted description when removing it fails", async () => {
    const custom = withCustom(shortItem({ hasCustomDescription: true }), "My pasted description");
    api.getPosting.mockResolvedValue(custom);
    api.deletePostingDescription.mockRejectedValue(
      apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "This job is no longer in your list." })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(await within(drawer).findByRole("button", { name: "Remove the full description you added" }, AFTER_DIALOG));
    fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));

    expect(await within(drawer).findByText("This job is no longer in your list.")).toBeInTheDocument();
    expect(within(drawer).getByText("My pasted description")).toBeInTheDocument();
    expect(within(drawer).getByText("Full description you added")).toBeInTheDocument();
  });

  it("waits for the pasted description instead of showing the excerpt, and offers a retry when it fails", async () => {
    const custom = shortItem({ hasCustomDescription: true });
    api.getFeed.mockResolvedValue(makeFeed([custom, itemB()]));
    let failDetail: (error: unknown) => void = () => undefined;
    api.getPosting
      .mockReturnValueOnce(new Promise<FeedItem>((_resolve, reject) => (failDetail = reject)))
      .mockResolvedValue(withCustom(custom, "My pasted description"));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(within(drawer).getByText("Loading the description you added...")).toBeInTheDocument();
    expect(within(drawer).queryByText(EXCERPT)).not.toBeInTheDocument();
    expect(within(drawer).queryByRole("button", { name: /description/ })).not.toBeInTheDocument();

    await act(async () => failDetail(apiError(500, "boom")));
    expect(await within(drawer).findByText("Could not load the description you added.")).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole("button", { name: "Try again" }));
    expect(await within(drawer).findByText("My pasted description")).toBeInTheDocument();
  });

  it("offers a low-emphasis Replace description for a full description", async () => {
    api.getPosting.mockResolvedValue(withCustom(makeItem(POSTING_A, 1, { job: { description: "The full text." } }), null));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const replace = await within(drawer).findByRole("button", { name: "Replace description" });
    expect(replace).toHaveClass("MuiButton-text");
    expect(within(drawer).queryByRole("button", { name: "Add the full description" })).not.toBeInTheDocument();
    fireEvent.click(replace);
    const dialog = await screen.findByRole("dialog", { name: "Replace the description" });
    expect(within(dialog).getByRole("textbox", { name: "Full description" })).toHaveValue("");
  });

  it("adds the description and scores from the drawer's match section: saved first, then queued once", async () => {
    const queuedRun = makeMatchRun({
      id: "card-1",
      origin: "card",
      lane: "single",
      status: "queued",
      total: 1,
      postingIds: [POSTING_A],
      startedAt: null,
    });
    api.getPosting.mockResolvedValue(withCustom(shortItem(), null));
    api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
    api.scorePosting.mockResolvedValue({ postingId: POSTING_A, scoring: "queued", run: queuedRun });
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const matchSection = await within(drawer).findByRole("region", { name: "How you match" });
    fireEvent.click(within(matchSection).getByRole("button", { name: "Add description and score" }));

    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

    await waitFor(() => expect(api.scorePosting).toHaveBeenCalledTimes(1));
    expect(api.putPostingDescription).toHaveBeenCalledWith(POSTING_A, FULL_TEXT);
    expect(api.putPostingDescription.mock.invocationCallOrder[0]).toBeLessThan(
      api.scorePosting.mock.invocationCallOrder[0]
    );
    expect(api.scorePosting).toHaveBeenCalledWith(POSTING_A);
    expect(api.estimateMatchRun).not.toHaveBeenCalled();
  });

  it("says the job waits while Save and score sends it, and moves focus to How you match", async () => {
    api.getPosting.mockResolvedValue(withCustom(shortItem(), null));
    api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const matchSection = await within(drawer).findByRole("region", { name: "How you match" });
    // The reads after the save and the score request hang: the request stays on its way.
    api.getFeed.mockReturnValue(new Promise(() => undefined));
    api.getPosting.mockReturnValue(new Promise(() => undefined));
    api.scorePosting.mockReturnValue(new Promise(() => undefined));
    const add = within(matchSection).getByRole("button", { name: "Add description and score" });
    add.focus();
    fireEvent.click(add);
    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

    await waitFor(() => expect(api.scorePosting).toHaveBeenCalledWith(POSTING_A));
    expect(
      await within(matchSection).findByText("Waiting to be scored. The match shows here when it is ready.", undefined, AFTER_DIALOG)
    ).toBeInTheDocument();
    expect(within(matchSection).queryByText(/Not scored yet/)).not.toBeInTheDocument();
    expect(within(matchSection).queryByRole("button", { name: "See how you match" })).not.toBeInTheDocument();
    // The button that opened the dialog is gone: focus moves to the section heading, not the drawer.
    await waitFor(
      () => expect(within(matchSection).getByRole("heading", { name: "How you match" })).toHaveFocus(),
      AFTER_DIALOG
    );
  });

  it("leaves focus on Add description and score when its dialog is cancelled", async () => {
    api.getPosting.mockResolvedValue(withCustom(shortItem(), null));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const matchSection = await within(drawer).findByRole("region", { name: "How you match" });
    const add = within(matchSection).getByRole("button", { name: "Add description and score" });
    add.focus();
    fireEvent.click(add);
    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(add).toHaveFocus(), AFTER_DIALOG);
    // The dialog may still be leaving, so the drawer can be aria-hidden for a moment.
    expect(within(matchSection).getByRole("heading", { name: "How you match", hidden: true })).not.toHaveFocus();
  });

  it("offers Score on the card once a description is saved from the drawer, before the feed is read again (F7)", async () => {
    api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
    api.getPosting.mockResolvedValueOnce(withCustom(shortItem(), null));
    api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    // The reads after the save hang: only the cache update can turn the card.
    api.getFeed.mockReturnValue(new Promise(() => undefined));
    api.getPosting.mockReturnValue(new Promise(() => undefined));
    fireEvent.click(await within(drawer).findByRole("button", { name: "Add the full description" }));
    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(api.putPostingDescription).toHaveBeenCalledWith(POSTING_A, FULL_TEXT));
    // The drawer is open: the cards behind it are hidden from the accessibility tree.
    expect(
      await within(card).findByRole("button", { name: "Score this job", hidden: true }, AFTER_DIALOG)
    ).toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: "Add the full description to score this job", hidden: true })
    ).not.toBeInTheDocument();
  });

  it("says a job is too short to score in the drawer, with no button, when it is complete but tiny", async () => {
    const tiny = makeItem(POSTING_A, 1, { job: { description: "Remote React role." }, scorable: false });
    api.getFeed.mockResolvedValue(makeFeed([tiny, itemB()]));
    api.getPosting.mockResolvedValue(withCustom(tiny, null));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    // Nothing in Score's place: there is no description to add.
    expect(within(card).queryByRole("button", { name: /score this job/i })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const matchSection = await within(drawer).findByRole("region", { name: "How you match" });
    expect(within(matchSection).getByText("This job's description is too short to score.")).toBeInTheDocument();
    expect(within(matchSection).queryByRole("button")).not.toBeInTheDocument();
  });

  it("counts only the jobs that can be scored on this page", async () => {
    api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
    api.estimateMatchRun.mockResolvedValue(paidEstimate(1));
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Score jobs" }));
    const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
    expect(within(dialog).getByRole("radio", { name: "Unscored jobs on this page (1)" })).toBeChecked();
    await waitFor(() => expect(api.estimateMatchRun).toHaveBeenCalledWith(ids(POSTING_B)));
    expect(within(dialog).queryByText(/short description/)).not.toBeInTheDocument();
  });

  describe("Add description on a card", () => {
    const addOn = (card: HTMLElement) =>
      within(card).getByRole("button", { name: "Add the full description to score this job" });

    it("saves the pasted description, closes, then queues the job once through the card's Score", async () => {
      const queuedRun = makeMatchRun({
        id: "card-1",
        origin: "card",
        lane: "single",
        status: "queued",
        total: 1,
        postingIds: [POSTING_A],
        startedAt: null,
      });
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
      api.scorePosting.mockResolvedValue({ postingId: POSTING_A, scoring: "queued", run: queuedRun });
      renderView();

      const card = await screen.findByRole("article", { name: "Engineer 1" });
      api.getFeed.mockResolvedValue(
        makeFeed([
          { ...shortItem({ hasCustomDescription: true }), scoring: "queued", scoringRunId: "card-1" },
          itemB(),
        ])
      );
      const add = addOn(card);
      add.focus();
      fireEvent.click(add);
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      expect(within(dialog).getByRole("button", { name: "Save and score" })).toBeDisabled();
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

      // The same button now says the job waits, and has the focus back.
      expect(await within(card).findByRole("button", { name: "Queued" }, AFTER_DIALOG)).toBe(add);
      await waitFor(() => expect(add).toHaveFocus(), AFTER_DIALOG);
      // Queued through this button: said politely.
      expect(within(add.parentElement as HTMLElement).getByRole("status")).toHaveTextContent("Queued");
      expect(api.putPostingDescription).toHaveBeenCalledWith(POSTING_A, FULL_TEXT);
      expect(api.scorePosting).toHaveBeenCalledTimes(1);
      expect(api.putPostingDescription.mock.invocationCallOrder[0]).toBeLessThan(
        api.scorePosting.mock.invocationCallOrder[0]
      );
      expect(within(card).queryByText(/Short description/)).not.toBeInTheDocument();
    });

    it("stays quiet when a bulk run queues the job after its dialog was cancelled", async () => {
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      api.getPosting.mockResolvedValue(withCustom(shortItem(), null));
      api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
      renderView();

      const card = await screen.findByRole("article", { name: "Engineer 1" });
      const add = addOn(card);
      const status = within(add.parentElement as HTMLElement).getByRole("status");
      fireEvent.click(add);
      const cancelled = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.click(within(cancelled).getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);

      // Later the user pastes it from the drawer (Save only), and a bulk run has taken the job when the feed is read again.
      api.getFeed.mockResolvedValue(
        makeFeed([
          { ...shortItem({ hasCustomDescription: true }), scorable: true, scoring: "queued", scoringRunId: "bulk-1" },
          itemB(),
        ])
      );
      fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
      const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
      fireEvent.click(await within(drawer).findByRole("button", { name: "Add the full description" }));
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

      // The drawer is open: the cards behind it are hidden from the accessibility tree.
      expect(await within(card).findByRole("button", { name: "Queued", hidden: true }, AFTER_DIALOG)).toBe(add);
      expect(status).toBeEmptyDOMElement();
    });

    it("keeps the dialog open with its error and queues nothing when the save fails", async () => {
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      api.putPostingDescription.mockRejectedValue(
        apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Job not found" })
      );
      renderView();

      const card = await screen.findByRole("article", { name: "Engineer 1" });
      fireEvent.click(addOn(card));
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

      expect(await within(dialog).findByText("This job is no longer in your list.")).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Add the full description" })).toBe(dialog);
      expect(api.scorePosting).not.toHaveBeenCalled();
    });

    it("shows a lack of balance after the save on the card, with Add balance", async () => {
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
      api.scorePosting.mockRejectedValue(
        apiError(402, {
          statusCode: 402,
          message: "Insufficient funds",
          error: "InsufficientFunds",
          details: { requiredCents: 1.5, availableCents: 0, shortfallCents: 1.5 },
        })
      );
      renderView();

      const card = await screen.findByRole("article", { name: "Engineer 1" });
      api.getFeed.mockResolvedValue(makeFeed([shortItem({ hasCustomDescription: true }), itemB()]));
      fireEvent.click(addOn(card));
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

      const alert = await within(card).findByRole("alert", undefined, AFTER_DIALOG);
      expect(alert).toHaveTextContent("Not enough balance.");
      expect(within(alert).getByRole("link", { name: "Add balance" })).toBeInTheDocument();
      // The description is saved: the card offers Score now.
      expect(within(card).getByRole("button", { name: "Score this job" })).toBeInTheDocument();
    });

    it("shows Score as soon as the paste is saved, before the feed is read again (F7)", async () => {
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      renderView();
      const card = await screen.findByRole("article", { name: "Engineer 1" });

      // The reads after the save hang: only the cache update can turn the card.
      api.getFeed.mockReturnValue(new Promise(() => undefined));
      api.getPosting.mockReturnValue(new Promise(() => undefined));
      api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
      api.scorePosting.mockReturnValue(new Promise(() => undefined));
      fireEvent.click(addOn(card));
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

      await waitFor(() => expect(within(card).queryByText(/Short description/)).not.toBeInTheDocument());
      expect(within(card).queryByRole("button", { name: "Add the full description to score this job" })).not.toBeInTheDocument();
    });

    it("loses the score and offers Add description again once the pasted description of an excerpt is removed (F7)", async () => {
      const pasted = { ...shortItem({ hasCustomDescription: true }), scorable: true, match: makeMatch(81) };
      api.getFeed.mockResolvedValue(makeFeed([pasted, itemB()]));
      api.getPosting.mockResolvedValueOnce(withCustom(pasted, "My pasted description"));
      api.deletePostingDescription.mockResolvedValue(undefined);
      renderView();

      const card = await screen.findByRole("article", { name: "Engineer 1" });
      expect(within(card).getByRole("img", { name: "81% Strong match" })).toBeInTheDocument();
      fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
      const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
      // The reads after the removal hang: only the cache update can turn the card.
      api.getFeed.mockReturnValue(new Promise(() => undefined));
      api.getPosting.mockReturnValue(new Promise(() => undefined));
      fireEvent.click(await within(drawer).findByRole("button", { name: "Remove the full description you added" }));
      fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));

      await waitFor(() => expect(api.deletePostingDescription).toHaveBeenCalledWith(POSTING_A));
      await waitFor(() => expect(within(card).queryByRole("img", { name: "81% Strong match" })).not.toBeInTheDocument());
      // The drawer is open: the cards behind it are hidden from the accessibility tree.
      expect(
        within(card).getByRole("button", { name: "Add the full description to score this job", hidden: true })
      ).toBeInTheDocument();
      expect(within(card).getByText("Short description, so this job is not scored")).toBeInTheDocument();
    });
  });
});

describe("JobsForYouView: scoring control", () => {

  const autoOutcome = (overrides: Partial<NonNullable<SearchRun["autoScore"]>> = {}): NonNullable<SearchRun["autoScore"]> => ({
    status: "queued",
    skipReason: null,
    matchRunId: "auto-1",
    limitCents: 100,
    candidates: 19,
    inOtherRuns: 0,
    unscorable: 0,
    queued: 12,
    leftUnscored: 7,
    stoppedBy: "cost_limit",
    estimatedCostCents: 15.2,
    requiredCents: null,
    balanceCents: 900,
    availableCents: 900,
    remainingSelection: { kind: "top", n: 7, filters: { remote: true }, view: "all" },
    run: null,
    ...overrides,
  });

  const autoRun = (overrides: Partial<MatchRun> = {}) =>
    makeMatchRun({
      id: "auto-1",
      origin: "auto",
      status: "queued",
      queuePosition: 1,
      estimatedCostCents: 15.2,
      total: 12,
      startedAt: null,
      ...overrides,
    });

  it("puts the auto-score toggle inside the search bar and nowhere else, without a notice", async () => {
    let answer: (settings: ReturnType<typeof makeSettings>) => void = () => undefined;
    api.getScoreSettings.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    renderView();

    const search = await screen.findByRole("search", { name: "Job search" });
    // Disabled while the settings load, already in its place so the bar does not jump.
    const toggle = within(search).getByRole("button", { name: "Auto-score" });
    expect(toggle).toBeDisabled();
    await act(async () => answer(makeSettings({ updatedAt: null })));
    expect(toggle).toBeEnabled();
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(within(search).getByRole("button", { name: "Auto-score options" })).toBeEnabled();
    // The only auto-score controls on the page; the one-time notice is gone, and nothing is saved to dismiss it.
    expect(screen.getAllByRole("button", { name: /auto-score/i })).toHaveLength(2);
    expect(screen.queryByText("Auto-score is on: up to $1.00 per search.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Got it" })).not.toBeInTheDocument();
    expect(api.putScoreSettings).not.toHaveBeenCalled();
  });

  it("turns auto-score off in one click on the toggle, and the queue is read again", async () => {
    api.putScoreSettings.mockResolvedValue({
      ...makeSettings({ autoScore: false }),
      cancelledRunIds: ["auto-1"],
    });
    renderView();
    const search = await screen.findByRole("search", { name: "Job search" });
    const toggle = within(search).getByRole("button", { name: "Auto-score" });
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));
    const reads = api.getActiveMatchRun.mock.calls.length;

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    // Sent after the toggle's pause.
    await waitFor(() => expect(api.putScoreSettings).toHaveBeenCalledWith({ autoScore: false }), { timeout: 3000 });
    // Its waiting auto runs were cancelled: the queue says so.
    await waitFor(() => expect(api.getActiveMatchRun.mock.calls.length).toBeGreaterThan(reads));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-pressed", "false");
  });

  it("goes back after a failed toggle and says so in a toast", async () => {
    api.putScoreSettings.mockRejectedValue(apiError(500, "Internal server error"));
    renderView();
    const search = await screen.findByRole("search", { name: "Job search" });
    const toggle = within(search).getByRole("button", { name: "Auto-score" });
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));

    fireEvent.click(toggle);
    const error = await screen.findByText("Could not change auto-score. Please try again.", undefined, { timeout: 3000 });
    expect(error.closest('[role="alert"]')).toHaveClass("MuiAlert-filled", "MuiAlert-colorError");
    expect(search).not.toContainElement(error);
    expect(screen.queryByText(/Internal server error/)).not.toBeInTheDocument();
    // The settings are read again: the toggle shows what is saved.
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));

    // The next try clears it.
    api.putScoreSettings.mockResolvedValue({ ...makeSettings({ autoScore: false }), cancelledRunIds: [] });
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(screen.queryByText("Could not change auto-score. Please try again.")).not.toBeInTheDocument()
    );
  });

  it("says a limit saved as the options close that fails in a toast, and in the options while they are open", async () => {
    api.putScoreSettings.mockRejectedValue(apiError(500, "Internal server error"));
    renderView();
    const search = await screen.findByRole("search", { name: "Job search" });
    await waitFor(() => expect(within(search).getByRole("button", { name: "Auto-score" })).toHaveAttribute("aria-pressed", "true"));

    fireEvent.click(within(search).getByRole("button", { name: "Auto-score options" }));
    let menu = await screen.findByRole("dialog", { name: "Auto-score" });
    const field = within(menu).getByRole("textbox", { name: "Limit per search" });
    fireEvent.change(field, { target: { value: "2" } });
    fireEvent.keyDown(field, { key: "Enter" });
    // Open: said in the options, not in a toast.
    expect(
      await within(menu).findByText("Could not save your auto-score settings. Please check them and try again.")
    ).toBeInTheDocument();
    expect(screen.getAllByText("Could not save your auto-score settings. Please check them and try again.")).toHaveLength(1);

    // Opening again clears it; a limit sent as the options close fails: in a toast.
    fireEvent.click(within(menu).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(within(search).getByRole("button", { name: "Auto-score options" }));
    menu = await screen.findByRole("dialog", { name: "Auto-score" });
    expect(screen.queryByText("Could not save your auto-score settings. Please check them and try again.")).not.toBeInTheDocument();
    fireEvent.change(within(menu).getByRole("textbox", { name: "Limit per search" }), { target: { value: "3" } });
    fireEvent.click(within(menu).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(api.putScoreSettings).toHaveBeenLastCalledWith({ limitCents: 300 }));
    const line = await screen.findByText("Could not save your auto-score settings. Please check them and try again.");
    expect(line.closest('[role="alert"]')).toHaveClass("MuiAlert-filled", "MuiAlert-colorError");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the auto-score control to a new user too, and none on the Saved searches tab", async () => {
    api.getSearchStatus.mockResolvedValue(firstTimeStatus());
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.importBoardJobs.mockResolvedValue({ added: 0 });
    const first = renderView();
    expect(await screen.findByRole("button", { name: "Auto-score" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Auto-score options" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Find my jobs" })).not.toBeInTheDocument();
    first.unmount();

    api.getSearchStatus.mockResolvedValue(makeStatus());
    renderView("tab=searches");
    expect(await screen.findByRole("button", { name: "Save current search" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /auto-score/i })).not.toBeInTheDocument();
  });

  it("says what auto-score queued after a search, follows its run, and Score them opens the dialog on what was left", async () => {
    jest.useFakeTimers();
    api.getLatestSearchRun.mockImplementation(
      script(
        { run: makeSearchRun({ status: "running", finishedAt: null }) },
        { run: makeSearchRun({ autoScore: autoOutcome() }) }
      )
    );
    api.getActiveMatchRun.mockImplementation(script(active(), active(autoRun())));
    api.getMatchRun.mockResolvedValue(autoRun());
    api.estimateMatchRun.mockResolvedValue(paidEstimate(7, { selectionKind: "top", estimatedCostCents: 8.4 }));
    renderView();

    expect(await screen.findByText("Searching 2 searches...")).toBeInTheDocument();
    await advance(RUN_POLL_INTERVAL_MS);
    expect(
      await screen.findByText(
        "Found 12 jobs, 5 new. Auto-score is scoring 12 new jobs (about $0.16). 7 more were left unscored by your $1.00 limit."
      )
    ).toBeInTheDocument();
    // Followed by its id: the queue is read again at once and shows it.
    expect(await screen.findByText("12 waiting (about $0.16)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Score them" }));
    const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
    expect(within(dialog).getByRole("radio", { name: "Top unscored jobs by relevance" })).toBeChecked();
    expect(within(dialog).getByRole("textbox", { name: "Number of jobs" })).toHaveValue("7");
    await advance(0);
    expect(api.estimateMatchRun).toHaveBeenCalledWith({ kind: "top", n: 7, filters: { remote: true }, view: "all" });
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it("opens the setting from Change when the limit is too low to score a job", async () => {
    api.getLatestSearchRun.mockImplementation(
      script(
        { run: makeSearchRun({ status: "running", finishedAt: null }) },
        {
          run: makeSearchRun({
            autoScore: autoOutcome({
              status: "skipped",
              skipReason: "limit_too_low",
              matchRunId: null,
              queued: 0,
              leftUnscored: 19,
              stoppedBy: null,
              remainingSelection: null,
            }),
          }),
        }
      )
    );
    jest.useFakeTimers();
    renderView();
    expect(await screen.findByText("Searching 2 searches...")).toBeInTheDocument();
    await advance(RUN_POLL_INTERVAL_MS);

    const summary = (await screen.findByText(/Your auto-score limit is too low to score a job\./)).closest(
      "[role='alert']"
    ) as HTMLElement;
    expect(summary).toHaveClass("MuiAlert-colorWarning");
    // The bar comes into view and the menu opens next to its control; focus goes back to Change.
    const segment = screen.getByRole("button", { name: "Auto-score" }).parentElement as HTMLElement;
    const scrolled = jest.fn();
    segment.scrollIntoView = scrolled;
    const at = (top: number) => ({ top, bottom: top + 40, left: 0, right: 120, width: 120, height: 40, x: 0, y: top }) as DOMRect;
    // Partly above the top: only as far as needed.
    const measured = jest.spyOn(segment, "getBoundingClientRect").mockReturnValue(at(-20));
    const change = within(summary).getByRole("button", { name: "Change" });
    change.focus();
    fireEvent.click(change);
    let menu = await screen.findByRole("dialog", { name: "Auto-score" });
    expect(scrolled).toHaveBeenLastCalledWith({ block: "nearest" });
    expect(measured).toHaveBeenCalled();
    fireEvent.click(within(menu).getByRole("button", { name: "Done" }));
    await advance(1000);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(change).toHaveFocus();

    // Scrolled out of view: centered, so the menu fits under the bar.
    measured.mockReturnValue(at(-400));
    fireEvent.click(change);
    menu = await screen.findByRole("dialog", { name: "Auto-score" });
    expect(scrolled).toHaveBeenLastCalledWith({ block: "center" });
    fireEvent.click(within(menu).getByRole("button", { name: "Done" }));
    await advance(1000);
    measured.mockReturnValue(at(window.innerHeight + 300));
    fireEvent.click(change);
    await screen.findByRole("dialog", { name: "Auto-score" });
    expect(scrolled).toHaveBeenLastCalledWith({ block: "center" });
  });

  it("queues every unscored job matching the filters from Score jobs, with the cost the user saw", async () => {
    const queued = makeMatchRun({ status: "queued", total: 2, estimatedCostCents: 3, startedAt: null, queuePosition: 1 });
    api.estimateMatchRun.mockImplementation(async (selection) =>
      paidEstimate(2, { selectionKind: selection.kind, matchingJobs: 2 })
    );
    api.startMatchRun.mockResolvedValue(queued);
    renderView("remote=true");

    fireEvent.click(await screen.findByRole("button", { name: "Score jobs" }));
    const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
    fireEvent.click(await within(dialog).findByRole("radio", { name: "All unscored jobs matching your filters (2)" }));
    await waitFor(() =>
      expect(api.estimateMatchRun).toHaveBeenLastCalledWith({ kind: "filters", filters: { remote: true }, view: "all" })
    );
    api.getActiveMatchRun.mockResolvedValue(active(queued));
    // Once queued, the feed says the jobs are waiting: it is read again.
    api.getFeed.mockResolvedValue(
      makeFeed([
        makeItem(POSTING_A, 1, { scoring: "queued", scoringRunId: "match-1" }),
        makeItem(POSTING_B, 2, { scoring: "queued", scoringRunId: "match-1" }),
      ])
    );
    fireEvent.click(await within(dialog).findByRole("button", { name: "Score 2 jobs" }));

    await waitFor(() =>
      expect(api.startMatchRun).toHaveBeenCalledWith(
        { kind: "filters", filters: { remote: true }, view: "all" },
        { maxCostCents: 3 }
      )
    );
    expect(await screen.findByText("2 waiting (about $0.03)")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Score jobs" })).not.toBeInTheDocument(), AFTER_DIALOG);
    const card = screen.getByRole("article", { name: "Engineer 1" });
    expect(await within(card).findByRole("button", { name: "Queued" })).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Score this job" })).not.toBeInTheDocument();
  });

  it("cancels a waiting paid run after a confirmation, and a free one at once", async () => {
    const running = makeMatchRun({ scored: 1, total: 3 });
    const paid = autoRun({ id: "paid-2", total: 40, estimatedCostCents: 52.3 });
    const free = autoRun({ id: "free-3", origin: "manual", free: true, total: 25, estimatedCostCents: null, queuePosition: 2 });
    api.getActiveMatchRun.mockResolvedValue(active(running, paid, free));
    api.cancelMatchRun.mockImplementation(async (runId) => ({
      ...(runId === "paid-2" ? paid : free),
      status: "cancelled",
      error: "CANCELLED",
      charge: {
        free: runId !== "paid-2",
        costCents: 0,
        promptTokens: 0,
        completionTokens: 0,
        jobsMatched: 0,
        cachedJobs: 0,
        freeMatchUsed: false,
      },
    }));
    renderView();

    const waiting = await screen.findByRole("list", { name: "Waiting to be scored" });
    fireEvent.click(within(waiting).getByRole("button", { name: "Cancel: 40 more waiting (about $0.53)" }));
    const confirm = await screen.findByRole("dialog", { name: "Cancel scoring 40 jobs?" });
    expect(confirm).toHaveAccessibleDescription("They have not started, so nothing is charged. You can score them again later.");
    expect(api.cancelMatchRun).not.toHaveBeenCalled();
    api.getActiveMatchRun.mockResolvedValue(active(running, free));
    // Focus moves only once the confirmation has closed and the page is no longer hidden.
    const scoreJobs = screen.getByRole("button", { name: "Score jobs", hidden: true });
    expect(scoreJobs.closest('[aria-hidden="true"]')).not.toBeNull();
    const focusedWhileHidden: boolean[] = [];
    scoreJobs.addEventListener("focus", () => focusedWhileHidden.push(scoreJobs.closest('[aria-hidden="true"]') !== null));
    fireEvent.click(within(confirm).getByRole("button", { name: "Cancel scoring" }));
    await waitFor(() => expect(api.cancelMatchRun).toHaveBeenCalledWith("paid-2"));
    expect(await screen.findByText("Cancelled. No charge.")).toBeInTheDocument();
    // Its row went away: focus waits on the toolbar's Score jobs, not on a removed button.
    await waitFor(() => expect(scoreJobs).toHaveFocus(), AFTER_DIALOG);
    expect(focusedWhileHidden).toEqual([false]);

    fireEvent.click(await screen.findByRole("button", { name: "Cancel: 25 more waiting (free)" }));
    await waitFor(() => expect(api.cancelMatchRun).toHaveBeenCalledWith("free-3"));
    expect(screen.queryByRole("dialog", { name: /^Cancel scoring/ })).not.toBeInTheDocument();
    expect(await screen.findByText("Cancelled. Your free scores were not used.")).toBeInTheDocument();
  });

  it("asks to cancel one job in the singular", async () => {
    api.getActiveMatchRun.mockResolvedValue(active(autoRun({ id: "one-1", total: 1, estimatedCostCents: 1.4 })));
    renderView();
    const cancel = await screen.findByRole("button", { name: "Cancel: 1 waiting (about $0.02)" });
    cancel.focus();
    fireEvent.click(cancel);
    const confirm = await screen.findByRole("dialog", { name: "Cancel scoring 1 job?" });
    expect(confirm).toHaveAccessibleDescription("It has not started, so nothing is charged. You can score it again later.");
    // Keep waiting gives the focus back to the row's Cancel.
    fireEvent.click(within(confirm).getByRole("button", { name: "Keep waiting" }));
    await waitFor(
      () => expect(screen.getByRole("button", { name: "Cancel: 1 waiting (about $0.02)" })).toHaveFocus(),
      AFTER_DIALOG
    );
  });

  it("names the job of a card's run that could not score it", async () => {
    jest.useFakeTimers();
    const cardRun = makeMatchRun({
      id: "card-9",
      origin: "card",
      lane: "single",
      status: "running",
      postingIds: [POSTING_A],
      total: 1,
    });
    api.getActiveMatchRun.mockImplementation(script(active(cardRun), active()));
    api.getMatchRun.mockResolvedValue({
      ...cardRun,
      status: "failed",
      error: "INSUFFICIENT_BALANCE",
      charge: {
        free: false,
        costCents: 0,
        promptTokens: 0,
        completionTokens: 0,
        jobsMatched: 0,
        cachedJobs: 0,
        freeMatchUsed: false,
      },
    });
    renderView();
    await screen.findByRole("article", { name: "Engineer 1" });
    await advance(RUN_POLL_INTERVAL_MS);

    expect(await screen.findByText('Could not score "Engineer 1": not enough balance. No charge.')).toBeInTheDocument();
  });

  it("says why a cancel came too late, never the server's text", async () => {
    const paid = autoRun({ id: "paid-2", total: 40, estimatedCostCents: 52.3 });
    api.getActiveMatchRun.mockResolvedValue(active(paid));
    api.cancelMatchRun.mockRejectedValue(
      apiError(409, { statusCode: 409, code: "RUN_NOT_CANCELLABLE", message: "Run is running", details: { status: "running" } })
    );
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Cancel: 40 waiting (about $0.53)" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Cancel scoring 40 jobs?" })).getByRole("button", { name: "Cancel scoring" }));
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("This scoring already started and can no longer be cancelled.", "error")
    );
    // The run is still there: focus is not moved away from it.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
    expect(screen.getByRole("button", { name: "Score jobs" })).not.toHaveFocus();
  });

  it("moves focus to the progress area after a cancel while Score jobs cannot take it (no jobs listed)", async () => {
    api.getFeed.mockResolvedValue(makeFeed([]));
    const free = autoRun({ id: "free-3", origin: "manual", free: true, total: 25, estimatedCostCents: null });
    api.getActiveMatchRun.mockResolvedValue(active(free));
    api.cancelMatchRun.mockResolvedValue({
      ...free,
      status: "cancelled",
      error: "CANCELLED",
      charge: {
        free: true,
        costCents: 0,
        promptTokens: 0,
        completionTokens: 0,
        jobsMatched: 0,
        cachedJobs: 0,
        freeMatchUsed: false,
      },
    });
    renderView();

    const waiting = await screen.findByRole("list", { name: "Waiting to be scored" });
    const area = waiting.closest('[tabindex="-1"]') as HTMLElement;
    expect(area).not.toBeNull();
    // An empty list: Score jobs is disabled, so it cannot take the focus.
    expect(await screen.findByRole("button", { name: "Score jobs" })).toBeDisabled();
    api.getActiveMatchRun.mockResolvedValue(active());
    const cancel = within(waiting).getByRole("button", { name: "Cancel: 25 waiting (free)" });
    cancel.focus();
    fireEvent.click(cancel);

    expect(await screen.findByText("Cancelled. Your free scores were not used.")).toBeInTheDocument();
    await waitFor(() => expect(area).toHaveFocus());
    expect(area).toBeInTheDocument();
  });

  it("scores a job from its card at once: Queued, then Scoring..., then its match", async () => {
    jest.useFakeTimers();
    const cardRun = makeMatchRun({
      id: "card-1",
      origin: "card",
      lane: "single",
      status: "queued",
      queuePosition: 1,
      total: 1,
      postingIds: [POSTING_A],
      startedAt: null,
    });
    api.scorePosting.mockResolvedValue({ postingId: POSTING_A, scoring: "queued", run: cardRun });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    const score = within(card).getByRole("button", { name: "Score this job" });
    expect(score).toHaveAccessibleDescription("Score this job, usually 1 to 2 cents");
    api.getActiveMatchRun.mockResolvedValue(active(cardRun));
    fireEvent.click(score);

    await waitFor(() => expect(api.scorePosting).toHaveBeenCalledWith(POSTING_A));
    // The same button now says the job waits (no place in line: that is its run's, not the job's).
    expect(await within(card).findByRole("button", { name: "Queued" })).toBe(score);
    expect(score).toHaveAccessibleDescription("Waiting to be scored");
    expect(api.estimateMatchRun).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // The other card can be scored meanwhile.
    expect(within(screen.getByRole("article", { name: "Engineer 2" })).getByRole("button", { name: "Score this job" })).toBeEnabled();

    const running = { ...cardRun, status: "running" as const, queuePosition: null };
    api.getActiveMatchRun.mockResolvedValue(active(running));
    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_A, 1, { scoring: "scoring", scoringRunId: "card-1" }), itemB()]));
    await advance(RUN_POLL_INTERVAL_MS);
    expect(await within(card).findByRole("button", { name: "Scoring" })).toBe(score);

    api.getActiveMatchRun.mockResolvedValue(active());
    api.getMatchRun.mockResolvedValue({ ...running, status: "completed", scored: 1 });
    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_A, 1, { match: makeMatch(84) }), itemB()]));
    await advance(RUN_POLL_INTERVAL_MS);
    expect(await within(card).findByRole("img", { name: "84% Strong match" })).toBeInTheDocument();
    expect(within(card).queryByText("Scoring...")).not.toBeInTheDocument();
    // A card that scored cleanly needs no summary: its match says it.
    expect(screen.queryByText("Scored 1 job.")).not.toBeInTheDocument();
  });

  it("explains on the card why it could not be scored, with Add balance", async () => {
    api.scorePosting.mockRejectedValue(
      apiError(402, {
        statusCode: 402,
        message: "Insufficient funds",
        error: "InsufficientFunds",
        details: { requiredCents: 1.5, availableCents: 0, shortfallCents: 1.5 },
      })
    );
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Score this job" }));
    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent("Not enough balance.");
    expect(within(alert).getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(within(screen.getByRole("article", { name: "Engineer 2" })).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a job's skills on its card and lists them all in the drawer", async () => {
    const requirements = {
      mustHaveSkills: ["React", "TypeScript", "GraphQL", "Testing"],
      niceToHaveSkills: ["Storybook", "WebGL"],
      minYearsExperience: 4,
      seniority: "senior" as const,
    };
    const requirement = (text: string, kind: "must" | "nice", met: boolean) => ({ text, kind, met, evidence: null }) as const;
    const scored = makeItem(POSTING_A, 1, {
      match: {
        ...makeMatch(82),
        requirements: [
          requirement("React", "must", true),
          requirement("TypeScript", "must", false),
          requirement("GraphQL", "must", false),
          requirement("Testing", "must", false),
          requirement("Storybook", "nice", false),
          requirement("WebGL", "nice", false),
        ],
      },
      requirements,
      state: { savedAt: FOUND_AT },
    });
    api.getFeed.mockResolvedValue(makeFeed([scored, itemB()]));
    api.getPosting.mockResolvedValue(scored);
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).getByText("4+ yrs")).toBeInTheDocument();
    // Scored: requirement chips (met or missing) in place of the skill chips, four and then +N.
    expect(within(card).getByText("React").closest("[data-status]")).toHaveAttribute("data-status", "met");
    expect(within(card).getByText("GraphQL").closest("[data-status]")).toHaveAttribute("data-status", "missing");
    expect(card.querySelectorAll("[data-matched]")).toHaveLength(0);
    expect(within(card).getByText(/^\+\d$/)).toBeInTheDocument();
    expect(within(card).queryByText("Storybook")).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    // In the chips row (the body's first row), the state chips come before the skills, so they never read as skills.
    const chipsRow = within(drawer).getByRole("region", { name: "Engineer 1" }).firstElementChild as HTMLElement;
    const labels = Array.from(chipsRow.querySelectorAll(".MuiChip-label"), (label) => label.firstChild?.textContent);
    expect(labels.indexOf("Saved")).toBeGreaterThanOrEqual(0);
    expect(labels.indexOf("Saved")).toBeLessThan(labels.indexOf("React"));
    expect(within(chipsRow).getByText("React").closest(".MuiChip-root")).toHaveAttribute("data-matched", "true");
    const match = within(drawer).getByRole("region", { name: "How you match" });
    expect(
      within(within(match).getByRole("list", { name: "Must-have" }))
        .getAllByRole("listitem")
        .map((entry) => entry.getAttribute("data-met"))
    ).toEqual(["true", "false", "false", "false"]);
    expect(
      within(within(match).getByRole("list", { name: "Nice-to-have" }))
        .getAllByRole("listitem")
        .map((entry) => entry.textContent)
    ).toEqual(["Missing: StorybookNot found in your profile", "Missing: WebGLNot found in your profile"]);
    // The requirements' seniority with their years.
    expect(factDetail(drawer, "Experience").textContent).toBe("Senior · 4+ years experience");
  });

  it("lists the extracted skills, plain, in the drawer of an older score (no requirements of its own)", async () => {
    const old = makeItem(POSTING_A, 1, {
      match: { ...makeMatch(72), requirements: [], summary: "Scored with an earlier version. Re-score to see the details." },
      requirements: { mustHaveSkills: ["Go", "PostgreSQL"], niceToHaveSkills: ["Kafka"], minYearsExperience: 0, seniority: "mid" },
      scoreOutdated: true,
      outdatedReason: "scorer",
      scoring: "queued",
      scoringRunId: "refresh-1",
    });
    api.getPosting.mockResolvedValue(old);
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const match = within(drawer).getByRole("region", { name: "How you match" });
    const mustHave = within(match).getByRole("list", { name: "Must-have skills" });
    expect(mustHave).toHaveAttribute("role", "list");
    expect(within(mustHave).getAllByRole("listitem").map((entry) => entry.textContent)).toEqual(["Go", "PostgreSQL"]);
    expect(within(within(match).getByRole("list", { name: "Nice-to-have skills" })).getByText("Kafka")).toBeInTheDocument();
    expect(match.querySelectorAll("[data-matched]")).toHaveLength(0);
    // No checklist to show: no requirement groups.
    expect(within(match).queryByRole("list", { name: "Must-have" })).not.toBeInTheDocument();
    expect(within(match).getByText("Updating...")).toBeInTheDocument();
    // Still an earlier version's score while it waits: no sentence about it.
    expect(within(match).queryByText(/Scored with an earlier version/)).not.toBeInTheDocument();
  });
});

describe("JobsForYouView: outdated scores are the user's to re-score", () => {
  /** A job whose score is outdated for `reason`. */
  const outdated = (postingId: string, index: number, reason: "profile" | "scorer" | "description") =>
    makeItem(postingId, index, { match: makeMatch(80), scoreOutdated: true, outdatedReason: reason });

  const POSTING_C = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";

  it("never starts a run on load, whatever the reason or the auto-score setting, and says why on each card", async () => {
    api.getFeed.mockResolvedValue(
      makeFeed([outdated(POSTING_A, 1, "profile"), outdated(POSTING_B, 2, "description"), outdated(POSTING_C, 3, "scorer")])
    );
    renderView();

    const reasons: Array<[string, string]> = [
      ["Engineer 1", "Your profile changed since this score"],
      ["Engineer 2", "The description changed"],
      ["Engineer 3", "Scored with an earlier version"],
    ];
    for (const [name, why] of reasons) {
      const card = await screen.findByRole("article", { name });
      const chip = within(card).getByText("Score may be outdated").closest(".MuiChip-root") as HTMLElement;
      // The reason is the chip's tooltip, its accessible description, reachable by keyboard.
      expect(chip).toHaveAccessibleDescription(why);
      expect(chip).toHaveAttribute("tabindex", "0");
      expect(within(card).getByRole("button", { name: "Re-score" })).toBeInTheDocument();
    }
    // The judge's summary stays for a profile or description change; an earlier version's score has only its chip.
    expect(within(screen.getByRole("article", { name: "Engineer 1" })).getByText("Strong on React, but the role asks for Go.")).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Engineer 2" })).getByText("Strong on React, but the role asks for Go.")).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Engineer 3" })).queryByText("Strong on React, but the role asks for Go.")).not.toBeInTheDocument();

    // The settings (auto-score on) and the queue are read: nothing starts by itself.
    await waitFor(() => expect(screen.getByRole("button", { name: "Auto-score" })).toBeEnabled());
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalled());
    await act(async () => undefined);
    expect(api.startMatchRun).not.toHaveBeenCalled();
    expect(api.scorePosting).not.toHaveBeenCalled();
  });

  it("re-scores an outdated job only through the score dialog its Re-score opens", async () => {
    api.getFeed.mockResolvedValue(makeFeed([outdated(POSTING_A, 1, "scorer"), itemB()]));
    api.estimateMatchRun.mockResolvedValue(paidEstimate(1));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Re-score" }));
    expect(await screen.findByRole("dialog", { name: "Score 1 job" })).toBeInTheDocument();
    expect(api.estimateMatchRun).toHaveBeenCalledWith(ids(POSTING_A));
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it("says an older score is outdated once, by its chip, on the card and in the drawer", async () => {
    const old = {
      ...outdated(POSTING_A, 1, "scorer"),
      match: { ...makeMatch(72), requirements: [], summary: "Scored with an earlier version. Re-score to see the details." },
    };
    api.getFeed.mockResolvedValue(makeFeed([old, itemB()]));
    api.getPosting.mockResolvedValue(old);
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).getByText("Score may be outdated")).toBeInTheDocument();
    expect(within(card).queryByText(/Scored with an earlier version/)).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const match = within(drawer).getByRole("region", { name: "How you match" });
    expect(within(match).queryByText(/Scored with an earlier version/)).not.toBeInTheDocument();
    expect(match.querySelector("[data-testid='FactCheckOutlinedIcon']")).toBeNull();
    const chip = within(match).getByText("Score may be outdated").closest(".MuiChip-root") as HTMLElement;
    expect(chip).toHaveAccessibleDescription("Scored with an earlier version");
    expect(within(drawer).getByRole("button", { name: "Re-score this job" })).toBeInTheDocument();
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it.each(["profile", "description"] as const)(
    "keeps the judge's summary in the drawer of a score outdated by a %s change",
    async (reason) => {
      const item = outdated(POSTING_A, 1, reason);
      api.getPosting.mockResolvedValue(item);
      renderView(`job=${POSTING_A}`);

      const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
      const match = within(drawer).getByRole("region", { name: "How you match" });
      expect(await within(match).findByText("Score may be outdated")).toBeInTheDocument();
      expect(within(match).getByText("Strong on React, but the role asks for Go.")).toBeInTheDocument();
    }
  );
});

describe("JobsForYouView: stacks by company", () => {
  // Each test walks many async steps (pages, batches, the drawer and its detail): in a loaded full run
  // the default 1 s per wait can run out. Waits still end as soon as what they wait for is there.
  beforeAll(() => configure({ asyncUtilTimeout: 5000 }));
  afterAll(() => configure({ asyncUtilTimeout: 1000 }));

  /** A uuid-shaped posting id for the n-th job of fixture company `company`. */
  const stackPostingId = (company: number, n: number) =>
    `${String(company).padStart(8, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`;

  /** Jobs `from` to `to` (1-based) of a company, in the stack's order. */
  const companyJobs = (company: number, name: string, from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, offset) =>
      makeItem(stackPostingId(company, from + offset), company * 100 + from + offset, {
        job: { title: `${name} job ${from + offset}`, company: name },
      })
    );

  interface StackFixture {
    key: string;
    company: string;
    /** Every job of the company in the list. */
    jobs: FeedItem[];
  }

  /** A stacked page: the first 5 jobs of each stack held, `total` and `stackTotal` counted from the stacks. */
  const stackedPage = (stacks: StackFixture[], extra: Partial<FeedResponse> = {}): FeedResponse =>
    makeFeed(
      stacks.flatMap((stack) => stack.jobs.slice(0, 5)),
      {
        total: stacks.reduce((sum, stack) => sum + stack.jobs.length, 0),
        stacks: stacks.map(({ key, company, jobs }) => ({
          key,
          company,
          total: jobs.length,
          postingIds: jobs.slice(0, 5).map((item) => item.postingId),
        })),
        stackTotal: stacks.length,
        ...extra,
      }
    );

  /** A flat page of 20 jobs of one stack, as `stackKey` answers. */
  const stackBatch = (jobs: FeedItem[], page: number): FeedResponse =>
    makeFeed(jobs.slice((page - 1) * 20, page * 20), { total: jobs.length, page, hasMore: page * 20 < jobs.length });

  /**
   * The server: the stacked page from `page()`, each stack batch from `batch`
   * (an empty page by default), and an empty list for any other view.
   */
  const serveStacks = (page: () => FeedResponse, batch?: (query: FeedQuery) => Promise<FeedResponse>) =>
    api.getFeed.mockImplementation(async (query) => {
      if (query?.stackKey !== undefined) return batch ? batch(query) : makeFeed([]);
      if (query?.stack) return page();
      return makeFeed([]);
    });

  function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  const barOf = (company: string) => screen.getByRole("group", { name: new RegExp(`jobs at ${company}$`) });
  const nextAt = (company: string) => screen.getByRole("button", { name: `Next job at ${company}` });
  const hiddenState = () => makeState({ hiddenAt: "2026-10-08T10:00:00.000Z" });
  /** The stack batch requests made so far. */
  const batchCalls = () => api.getFeed.mock.calls.filter(([query]) => query?.stackKey !== undefined);

  const mercado = (count: number): StackFixture => ({
    key: "mercado libre",
    company: "Mercado Libre",
    jobs: companyJobs(1, "Mercado Libre", 1, count),
  });
  const acme = (): StackFixture => ({ key: "acme", company: "Acme", jobs: companyJobs(2, "Acme", 1, 1) });

  it("shows one card per company, the bar on stacks of 2 or more, and pages over companies", async () => {
    serveStacks(() => stackedPage([mercado(3), acme()], { total: 64, stackTotal: 25, hasMore: true }));
    renderView();

    const list = await screen.findByRole("list", { name: "Your jobs" });
    await waitFor(() => expect(within(list).getAllByRole("article")).toHaveLength(2));
    const stacked = within(list).getByRole("article", { name: "Mercado Libre job 1" });
    expect(within(stacked).getByRole("group", { name: "1 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
    const single = within(list).getByRole("article", { name: "Acme job 1" });
    expect(within(single).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument();
    expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "found", page: 1, stack: true });
    // The pages go over companies; the toolbar still counts jobs.
    expect(screen.getByText("Showing 1 to 20 of 25 companies")).toBeInTheDocument();
    expect(screen.getByText("64 jobs")).toBeInTheDocument();
  });

  it("renders today's flat cards when the page has no stacks (the Saved tab)", async () => {
    const saved = companyJobs(1, "Mercado Libre", 1, 2).map((item) => ({
      ...item,
      state: makeState({ savedAt: FOUND_AT }),
    }));
    api.getFeed.mockImplementation(async (query) =>
      query?.view === "saved" ? makeFeed(saved, { total: 45 }) : makeFeed([])
    );
    renderView("view=saved");

    expect(await screen.findByRole("article", { name: "Mercado Libre job 1" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument();
    expect(api.getFeed).toHaveBeenLastCalledWith({ view: "saved", sort: "found", page: 1 });
    expect(screen.getByText("Showing 1 to 20 of 45 jobs")).toBeInTheDocument();
  });

  it("flips without marking jobs seen, and keeps the shown job through a revalidation", async () => {
    const stack = mercado(3);
    let page = stackedPage([stack]);
    serveStacks(() => page);
    api.savePosting.mockResolvedValue({ postingId: stack.jobs[1].postingId, state: makeState({ savedAt: FOUND_AT }) });
    renderView();

    await screen.findByRole("group", { name: "1 of 3 jobs at Mercado Libre" });
    fireEvent.click(nextAt("Mercado Libre"));
    const card = screen.getByRole("article", { name: "Mercado Libre job 2" });
    expect(within(card).getByRole("group", { name: "2 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
    expect(api.markSeen).not.toHaveBeenCalled();

    // The revalidation after a save puts job 2 first (its score landed under Best match, say): it stays shown.
    page = stackedPage([{ ...stack, jobs: [stack.jobs[1], stack.jobs[0], stack.jobs[2]] }]);
    fireEvent.click(within(card).getByRole("button", { name: "Save job" }));
    await waitFor(() => expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 3 jobs at Mercado Libre"));
    expect(screen.getByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
  });

  it("hiding the shown job shows the next one, moves focus to its Hide button and updates both totals; Undo keeps it shown", async () => {
    const stack = mercado(3);
    let page = stackedPage([stack, acme()]);
    serveStacks(() => page);
    api.hidePosting.mockImplementation(async (postingId) => {
      page = stackedPage([{ ...stack, jobs: stack.jobs.slice(1) }, acme()]);
      return { postingId, state: hiddenState() };
    });
    api.unhidePosting.mockImplementation(async (postingId) => {
      page = stackedPage([stack, acme()]);
      return { postingId, state: makeState() };
    });
    renderView();

    const first = await screen.findByRole("article", { name: "Mercado Libre job 1" });
    expect(screen.getByText("4 jobs")).toBeInTheDocument();
    fireEvent.click(within(first).getByRole("button", { name: "Not interested" }));

    const next = await screen.findByRole("article", { name: "Mercado Libre job 2" });
    await waitFor(() => expect(within(next).getByRole("button", { name: "Not interested" })).toHaveFocus());
    expect(within(next).getByRole("group", { name: "1 of 2 jobs at Mercado Libre" })).toBeInTheDocument();
    expect(screen.getByText("3 jobs")).toBeInTheDocument();
    expect(api.hidePosting).toHaveBeenCalledWith(stack.jobs[0].postingId);

    // The job comes back with the revalidation, at its place: the stack keeps showing job 2.
    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => expect(barOf("Mercado Libre")).toHaveAccessibleName("2 of 3 jobs at Mercado Libre"));
    expect(screen.getByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
    expect(screen.getByText("4 jobs")).toBeInTheDocument();
  });

  it("a stack down to one job renders a plain card in the same cell", async () => {
    const stack = mercado(2);
    let page = stackedPage([stack]);
    serveStacks(() => page);
    api.hidePosting.mockImplementation(async (postingId) => {
      page = stackedPage([{ ...stack, jobs: stack.jobs.slice(1) }]);
      return { postingId, state: hiddenState() };
    });
    renderView();

    const first = await screen.findByRole("article", { name: "Mercado Libre job 1" });
    const cell = first.closest("li");
    fireEvent.click(within(first).getByRole("button", { name: "Not interested" }));

    const second = await screen.findByRole("article", { name: "Mercado Libre job 2" });
    await waitFor(() => expect(screen.queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument());
    expect(second.closest("li")).toBe(cell);
    await waitFor(() => expect(within(second).getByRole("button", { name: "Not interested" })).toHaveFocus());
  });

  it("hiding a company's only job moves focus to the first control of the next card", async () => {
    let page = stackedPage([acme(), mercado(3)]);
    serveStacks(() => page);
    api.hidePosting.mockImplementation(async (postingId) => {
      page = stackedPage([mercado(3)]);
      return { postingId, state: hiddenState() };
    });
    renderView();

    const single = await screen.findByRole("article", { name: "Acme job 1" });
    fireEvent.click(within(single).getByRole("button", { name: "Not interested" }));

    await waitFor(() => expect(screen.queryByRole("article", { name: "Acme job 1" })).not.toBeInTheDocument());
    // At the first job ‹ is disabled: › is the first control of the Mercado Libre card.
    await waitFor(() => expect(nextAt("Mercado Libre")).toHaveFocus());
  });

  describe("a stack a job left keeps its place on the page", () => {
    const ml = companyJobs(1, "Mercado Libre", 1, 3);
    const [acme1] = companyJobs(2, "Acme", 1, 1);
    const [globex1] = companyJobs(3, "Globex", 1, 1);

    interface RankedOptions {
      limit?: number;
      batchGate?: Promise<void>;
      hold?: (query: FeedQuery) => Promise<void> | undefined;
    }

    /**
     * The server, ranking as the real one does: `ranked` is every job of the
     * list in feed order, and a stack sits where its best job not hidden nor
     * applied to ranks, `limit` stacks a page, each holding its first 5 jobs.
     * Its counts say how many jobs are hidden and applied to, so the Hidden
     * and Applied tabs show when a page read again has landed. A stack's
     * batch waits for `batchGate`, and a page for what `hold` gives for its
     * query.
     */
    const serveRanked = (ranked: FeedItem[], { limit = 20, batchGate, hold }: RankedOptions = {}) => {
      const hidden = new Set<string>();
      const applied = new Set<string>();
      const stacks = () => {
        const byKey = new Map<string, StackFixture>();
        for (const item of ranked.filter((job) => !hidden.has(job.postingId) && !applied.has(job.postingId))) {
          const key = item.job.company.toLowerCase();
          const stack = byKey.get(key) ?? { key, company: item.job.company, jobs: [] };
          stack.jobs.push(item);
          byKey.set(key, stack);
        }
        return Array.from(byKey.values());
      };
      api.getFeed.mockImplementation(async (query) => {
        if (query?.stackKey !== undefined) {
          await batchGate;
          return stackBatch(stacks().find((stack) => stack.key === query.stackKey)?.jobs ?? [], query.page ?? 1);
        }
        if (!query?.stack) return makeFeed([]);
        await hold?.(query);
        const all = stacks();
        const page = query.page ?? 1;
        return stackedPage(all.slice((page - 1) * limit, page * limit), {
          total: all.reduce((sum, stack) => sum + stack.jobs.length, 0),
          stackTotal: all.length,
          page,
          limit,
          hasMore: page * limit < all.length,
          counts: { new: 0, saved: 0, applied: applied.size, hidden: hidden.size },
        });
      });
      api.hidePosting.mockImplementation(async (postingId) => {
        hidden.add(postingId);
        return { postingId, state: hiddenState() };
      });
      api.unhidePosting.mockImplementation(async (postingId) => {
        hidden.delete(postingId);
        return { postingId, state: makeState() };
      });
      api.markApplied.mockImplementation(async (postingId) => {
        applied.add(postingId);
        return { postingId, state: makeState({ appliedAt: FOUND_AT }) };
      });
      // A new application marks its posting applied, as the server does.
      mockCreateApplication.mockImplementation(async (request) => {
        applied.add(request.posting_id as string);
        return recordedApplication();
      });
    };
    /** Mercado Libre's job 2 ranks below Acme: with its job 1 hidden, the server puts it after Acme. */
    const nextBelowAcme = () => serveRanked([ml[0], acme1, ml[1], ml[2]]);
    /** Two companies a page, and Mercado Libre's job 2 ranks last: with its job 1 hidden, it is on page 2. */
    const nextOnPage2 = (options: Omit<RankedOptions, "limit"> = {}) =>
      serveRanked([ml[0], acme1, globex1, ml[1], ml[2]], { limit: 2, ...options });

    /** The titles of the list's cards, in their order. */
    const cardTitles = () =>
      within(screen.getByRole("list", { name: "Your jobs" }))
        .getAllByRole("article")
        .map((card) => document.getElementById(card.getAttribute("aria-labelledby") ?? "")?.textContent);
    const hideButton = (title: string) =>
      within(screen.getByRole("article", { name: title })).getByRole("button", { name: "Not interested" });

    /** Hides Mercado Libre's job 1 from its card and waits for the page read again. */
    const hideFirstJob = async () => {
      await screen.findByRole("article", { name: "Mercado Libre job 1" });
      fireEvent.click(hideButton("Mercado Libre job 1"));
      await waitFor(() => expect(hideButton("Mercado Libre job 2")).toHaveFocus());
      await screen.findByRole("tab", { name: "Hidden (1)" });
    };

    it("stays in its cell on its next job when the server now ranks it below another stack", async () => {
      nextBelowAcme();
      renderView();

      await screen.findByRole("article", { name: "Mercado Libre job 1" });
      expect(cardTitles()).toEqual(["Mercado Libre job 1", "Acme job 1"]);
      await hideFirstJob();

      // The page read again puts Mercado Libre after Acme: it stays first, focus where it was.
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1"]);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 2 jobs at Mercado Libre");
      expect(hideButton("Mercado Libre job 2")).toHaveFocus();
      // Still on the page, it needs no batch.
      expect(batchCalls()).toHaveLength(0);
    });

    it("stays in its cell when the server now ranks it on a later page, and its next hide shows the job after", async () => {
      const batch = deferred<void>();
      nextOnPage2({ batchGate: batch.promise });
      // The save stays on its way: only the patch can mark the job saved.
      api.savePosting.mockReturnValueOnce(new Promise(() => undefined));
      renderView();

      await screen.findByRole("article", { name: "Mercado Libre job 1" });
      expect(cardTitles()).toEqual(["Mercado Libre job 1", "Acme job 1"]);
      await hideFirstJob();

      // The page read again holds Acme and Globex: Mercado Libre stays first, on the jobs it had.
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1", "Globex job 1"]);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 2 jobs at Mercado Libre");
      expect(hideButton("Mercado Libre job 2")).toHaveFocus();

      // Its jobs come from its first batch, asked at once and seeded with them meanwhile: a feed page, which
      // the patches reach before the server answers.
      await waitFor(() =>
        expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "found", page: 1, limit: 20, stackKey: "mercado libre" })
      );
      const second = screen.getByRole("article", { name: "Mercado Libre job 2" });
      fireEvent.click(within(second).getByRole("button", { name: "Save job" }));
      expect(await within(second).findByText("Saved")).toBeInTheDocument();
      await act(async () => batch.resolve());
      expect(within(screen.getByRole("article", { name: "Mercado Libre job 2" })).getByText("Saved")).toBeInTheDocument();

      fireEvent.click(hideButton("Mercado Libre job 2"));
      await waitFor(() => expect(hideButton("Mercado Libre job 3")).toHaveFocus());
      await screen.findByRole("tab", { name: "Hidden (2)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 3", "Acme job 1", "Globex job 1"]);
      expect(screen.queryByRole("group", { name: /jobs at Mercado Libre$/ })).not.toBeInTheDocument();
      expect(api.hidePosting).toHaveBeenLastCalledWith(ml[1].postingId);
      expect(batchCalls()).toHaveLength(2);
    });

    it.each([
      ["below another stack", nextBelowAcme],
      ["on a later page", () => nextOnPage2()],
    ])("Undo keeps it in its cell on the job it shows, its next job ranked %s", async (_where, serve) => {
      serve();
      renderView();

      await hideFirstJob();
      expect(cardTitles()[0]).toBe("Mercado Libre job 2");

      // Job 1 is back, and so is Mercado Libre's place in the server's order: it shows job 2 still.
      fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
      await screen.findByRole("tab", { name: "Hidden (0)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1"]);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("2 of 3 jobs at Mercado Libre");
    });

    it.each([
      [
        "another sort, and back,",
        "",
        async () => {
          fireEvent.click(screen.getByRole("button", { name: "Sort: Recently found" }));
          fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently posted" }));
          await waitFor(() =>
            expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "posted", page: 1, stack: true })
          );
          await waitFor(() => expect(cardTitles()).toEqual(["Acme job 1", "Globex job 1"]));
          fireEvent.click(screen.getByRole("button", { name: "Sort: Recently posted" }));
          fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently found" }));
        },
      ],
      ["another filter", "remote=true", async () => fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }))],
      [
        "page 2, and back,",
        "",
        async () => {
          fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
          await waitFor(() => expect(cardTitles()).toEqual(["Mercado Libre job 2"]));
          fireEvent.click(screen.getByRole("button", { name: "Go to page 1" }));
        },
      ],
    ])("%s ends its place: the server's order shows", async (_change, search, change) => {
      nextOnPage2();
      renderView(search);

      await hideFirstJob();
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1", "Globex job 1"]);

      await change();
      await waitFor(() => expect(cardTitles()).toEqual(["Acme job 1", "Globex job 1"]));
      expect(mockCurrentSearch()).toBe("");
    });

    it("goes once its last job is hidden, pinned or not", async () => {
      serveRanked([acme1, ml[0], globex1, ml[1]]);
      renderView();

      const acme = await screen.findByRole("article", { name: "Acme job 1" });
      expect(cardTitles()).toEqual(["Acme job 1", "Mercado Libre job 1", "Globex job 1"]);
      fireEvent.click(within(acme).getByRole("button", { name: "Not interested" }));
      await screen.findByRole("tab", { name: "Hidden (1)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 1", "Globex job 1"]);

      // Mercado Libre keeps its cell on its job 2, which ranks after Globex, then goes with it.
      fireEvent.click(hideButton("Mercado Libre job 1"));
      await screen.findByRole("tab", { name: "Hidden (2)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Globex job 1"]);
      fireEvent.click(hideButton("Mercado Libre job 2"));
      await screen.findByRole("tab", { name: "Hidden (3)" });
      expect(cardTitles()).toEqual(["Globex job 1"]);
    });

    it("keeps two pinned stacks in their order, before the stacks after them, when a stack before them leaves", async () => {
      const [initech1] = companyJobs(4, "Initech", 1, 1);
      const acme = companyJobs(2, "Acme", 1, 2);
      const [hooli1] = companyJobs(5, "Hooli", 1, 1);
      // Mercado Libre's and Acme's jobs 2 rank last.
      serveRanked([initech1, ml[0], acme[0], globex1, hooli1, ml[1], acme[1]]);
      renderView();

      await screen.findByRole("article", { name: "Initech job 1" });
      expect(cardTitles()).toEqual(["Initech job 1", "Mercado Libre job 1", "Acme job 1", "Globex job 1", "Hooli job 1"]);
      fireEvent.click(hideButton("Mercado Libre job 1"));
      await screen.findByRole("tab", { name: "Hidden (1)" });
      fireEvent.click(hideButton("Acme job 1"));
      await screen.findByRole("tab", { name: "Hidden (2)" });
      expect(cardTitles()).toEqual(["Initech job 1", "Mercado Libre job 2", "Acme job 2", "Globex job 1", "Hooli job 1"]);

      // Initech, before both, goes: they move up together, and Globex stays after them.
      fireEvent.click(hideButton("Initech job 1"));
      await screen.findByRole("tab", { name: "Hidden (3)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 2", "Globex job 1", "Hooli job 1"]);
    });

    it("keeps its cell when its first job is marked applied from its card", async () => {
      nextBelowAcme();
      renderView();

      const first = await screen.findByRole("article", { name: "Mercado Libre job 1" });
      fireEvent.click(within(first).getByRole("button", { name: "Mark as applied" }));
      fireEvent.click(await within(first).findByRole("button", { name: "Yes, I applied" }));
      await waitFor(() =>
        expect(
          within(screen.getByRole("article", { name: "Mercado Libre job 2" })).getByRole("button", { name: "Mark as applied" })
        ).toHaveFocus()
      );
      expect(mockCreateApplication).toHaveBeenCalledWith(expect.objectContaining({ posting_id: ml[0].postingId }));

      // The page read again puts Mercado Libre after Acme: it stays first.
      await screen.findByRole("tab", { name: "Applied (1)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1"]);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 2 jobs at Mercado Libre");
    });

    it("keeps the page as it is, its pinned stack included, while page 2 loads", async () => {
      const secondPage = deferred<void>();
      nextOnPage2({ hold: (query) => (query.page === 2 ? secondPage.promise : undefined) });
      renderView();

      await hideFirstJob();
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1", "Globex job 1"]);

      fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
      await waitFor(() => expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "found", page: 2, stack: true }));
      // Page 1 stays on screen until page 2 comes, and nothing on it moves meanwhile.
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1", "Globex job 1"]);

      await act(async () => secondPage.resolve());
      await waitFor(() => expect(cardTitles()).toEqual(["Mercado Libre job 2"]));
      expect(screen.getByText("Showing 3 to 3 of 3 companies")).toBeInTheDocument();
    });

    it("pins nothing from the previous list's page, kept on screen while another sort loads", async () => {
      const posted = deferred<void>();
      nextOnPage2({ hold: (query) => (query.sort === "posted" ? posted.promise : undefined) });
      renderView();

      await screen.findByRole("article", { name: "Mercado Libre job 1" });
      fireEvent.click(screen.getByRole("button", { name: "Sort: Recently found" }));
      fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently posted" }));
      await waitFor(() => expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "posted", page: 1, stack: true }));
      // The "Recently found" page is still on screen: its card hides as any, showing the next job.
      const first = await screen.findByRole("article", { name: "Mercado Libre job 1" });
      fireEvent.click(await within(first).findByRole("button", { name: "Not interested" }));
      expect(await screen.findByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      await waitFor(() => expect(api.hidePosting).toHaveBeenCalledWith(ml[0].postingId));

      // The "Recently posted" page comes in the server's order: Mercado Libre is on its page 2.
      await act(async () => posted.resolve());
      await screen.findByRole("tab", { name: "Hidden (1)" });
      expect(cardTitles()).toEqual(["Acme job 1", "Globex job 1"]);
    });
  });

  describe("loading the rest of a stack", () => {
    it("asks for the next 20 with stackKey and no stack at the second-to-last loaded job, merged without duplicates", async () => {
      const stack = mercado(58);
      serveStacks(
        () => stackedPage([stack]),
        async (query) => stackBatch(stack.jobs, query.page ?? 1)
      );
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      fireEvent.click(next);
      fireEvent.click(next);
      expect(batchCalls()).toHaveLength(0);
      // Job 4 of the 5 loaded: the next batch is asked for.
      fireEvent.click(next);
      await waitFor(() =>
        expect(api.getFeed).toHaveBeenCalledWith({
          view: "all",
          sort: "found",
          page: 1,
          limit: 20,
          stackKey: "mercado libre",
        })
      );
      fireEvent.click(next);
      await waitFor(() => expect(next).not.toHaveAttribute("aria-busy"));
      fireEvent.click(next);
      fireEvent.click(next);
      // Job 7, past the first batch the page held; the batch's first 5 jobs are not shown twice.
      expect(screen.getByRole("article", { name: "Mercado Libre job 7" })).toBeInTheDocument();
      expect(barOf("Mercado Libre")).toHaveAccessibleName("7 of 58 jobs at Mercado Libre");
      expect(batchCalls()).toHaveLength(1);
    });

    it("waits on › with a spinner while the next job loads, then moves to it", async () => {
      const stack = mercado(58);
      const batch = deferred<FeedResponse>();
      serveStacks(() => stackedPage([stack]), () => batch.promise);
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("5 of 58 jobs at Mercado Libre");
      await waitFor(() => expect(within(next).getByRole("progressbar")).toBeInTheDocument());

      fireEvent.click(next);
      expect(screen.getByRole("article", { name: "Mercado Libre job 5" })).toBeInTheDocument();
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));
      expect(await screen.findByRole("article", { name: "Mercado Libre job 6" })).toBeInTheDocument();
      expect(within(next).queryByRole("progressbar")).not.toBeInTheDocument();
    });

    it("a scoring run's progress refreshes the page but not the stacks' loaded batches", async () => {
      jest.useFakeTimers();
      const stack = mercado(58);
      serveStacks(
        () => stackedPage([stack]),
        async (query) => stackBatch(stack.jobs, query.page ?? 1)
      );
      api.getActiveMatchRun.mockResolvedValue(active(makeMatchRun({ scored: 1 })));
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      expect(await screen.findByText("Scoring 1 of 3")).toBeInTheDocument();
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      await waitFor(() => expect(batchCalls()).toHaveLength(1));
      await waitFor(() => expect(next).not.toHaveAttribute("aria-busy"));
      const pageCalls = () => api.getFeed.mock.calls.filter(([query]) => query?.stack).length;
      const pages = pageCalls();

      api.getActiveMatchRun.mockResolvedValue(active(makeMatchRun({ scored: 2 })));
      await advance(RUN_POLL_INTERVAL_MS);
      expect(await screen.findByText("Scoring 2 of 3")).toBeInTheDocument();
      await waitFor(() => expect(pageCalls()).toBeGreaterThan(pages));
      expect(batchCalls()).toHaveLength(1);
    });

    it("drops a card's waiting › press when a modal opens over the list before the next jobs come", async () => {
      const stack = mercado(58);
      const batch = deferred<FeedResponse>();
      serveStacks(() => stackedPage([stack]), () => batch.promise);
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      // Job 5, the last loaded: › waits for the batch.
      fireEvent.click(next);
      expect(next).toHaveAttribute("aria-busy", "true");

      // A modal (here Save search) hides the list; the jobs come meanwhile: nothing moves under it.
      fireEvent.click(screen.getByRole("button", { name: "Save search" }));
      const saving = await screen.findByRole("dialog", { name: "Save this search" });
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));
      fireEvent.keyDown(saving, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);

      expect(barOf("Mercado Libre")).toHaveAccessibleName("5 of 58 jobs at Mercado Libre");
      // The press was dropped, not kept: a new one moves at once.
      fireEvent.click(nextAt("Mercado Libre"));
      expect(barOf("Mercado Libre")).toHaveAccessibleName("6 of 58 jobs at Mercado Libre");
    });

    it("hiding every held job of a stack in a row keeps the stack on the jobs its batch loaded", async () => {
      const stack = mercado(58);
      serveStacks(
        () => stackedPage([stack]),
        async (query) => stackBatch(stack.jobs, query.page ?? 1)
      );
      // The hides stay on their way: no revalidation refills the page meanwhile.
      api.hidePosting.mockReturnValue(new Promise(() => undefined));
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 3; press += 1) fireEvent.click(next);
      await waitFor(() => expect(batchCalls()).toHaveLength(1));
      fireEvent.click(next);
      await waitFor(() => expect(next).not.toHaveAttribute("aria-busy"));
      const previous = screen.getByRole("button", { name: "Previous job at Mercado Libre" });
      for (let press = 0; press < 4; press += 1) fireEvent.click(previous);
      expect(screen.getByRole("article", { name: "Mercado Libre job 1" })).toBeInTheDocument();

      for (let n = 1; n <= 5; n += 1) {
        const card = screen.getByRole("article", { name: `Mercado Libre job ${n}` });
        fireEvent.click(within(card).getByRole("button", { name: "Not interested" }));
        expect(await screen.findByRole("article", { name: `Mercado Libre job ${n + 1}` })).toBeInTheDocument();
      }
      // The page held only jobs 1 to 5: the stack stays, on job 6 from its batch.
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 53 jobs at Mercado Libre");
    });

    it("hiding the shown job while › waits leaves the stack where it is when the batch lands", async () => {
      const stack = mercado(58);
      const fifth = stack.jobs[4].postingId;
      const batch = deferred<FeedResponse>();
      let page = stackedPage([stack]);
      serveStacks(() => page, () => batch.promise);
      api.hidePosting.mockImplementation(async (postingId) => {
        page = stackedPage([{ ...stack, jobs: stack.jobs.filter((item) => item.postingId !== postingId) }]);
        return { postingId, state: hiddenState() };
      });
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      // Job 5, the last loaded: › waits for the batch.
      fireEvent.click(next);
      expect(next).toHaveAttribute("aria-busy", "true");

      const card = screen.getByRole("article", { name: "Mercado Libre job 5" });
      fireEvent.click(within(card).getByRole("button", { name: "Not interested" }));
      expect(await screen.findByRole("article", { name: "Mercado Libre job 4" })).toBeInTheDocument();
      const hideButton = () =>
        within(screen.getByRole("article", { name: "Mercado Libre job 4" })).getByRole("button", { name: "Not interested" });
      await waitFor(() => expect(hideButton()).toHaveFocus());
      expect(api.hidePosting).toHaveBeenCalledWith(fifth);

      await act(async () =>
        batch.resolve(stackBatch(stack.jobs.filter((item) => item.postingId !== fifth), 1))
      );
      expect(screen.getByRole("article", { name: "Mercado Libre job 4" })).toBeInTheDocument();
      expect(barOf("Mercado Libre")).toHaveAccessibleName("4 of 57 jobs at Mercado Libre");
      expect(hideButton()).toHaveFocus();
    });

    it("says a failed load in the bar, and › tries again", async () => {
      const stack = mercado(58);
      let fail = true;
      serveStacks(
        () => stackedPage([stack]),
        async (query) => {
          if (fail) throw apiError(500, "boom");
          return stackBatch(stack.jobs, query.page ?? 1);
        }
      );
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      expect(await within(barOf("Mercado Libre")).findByRole("alert")).toHaveTextContent(
        "Could not load more jobs from Mercado Libre."
      );
      expect(batchCalls()).toHaveLength(1);
      expect(next).toBeEnabled();
      expect(within(next).queryByRole("progressbar")).not.toBeInTheDocument();

      fail = false;
      fireEvent.click(next);
      await waitFor(() => expect(batchCalls()).toHaveLength(2));
      expect(await screen.findByRole("article", { name: "Mercado Libre job 6" })).toBeInTheDocument();
      expect(within(barOf("Mercado Libre")).queryByRole("alert")).not.toBeInTheDocument();
    });

    it("a job hidden from a loaded batch leaves the stack", async () => {
      const stack = mercado(58);
      const hidden = new Set<string>();
      const shown = () => stack.jobs.filter((item) => !hidden.has(item.postingId));
      serveStacks(
        () => stackedPage([{ ...stack, jobs: shown() }]),
        async (query) => stackBatch(shown(), query.page ?? 1)
      );
      api.hidePosting.mockImplementation(async (postingId) => {
        hidden.add(postingId);
        return { postingId, state: hiddenState() };
      });
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      await waitFor(() => expect(next).not.toHaveAttribute("aria-busy"));
      fireEvent.click(next);
      fireEvent.click(next);
      const seventh = screen.getByRole("article", { name: "Mercado Libre job 7" });

      fireEvent.click(within(seventh).getByRole("button", { name: "Not interested" }));
      const eighth = await screen.findByRole("article", { name: "Mercado Libre job 8" });
      expect(within(eighth).getByRole("group", { name: "7 of 57 jobs at Mercado Libre" })).toBeInTheDocument();
      await waitFor(() => expect(within(eighth).getByRole("button", { name: "Not interested" })).toHaveFocus());
      expect(api.hidePosting).toHaveBeenCalledWith(stack.jobs[6].postingId);
      // Back to job 6, then forward: job 7 is gone.
      fireEvent.click(screen.getByRole("button", { name: "Previous job at Mercado Libre" }));
      expect(screen.getByRole("article", { name: "Mercado Libre job 6" })).toBeInTheDocument();
      fireEvent.click(next);
      expect(screen.getByRole("article", { name: "Mercado Libre job 8" })).toBeInTheDocument();
    });
  });

  describe("the job drawer of a stacked job", () => {
    /** Answers the detail of any posting of these stacks. */
    const serveDetails = (...stacks: StackFixture[]) =>
      api.getPosting.mockImplementation(async (postingId) => {
        const found = stacks.flatMap((stack) => stack.jobs).find((item) => item.postingId === postingId);
        if (!found) throw apiError(404, { code: "JOB_NOT_FOUND", message: "gone" });
        return found;
      });

    /** Opens the drawer from the card that shows `title`. */
    const openFromCard = async (title: string) => {
      const card = await screen.findByRole("article", { name: title });
      fireEvent.click(within(card).getByRole("button", { name: title }));
      return screen.findByRole("dialog", { name: title });
    };

    const drawerBar = (drawer: HTMLElement) => within(drawer).getByRole("group", { name: /jobs at Mercado Libre$/ });
    const drawerNext = (drawer: HTMLElement) => within(drawer).getByRole("button", { name: "Next job at Mercado Libre" });
    const drawerPrevious = (drawer: HTMLElement) =>
      within(drawer).getByRole("button", { name: "Previous job at Mercado Libre" });
    const shownDrawer = () => screen.getByRole("dialog");

    it("focuses the details that scroll when it opens, so the keys scroll them, and gives focus back on close", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const card = await screen.findByRole("article", { name: "Mercado Libre job 1" });
      const title = within(card).getByRole("button", { name: "Mercado Libre job 1" });
      title.focus();
      fireEvent.click(title);
      const drawer = await screen.findByRole("dialog", { name: "Mercado Libre job 1" }, AFTER_DIALOG);
      const details = within(drawer).getByRole("region", { name: "Mercado Libre job 1" });
      // The area under the stack bar that scrolls, reachable with Tab too; not the paper, which no longer scrolls.
      expect(details).toBe(drawer.lastElementChild);
      expect(details).toHaveAttribute("tabindex", "0");
      await waitFor(() => expect(details).toHaveFocus());

      fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
      await waitFor(() => expect(title).toHaveFocus());
    });

    it("focuses the details again when it reopens while it still slides out", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      await waitFor(() => expect(within(drawer).getByRole("region", { name: "Mercado Libre job 1" })).toHaveFocus());
      fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
      // Before the slide-out ends (its content is still there), the same card opens it again; focus
      // is back on that card's title by then, as after any close.
      const card = screen.getByRole("article", { name: "Mercado Libre job 1", hidden: true });
      const title = within(card).getByRole("button", { name: "Mercado Libre job 1", hidden: true });
      act(() => title.focus());
      fireEvent.click(title);

      const reopened = await screen.findByRole("dialog", { name: "Mercado Libre job 1" });
      expect(reopened).toBe(drawer);
      await waitFor(() => expect(within(reopened).getByRole("region", { name: "Mercado Libre job 1" })).toHaveFocus());
    });

    it("shows the stack bar at the top of the drawer only for a job in a stack of 2 or more", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack, acme()]));
      serveDetails(stack, acme());
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(within(drawer).getByRole("group", { name: "1 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
      // A fixed row under the header, above the details that scroll.
      expect(drawer.children[1]).toContainElement(drawerBar(drawer));
      const bar = drawerBar(drawer);
      const details = within(drawer).getByRole("region", { name: "Mercado Libre job 1" });
      expect(within(drawer).getByRole("heading", { name: "Mercado Libre job 1" }).compareDocumentPosition(bar) &
        Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(bar.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(details).not.toContainElement(bar);

      fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
      const single = await openFromCard("Acme job 1");
      expect(within(single).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument();
    });

    it("› and ‹ open the neighbour in place of the history entry, mark it seen and move the card's shown job", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(stack.jobs[0].postingId));
      const next = drawerNext(drawer);
      next.focus();
      fireEvent.click(next);

      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      expect(mockRouter.replace).toHaveBeenLastCalledWith(`${PATH}?job=${stack.jobs[1].postingId}`, { scroll: false });
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("2 of 3 jobs at Mercado Libre");
      // The bar stays mounted from job to job: focus stays on the arrow pressed.
      expect(drawerNext(shownDrawer())).toBe(next);
      expect(next).toHaveFocus();
      await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(stack.jobs[1].postingId));

      // ‹ back to job 1, in place of the entry too; then › again.
      fireEvent.click(drawerPrevious(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 1" })).toBeInTheDocument();
      expect(mockRouter.replace).toHaveBeenLastCalledWith(`${PATH}?job=${stack.jobs[0].postingId}`, { scroll: false });
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");
      fireEvent.click(drawerNext(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      expect(mockRouter.replace).toHaveBeenCalledTimes(3);
      expect(mockRouter.push).toHaveBeenCalledTimes(1);

      // Back closes the drawer; the card shows the job the user ended on.
      fireEvent.click(within(shownDrawer()).getByRole("button", { name: "Close job details" }));
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("2 of 3 jobs at Mercado Libre");
      expect(screen.getByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
    });

    it("stops at the ends with focus on the other arrow, moves with the keys and says the job it moved to", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(drawerPrevious(drawer)).toBeDisabled();
      const region = drawerBar(drawer).querySelector("[aria-live='polite']") as HTMLElement;
      expect(region).toHaveTextContent(/^$/);

      drawerNext(drawer).focus();
      fireEvent.keyDown(drawerBar(drawer), { key: "ArrowRight" });
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      await waitFor(() => expect(region).toHaveTextContent("Job 2 of 3: Mercado Libre job 2"));
      // With a modifier the keys are the browser's.
      expect(fireEvent.keyDown(drawerBar(shownDrawer()), { key: "ArrowRight", altKey: true })).toBe(true);
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();

      fireEvent.keyDown(drawerBar(shownDrawer()), { key: "ArrowRight" });
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 3" })).toBeInTheDocument();
      await waitFor(() => expect(drawerNext(shownDrawer())).toBeDisabled());
      expect(drawerPrevious(shownDrawer())).toHaveFocus();
      await waitFor(() => expect(region).toHaveTextContent("Job 3 of 3: Mercado Libre job 3"));

      fireEvent.keyDown(drawerBar(shownDrawer()), { key: "ArrowLeft" });
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
    });

    it("keeps its bar, inert, while it slides out on close", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      const bar = drawerBar(drawer);
      expect(bar.closest("[inert]")).toBeNull();
      fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));

      // Still there (the content does not jump up), but nothing in it can move the drawer any more.
      expect(bar).toBeInTheDocument();
      expect(bar.closest("[inert]")).not.toBeNull();
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
    });

    it("scrolls the details back to the top on each move", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      // The details scroll in the drawer's last area, under the bar.
      const area = drawer.lastElementChild as HTMLElement;
      expect(area).toBe(within(drawer).getByRole("region", { name: "Mercado Libre job 1" }));
      let top = 480;
      Object.defineProperty(area, "scrollTop", {
        configurable: true,
        get: () => top,
        set: (value: number) => {
          top = value;
        },
      });

      fireEvent.click(drawerNext(drawer));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      expect(top).toBe(0);
    });

    it("waits past the loaded jobs with the spinner, then shows the next job; a failure says so and › tries again", async () => {
      const stack = mercado(58);
      let fail = true;
      const batch = deferred<FeedResponse>();
      serveStacks(
        () => stackedPage([stack]),
        async (query) => {
          if (fail) throw apiError(500, "boom");
          await batch.promise;
          return stackBatch(stack.jobs, query.page ?? 1);
        }
      );
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      for (let press = 0; press < 4; press += 1) fireEvent.click(drawerNext(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 5" })).toBeInTheDocument();
      // Job 4 asked for the next batch (through the card's shown job), and it failed.
      expect(await within(drawerBar(shownDrawer())).findByRole("alert")).toHaveTextContent(
        "Could not load more jobs from Mercado Libre."
      );
      expect(drawerNext(shownDrawer())).toBeEnabled();
      expect(drawerNext(shownDrawer())).not.toHaveAttribute("aria-busy");
      // Each job shown in the drawer is marked seen, and that refresh reads the failed batch again too.
      const failedCalls = batchCalls().length;

      fail = false;
      fireEvent.click(drawerNext(shownDrawer()));
      await waitFor(() => expect(batchCalls().length).toBeGreaterThan(failedCalls));
      await waitFor(() => expect(within(drawerNext(shownDrawer())).getByRole("progressbar")).toBeInTheDocument());
      expect(drawerNext(shownDrawer())).toHaveAttribute("aria-busy", "true");
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 5" })).toBe(drawer);

      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 6" })).toBeInTheDocument();
      expect(within(drawerBar(shownDrawer())).queryByRole("alert")).not.toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("6 of 58 jobs at Mercado Libre");
    });

    /** Opens job 1 of a stack of 58 and presses › at job 5, the last loaded: it waits for a batch held open. */
    const waitAtJob5 = async () => {
      const stack = mercado(58);
      const batch = deferred<FeedResponse>();
      serveStacks(() => stackedPage([stack]), () => batch.promise);
      serveDetails(stack);
      renderView();

      await openFromCard("Mercado Libre job 1");
      for (let press = 0; press < 4; press += 1) fireEvent.click(drawerNext(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 5" })).toBeInTheDocument();
      fireEvent.click(drawerNext(shownDrawer()));
      expect(drawerNext(shownDrawer())).toHaveAttribute("aria-busy", "true");
      return { stack, batch };
    };

    it("drops a waiting › press once the drawer shows another job some other way", async () => {
      const { stack, batch } = await waitAtJob5();

      // Another job comes into the drawer from the URL (e.g. the history), not from the bar.
      act(() => {
        mockRouter.replace(`${PATH}?job=${stack.jobs[2].postingId}`);
      });
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 3" })).toBeInTheDocument();
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 3" })).toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("3 of 58 jobs at Mercado Libre");
      expect(mockCurrentSearch()).toBe(`job=${stack.jobs[2].postingId}`);
    });

    it("drops a waiting › press when the drawer closes: the next jobs never open it again", async () => {
      const { stack, batch } = await waitAtJob5();
      const replaces = mockRouter.replace.mock.calls.length;

      fireEvent.click(within(shownDrawer()).getByRole("button", { name: "Close job details" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
      expect(mockRouter.replace).toHaveBeenCalledTimes(replaces);
      expect(mockCurrentSearch()).toBe("");
    });

    it("follows quick presses while the router shows them late, and keeps a question opened meanwhile", async () => {
      const stack = mercado(4);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();
      await openFromCard("Mercado Libre job 1");

      // From here on the router commits each replace only when told (a navigation waiting for the server).
      const late: string[] = [];
      mockRouter.replace.mockImplementation((href: string) => {
        late.push(mockSearchOf(href));
      });
      const commitNext = () =>
        act(() => {
          mockHistory[mockHistory.length - 1] = late.shift() as string;
          mockNotify();
        });
      const shows = async (n: number) => {
        expect(await screen.findByRole("dialog", { name: `Mercado Libre job ${n}` })).toBeInTheDocument();
        expect(drawerBar(shownDrawer())).toHaveAccessibleName(`${n} of 4 jobs at Mercado Libre`);
      };

      fireEvent.click(drawerNext(shownDrawer()));
      await shows(2);
      // A second press before the URL shows the first builds on it, and ‹ comes back from there.
      fireEvent.click(drawerNext(shownDrawer()));
      await shows(3);
      fireEvent.click(drawerPrevious(shownDrawer()));
      await shows(2);
      expect(mockCurrentSearch()).toBe(`job=${stack.jobs[0].postingId}`);

      // Apply before the URL caught up: its question is about job 2 and stays.
      fireEvent.click(within(shownDrawer()).getByRole("button", { name: "Apply" }));
      expect(await within(shownDrawer()).findByRole("group", { name: "Did you apply?" })).toBeInTheDocument();
      expect(late).toEqual([2, 3, 2].map((n) => `job=${stack.jobs[n - 1].postingId}`));

      for (const _commit of [2, 3, 2]) {
        commitNext();
        await shows(2);
        expect(within(shownDrawer()).getByRole("group", { name: "Did you apply?" })).toBeInTheDocument();
      }
      expect(mockCurrentSearch()).toBe(`job=${stack.jobs[1].postingId}`);
    });

    it("disables the arrows while the drawer's Did you apply? question is open, and says why", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(drawerNext(drawer)).toBeEnabled();
      fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
      expect(await within(drawer).findByRole("group", { name: "Did you apply?" })).toBeInTheDocument();

      // Focusable, so a keyboard user can reach the reason; it does nothing.
      expect(drawerNext(drawer)).toHaveAttribute("aria-disabled", "true");
      expect(drawerNext(drawer)).toHaveAccessibleDescription('Answer "Did you apply?" first');
      // ‹ is at its end (job 1), disabled outright.
      expect(drawerPrevious(drawer)).toBeDisabled();
      fireEvent.keyDown(drawerBar(drawer), { key: "ArrowRight" });
      fireEvent.click(drawerNext(drawer));
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBeInTheDocument();
      expect(mockRouter.replace).not.toHaveBeenCalled();
      fireEvent.mouseOver(drawerNext(drawer).parentElement as HTMLElement);
      expect(await screen.findByRole("tooltip")).toHaveTextContent('Answer "Did you apply?" first');
    });

    it("never moves the drawer for a waiting › while a dialog is open over it", async () => {
      const stack = mercado(58);
      const batch = deferred<FeedResponse>();
      serveStacks(() => stackedPage([stack]), () => batch.promise);
      serveDetails(stack);
      renderView();

      await openFromCard("Mercado Libre job 1");
      for (let press = 0; press < 4; press += 1) fireEvent.click(drawerNext(shownDrawer()));
      const drawer = await screen.findByRole("dialog", { name: "Mercado Libre job 5" });
      fireEvent.click(drawerNext(drawer));
      expect(drawerNext(drawer)).toHaveAttribute("aria-busy", "true");

      fireEvent.click(within(drawer).getByRole("button", { name: "Replace description" }));
      const dialog = await screen.findByRole("dialog", { name: "Replace the description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), {
        target: { value: "The description from the company's site." },
      });
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));

      // The drawer under the dialog still shows job 5, and the dialog keeps what was typed.
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 5", hidden: true })).toBe(drawer);
      expect(mockRouter.replace).toHaveBeenLastCalledWith(`${PATH}?job=${stack.jobs[4].postingId}`, { scroll: false });
      expect(within(dialog).getByRole("textbox", { name: "Full description" })).toHaveValue(
        "The description from the company's site."
      );
    });

    it("with Hide viewed keeps every job of a stack that left the page once its best job was seen", async () => {
      const stack = mercado(8);
      let moved = false;
      // Job 1 seen, the company sorts by its job 2 now: on a later page.
      serveStacks(() => stackedPage(moved ? [acme()] : [stack, acme()]));
      serveDetails(stack, acme());
      const seenRequest = deferred<void>();
      api.markSeen.mockImplementation(async (postingId) => {
        await seenRequest.promise;
        moved = true;
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      renderView("hideViewed=1");

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(drawerBar(drawer)).toHaveAccessibleName("1 of 8 jobs at Mercado Libre");
      await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(stack.jobs[0].postingId));
      await act(async () => seenRequest.resolve());
      await waitFor(() =>
        expect(screen.queryByRole("article", { name: /Mercado Libre/, hidden: true })).not.toBeInTheDocument()
      );

      // The bar keeps the jobs the page held, unseen ones too: they left the page, not the list.
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("1 of 5 jobs at Mercado Libre");
      fireEvent.click(drawerNext(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("2 of 5 jobs at Mercado Libre");
    });

    it.each([
      ["with Hide viewed", "hideViewed=1"],
      ["without it", ""],
    ])("%s, Not interested then Undo in the drawer brings the job back into its bar", async (_mode, search) => {
      const stack = mercado(3);
      const seen = new Set<string>();
      const hidden = new Set<string>();
      const listed = () =>
        stack.jobs.filter((item) => (!search || !seen.has(item.postingId)) && !hidden.has(item.postingId));
      serveStacks(() => stackedPage([{ ...stack, jobs: listed() }]));
      serveDetails(stack);
      api.markSeen.mockImplementation(async (postingId) => {
        seen.add(postingId);
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      api.hidePosting.mockImplementation(async (postingId) => {
        hidden.add(postingId);
        return { postingId, state: hiddenState() };
      });
      api.unhidePosting.mockImplementation(async (postingId) => {
        hidden.delete(postingId);
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      renderView(search);

      const drawer = await openFromCard("Mercado Libre job 1");
      await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(stack.jobs[0].postingId));
      expect(drawerBar(drawer)).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");
      fireEvent.click(within(drawer).getByRole("button", { name: "Not interested" }));
      await waitFor(() => expect(within(drawer).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument());

      fireEvent.click(await screen.findByRole("button", { name: "Undo", hidden: true }));
      await waitFor(() => expect(api.unhidePosting).toHaveBeenCalledWith(stack.jobs[0].postingId));
      expect(await within(drawer).findByRole("group", { name: "1 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBe(drawer);
    });

    it("with Hide viewed, a job applied to in the drawer leaves its bar like any other", async () => {
      const stack = mercado(3);
      const seen = new Set<string>();
      const applied = new Set<string>();
      const listed = () => stack.jobs.filter((item) => !seen.has(item.postingId) && !applied.has(item.postingId));
      serveStacks(() => stackedPage([{ ...stack, jobs: listed() }]));
      serveDetails(stack);
      api.markSeen.mockImplementation(async (postingId) => {
        seen.add(postingId);
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      mockCreateApplication.mockImplementation(async (request) => {
        applied.add(request.posting_id as string);
        return recordedApplication();
      });
      renderView("hideViewed=1");

      const drawer = await openFromCard("Mercado Libre job 1");
      // Seen, so out of the list, but still in the bar.
      expect(await screen.findByRole("article", { name: "Mercado Libre job 2", hidden: true })).toBeInTheDocument();
      expect(drawerBar(drawer)).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");

      fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
      const panel = await within(drawer).findByRole("group", { name: "Did you apply?" });
      fireEvent.click(await within(panel).findByRole("button", { name: "Yes, I applied" }));
      await waitFor(() =>
        expect(mockCreateApplication).toHaveBeenCalledWith(expect.objectContaining({ posting_id: stack.jobs[0].postingId }))
      );

      // Applied: All lists it no more either, so it leaves the bar.
      await waitFor(() => expect(within(drawer).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument());
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBe(drawer);
    });

    it("with Hide viewed keeps the stack while open: jobs that left only because they were seen stay reachable", async () => {
      const stack = mercado(3);
      const seen = new Set<string>();
      const hidden = new Set<string>();
      // The server leaves out seen jobs (Hide viewed) and hidden ones.
      const listed = () => stack.jobs.filter((item) => !seen.has(item.postingId) && !hidden.has(item.postingId));
      serveStacks(() => stackedPage([{ ...stack, jobs: listed() }]));
      serveDetails(stack);
      api.markSeen.mockImplementation(async (postingId) => {
        seen.add(postingId);
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      api.hidePosting.mockImplementation(async (postingId) => {
        hidden.add(postingId);
        return { postingId, state: hiddenState() };
      });
      renderView("hideViewed=1");

      const drawer = await openFromCard("Mercado Libre job 1");
      // Shown, so seen: the list read again leaves job 1 out (its card shows job 2 now), the drawer's bar stays.
      expect(await screen.findByRole("article", { name: "Mercado Libre job 2", hidden: true })).toBeInTheDocument();
      expect(drawerBar(drawer)).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");

      fireEvent.click(drawerNext(drawer));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      // Job 2 seen too: the list keeps only job 3.
      expect(await screen.findByRole("article", { name: "Mercado Libre job 3", hidden: true })).toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("2 of 3 jobs at Mercado Libre");
      fireEvent.click(drawerPrevious(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 1" })).toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");

      // Hidden is another reason to leave: the bar goes, the drawer keeps the job.
      fireEvent.click(within(shownDrawer()).getByRole("button", { name: "Not interested" }));
      await waitFor(() =>
        expect(within(shownDrawer()).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument()
      );
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBeInTheDocument();
    });

    it("drops the bar when the drawer's job leaves its stack, and keeps showing the job", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      // The hide stays on its way: no revalidation comes meanwhile.
      api.hidePosting.mockReturnValue(new Promise(() => undefined));
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      await within(drawer).findByRole("button", { name: "Not interested" });
      fireEvent.click(within(drawer).getByRole("button", { name: "Not interested" }));

      await waitFor(() => expect(within(drawer).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument());
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBe(drawer);
    });

    it("shows no bar in a flat view (Saved)", async () => {
      const saved = companyJobs(1, "Mercado Libre", 1, 3).map((item) => ({
        ...item,
        state: makeState({ savedAt: FOUND_AT }),
      }));
      api.getFeed.mockImplementation(async (query) => (query?.view === "saved" ? makeFeed(saved) : makeFeed([])));
      api.getPosting.mockResolvedValue(saved[0]);
      renderView("view=saved");

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(within(drawer).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument();
      // Without a bar too, the details that scroll take the focus.
      await waitFor(() => expect(within(drawer).getByRole("region", { name: "Mercado Libre job 1" })).toHaveFocus());
    });
  });

  describe("Score jobs, this page", () => {
    it("scores every unscored job of the page's companies with the filters and sort", async () => {
      const queued = makeMatchRun({ status: "queued", total: 12, estimatedCostCents: 3, startedAt: null, queuePosition: 1 });
      serveStacks(() => stackedPage([mercado(8), acme()]));
      api.estimateMatchRun.mockImplementation(async (selection) =>
        paidEstimate(selection.kind === "stacks" ? 12 : 2, { selectionKind: selection.kind })
      );
      api.startMatchRun.mockResolvedValue(queued);
      renderView("sort=match&remote=true");

      fireEvent.click(await screen.findByRole("button", { name: "Score jobs" }));
      const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
      expect(
        await within(dialog).findByRole("radio", { name: "Unscored jobs on this page (12 from 2 companies)" })
      ).toBeChecked();
      const selection = {
        kind: "stacks",
        stackKeys: ["mercado libre", "acme"],
        filters: { remote: true },
        view: "all",
        sort: "match",
      };
      expect(api.estimateMatchRun).toHaveBeenCalledWith(selection);

      fireEvent.click(await within(dialog).findByRole("button", { name: "Score 12 jobs" }));
      await waitFor(() => expect(api.startMatchRun).toHaveBeenCalledWith(selection, { maxCostCents: 3 }));
    });

    it("still sends the page's ids from a flat view", async () => {
      const saved = [makeItem(POSTING_A, 1, { state: { savedAt: FOUND_AT } })];
      api.getFeed.mockImplementation(async (query) =>
        query?.view === "saved" ? makeFeed(saved, { counts: { new: 0, saved: 1, applied: 0, hidden: 0 } }) : makeFeed([])
      );
      api.estimateMatchRun.mockResolvedValue(paidEstimate(1));
      renderView("view=saved");

      fireEvent.click(await screen.findByRole("button", { name: "Score jobs" }));
      const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
      expect(within(dialog).getByRole("radio", { name: "Unscored jobs on this page (1)" })).toBeChecked();
      await waitFor(() => expect(api.estimateMatchRun).toHaveBeenCalledWith(ids(POSTING_A)));
    });
  });
});

describe("JobsForYouView: the search carried over from the job board", () => {
  const BOARD_SEARCH = "from=board&q=react+developer&q=node&where=AR,CL&sort=posted&remote=true&title=Lead";

  beforeEach(() => {
    // A test above makes the router commit its replaces late: here they land at once again.
    mockRouter.replace.mockImplementation((href: string) => {
      mockHistory[mockHistory.length - 1] = mockSearchOf(href);
      mockNotify();
    });
  });

  it("fills the draft with one save, runs nothing, and leaves the filters and sort in the URL", async () => {
    jest.useFakeTimers();
    api.getSearchDraft.mockResolvedValue(
      makeDraft({ queries: ["Old search"], locations: ["BR"], filters: { hideStale: true }, sort: "found" })
    );
    renderView(BOARD_SEARCH);

    expect(await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).toBeInTheDocument();
    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["react developer", "node"],
      locations: ["AR", "CL"],
      filters: { remote: true, titleIncludes: ["Lead"] },
      sort: "posted",
    });
    expect(mockCurrentSearch()).toBe("sort=posted&remote=true&title=Lead");
    expect(mockRouter.replace).toHaveBeenCalledWith(`${PATH}?sort=posted&remote=true&title=Lead`, { scroll: false });
    expect(
      within(screen.getByRole("list", { name: "Search queries" })).getByText("react developer")
    ).toBeInTheDocument();

    // Nothing else is saved or started afterwards.
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("shows a first-time user the normal page, with no profile build", async () => {
    api.getSearchStatus.mockResolvedValue(firstTimeStatus());
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: [] }));
    renderView("from=board&q=react&where=AR");

    expect(await screen.findByRole("button", { name: "Filters" })).toBeInTheDocument();
    expect(await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Find my jobs" })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(api.putSearchDraft).toHaveBeenCalledWith(
        expect.objectContaining({ queries: ["react"], locations: ["AR"] })
      )
    );
    expect(api.buildQueries).not.toHaveBeenCalled();
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("brings the board search's jobs into the inbox of a returning user too, with the filters it carried", async () => {
    let imported = false;
    api.getFeed.mockImplementation(async () => makeFeed(imported ? [itemA(), itemB()] : [itemB()]));
    api.importBoardJobs.mockImplementation(async () => {
      imported = true;
      return { added: 1 };
    });
    renderView("from=board&q=react&where=AR&remote=true&notTitle=Senior");

    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(api.importBoardJobs).toHaveBeenCalledTimes(1);
    expect(api.importBoardJobs).toHaveBeenCalledWith({
      q: ["react"],
      where: ["AR"],
      remote: true,
      titleExcludes: ["Senior"],
    });
    // Nothing runs: no search, no score, no AI.
    expect(api.startSearchRun).not.toHaveBeenCalled();
    expect(api.startMatchRun).not.toHaveBeenCalled();
    expect(api.buildQueries).not.toHaveBeenCalled();
  });

  it("waits for the board's jobs with filters on too, never saying no job matches them while they come in", async () => {
    let imported = false;
    let finish: () => void = () => undefined;
    api.getFeed.mockImplementation(async () => makeFeed(imported ? [itemA()] : []));
    api.importBoardJobs.mockReturnValue(
      new Promise((resolve) => {
        finish = () => {
          imported = true;
          resolve({ added: 1 });
        };
      })
    );
    renderView("from=board&q=react&remote=true");

    expect(await screen.findByText("Loading jobs")).toBeInTheDocument();
    await waitFor(() => expect(mockCurrentSearch()).toBe("remote=true"));
    expect(screen.getByText("Loading jobs")).toBeInTheDocument();
    expect(screen.queryByText("No jobs match these filters")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();

    await act(async () => finish());
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
  });

  it("brings nothing over while a search runs: that search keeps All, and the board's words wait in the search bar", async () => {
    api.getLatestSearchRun.mockResolvedValue({ run: makeSearchRun({ status: "running", finishedAt: null }) });
    renderView("from=board&q=react&where=AR");

    expect(await screen.findByText("Searching for jobs")).toBeInTheDocument();
    await waitFor(() =>
      expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["react"], locations: ["AR"] }))
    );
    expect(api.importBoardJobs).not.toHaveBeenCalled();
    expect(screen.queryByText(/Could not bring/)).not.toBeInTheDocument();
  });

  it("says nothing failed when a search started meanwhile took the board's place (409 SEARCH_IN_PROGRESS)", async () => {
    api.importBoardJobs.mockRejectedValue(
      apiError(409, {
        statusCode: 409,
        code: "SEARCH_IN_PROGRESS",
        message: "A search is already running for this account.",
        details: { runId: "run-a" },
      })
    );
    renderView("from=board&q=react&where=AR");

    await waitFor(() => expect(api.importBoardJobs).toHaveBeenCalledTimes(1));
    await act(async () => undefined);
    expect(screen.queryByText(/Could not bring/)).not.toBeInTheDocument();
  });

  it("says when the board's jobs could not come over, and keeps the carried search", async () => {
    api.importBoardJobs.mockRejectedValue(apiError(500, "boom"));
    renderView("from=board&q=react&where=AR");

    expect(
      await screen.findByText("Could not bring the job board's jobs over. Search to find them.")
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["react"], locations: ["AR"] }))
    );
  });

  it("brings no jobs over for a returning user whose board visit had no words or Location", async () => {
    renderView("from=board&remote=true");

    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    await waitFor(() => expect(mockCurrentSearch()).toBe("remote=true"));
    expect(api.importBoardJobs).not.toHaveBeenCalled();
  });

  it("keeps the user's Location when the board had none", async () => {
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: ["BR"] }));
    renderView("from=board&q=react");

    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
    expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["react"], locations: ["BR"] }));
    expect(mockCurrentSearch()).toBe("");
  });

  it("puts the old words back on Undo, and offers no Undo when there were none", async () => {
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: ["Old search", "Vue"], locations: ["AR"] }));
    const { unmount } = renderView("from=board&q=react");

    const toast = (await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    await waitFor(() =>
      expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["react"] }))
    );
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
    await waitFor(
      () =>
        expect(api.putSearchDraft).toHaveBeenLastCalledWith(
          expect.objectContaining({ queries: ["Old search", "Vue"] })
        ),
      { timeout: 3000 }
    );
    unmount();

    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: ["AR"] }));
    renderView("from=board&q=react");
    const second = (await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    expect(within(second).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
  });

  /** A returning user's draft: words, Location, filters (some the board cannot carry) and sort. */
  const returningDraft = () =>
    makeDraft({
      queries: ["react"],
      locations: ["US"],
      filters: { hideViewed: true, matchTiers: ["strong"], remote: true },
      sort: "posted",
    });

  it("keeps Hide viewed and Match score, which the board cannot carry", async () => {
    api.getSearchDraft.mockResolvedValue(returningDraft());
    renderView("from=board&q=python&where=AR");

    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["python"],
      locations: ["AR"],
      filters: { hideViewed: true, matchTiers: ["strong"] },
      sort: "found",
    });
    await waitFor(() => expect(mockCurrentSearch()).toBe("hideViewed=1&match=strong"));

    // The URL now shows them: nothing else is saved.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, DRAFT_SAVE_DEBOUNCE_MS + 100));
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
  });

  it("puts the whole draft back on Undo in one save: words, Location, filters and sort", async () => {
    api.getSearchDraft.mockResolvedValue(returningDraft());
    renderView("from=board&q=python&where=AR");

    const toast = (await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockCurrentSearch()).toBe("hideViewed=1&match=strong"));
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(2));
    expect(api.putSearchDraft).toHaveBeenLastCalledWith({
      queries: ["react"],
      locations: ["US"],
      filters: { hideViewed: true, matchTiers: ["strong"], remote: true },
      sort: "posted",
    });
    await waitFor(() =>
      expect(mockCurrentSearch()).toBe("sort=posted&remote=true&hideViewed=1&match=strong")
    );
    expect(within(screen.getByRole("list", { name: "Search queries" })).getByText("react")).toBeInTheDocument();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, DRAFT_SAVE_DEBOUNCE_MS + 100));
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
  });

  describe("Undo for a returning user, whatever the board replaced", () => {
    /** The toast's own time runs only while the window is in front. */
    let hasFocus: jest.SpyInstance;
    beforeEach(() => {
      hasFocus = jest.spyOn(document, "hasFocus").mockReturnValue(true);
    });
    afterEach(() => hasFocus.mockRestore());

    const carryOverToast = async () =>
      (await screen.findByText(BOARD_CARRY_OVER_MESSAGE)).closest("[role='alert'], [role='status']") as HTMLElement;

    it("offers Undo when the board carried only a sort, keeps it up, and Undo puts the filters and sort back", async () => {
      jest.useFakeTimers();
      api.getSearchDraft.mockResolvedValue(
        makeDraft({ queries: ["react"], locations: ["US"], filters: { remote: true, titleExcludes: ["Senior"] }, sort: "match" })
      );
      renderView("from=board&sort=posted");

      const toast = await carryOverToast();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
      expect(api.putSearchDraft).toHaveBeenCalledWith({
        queries: ["react"],
        locations: ["US"],
        filters: {},
        sort: "posted",
      });
      await waitFor(() => expect(mockCurrentSearch()).toBe("sort=posted"));

      // Long after a toast without Undo would have closed.
      await advance(TOAST_DURATION_MS * 3);
      expect(toast).toBeInTheDocument();
      fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));

      expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(2));
      expect(api.putSearchDraft).toHaveBeenLastCalledWith({
        queries: ["react"],
        locations: ["US"],
        filters: { remote: true, titleExcludes: ["Senior"] },
        sort: "match",
      });
      await waitFor(() => expect(mockCurrentSearch()).toBe("sort=match&remote=true&notTitle=Senior"));
    });

    it("offers no Undo to a new user with an empty draft, and that toast closes by itself", async () => {
      jest.useFakeTimers();
      api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: [] }));
      renderView("from=board&q=react&where=AR&sort=posted&remote=true");

      const toast = await carryOverToast();
      expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
      await waitFor(() =>
        expect(api.putSearchDraft).toHaveBeenCalledWith({
          queries: ["react"],
          locations: ["AR"],
          filters: { remote: true },
          sort: "posted",
        })
      );

      await advance(TOAST_DURATION_MS);
      expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
    });

    it("drops Undo once the draft changes (a word added), so nothing is put back, and the toast then closes by itself", async () => {
      jest.useFakeTimers();
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      const toast = await carryOverToast();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(mockCurrentSearch()).toBe("hideViewed=1&match=strong"));
      // The draft holds the board's search: Undo is still offered.
      expect(within(toast).getByRole("button", { name: "Undo" })).toBeInTheDocument();

      const input = screen.getByRole("textbox", { name: "Search jobs" });
      fireEvent.change(input, { target: { value: "Django" } });
      fireEvent.keyDown(input, { key: "Enter" });

      await waitFor(() => expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument());
      expect(toast).toHaveTextContent(BOARD_CARRY_OVER_MESSAGE);
      await advance(DRAFT_SAVE_DEBOUNCE_MS);
      expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
      expect(api.putSearchDraft).toHaveBeenLastCalledWith({
        queries: ["python", "Django"],
        locations: ["AR"],
        filters: { hideViewed: true, matchTiers: ["strong"] },
        sort: "found",
      });
      await advance(TOAST_DURATION_MS);
      expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
      expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
    });

    it("puts the whole draft back on an Undo pressed as soon as the toast shows", async () => {
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      fireEvent.click(within(await carryOverToast()).getByRole("button", { name: "Undo" }));

      expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
      await waitFor(() =>
        expect(api.putSearchDraft).toHaveBeenLastCalledWith({
          queries: ["react"],
          locations: ["US"],
          filters: { hideViewed: true, matchTiers: ["strong"], remote: true },
          sort: "posted",
        })
      );
      await waitFor(() =>
        expect(mockCurrentSearch()).toBe("sort=posted&remote=true&hideViewed=1&match=strong")
      );
    });

    it("leaves no from, q or where in the URL after an Undo whose write discarded the carry-over's own replace", async () => {
      // The carry-over's replace waits for the server: Undo's write starts first, and Next discards it.
      mockRouter.replace.mockImplementationOnce(() => undefined);
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      const toast = await carryOverToast();
      expect(mockRouter.replace).toHaveBeenNthCalledWith(1, `${PATH}?hideViewed=1&match=strong`, {
        scroll: false,
      });
      expect(mockCurrentSearch()).toBe("from=board&q=python&where=AR");
      fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));

      await waitFor(() =>
        expect(mockCurrentSearch()).toBe("sort=posted&remote=true&hideViewed=1&match=strong")
      );
    });

    it("closes the toast, Undo included, once a search started; Undo hides while it starts", async () => {
      let started: (run: SearchRun) => void = () => undefined;
      api.startSearchRun.mockReturnValue(new Promise<SearchRun>((resolve) => (started = resolve)));
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      const toast = await carryOverToast();
      expect(within(toast).getByRole("button", { name: "Undo" })).toBeInTheDocument();
      const search = screen.getByRole("button", { name: "Search" });
      await waitFor(() => expect(search).toBeEnabled());
      fireEvent.click(search);

      // The draft it sends cannot change while it starts.
      expect(toast).toBeInTheDocument();
      expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
      await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledTimes(1));
      expect(toast).toBeInTheDocument();

      await act(async () => started(makeSearchRun({ status: "queued", finishedAt: null })));
      await waitFor(() => expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument());
    });

    it.each([
      [
        "another search is running (409)",
        apiError(409, {
          statusCode: 409,
          code: "SEARCH_IN_PROGRESS",
          message: "A search is already running",
          details: { runId: "search-9" },
        }),
      ],
      ["the network fails", new TypeError("Failed to fetch")],
    ])("keeps the toast and its Undo when a search cannot start because %s", async (_label, error) => {
      let refuse: (reason: unknown) => void = () => undefined;
      api.startSearchRun.mockReturnValue(new Promise<SearchRun>((_resolve, reject) => (refuse = reject)));
      api.getSearchDraft.mockResolvedValue(returningDraft());
      renderView("from=board&q=python&where=AR");

      const toast = await carryOverToast();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
      const search = screen.getByRole("button", { name: "Search" });
      await waitFor(() => expect(search).toBeEnabled());
      fireEvent.click(search);
      await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledTimes(1));
      expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();

      await act(async () => refuse(error));

      // Nothing ran: the old draft can still come back.
      expect(toast).toBeInTheDocument();
      fireEvent.click(await within(toast).findByRole("button", { name: "Undo" }));
      await waitFor(() =>
        expect(api.putSearchDraft).toHaveBeenLastCalledWith({
          queries: ["react"],
          locations: ["US"],
          filters: { hideViewed: true, matchTiers: ["strong"], remote: true },
          sort: "posted",
        })
      );
    });

    /** The board's search the drafts below are compared with: words, Location, sort and a filter. */
    const BOARD = "from=board&q=react&where=AR&sort=posted&remote=true";

    it.each([
      [
        "only the sort (the filters the same)",
        makeDraft({ queries: ["react"], locations: ["AR"], filters: { remote: true }, sort: "match" }),
      ],
      [
        "only the Location",
        makeDraft({ queries: ["react"], locations: ["US"], filters: { remote: true }, sort: "posted" }),
      ],
      [
        "only the filters",
        makeDraft({ queries: ["react"], locations: ["AR"], filters: { titleIncludes: ["Lead"] }, sort: "posted" }),
      ],
    ])("offers Undo when the board replaced %s", async (_label, stored) => {
      api.getSearchDraft.mockResolvedValue(stored);
      renderView(BOARD);

      const toast = await carryOverToast();
      await waitFor(() => expect(api.putSearchDraft).toHaveBeenCalledTimes(1));
      expect(within(toast).getByRole("button", { name: "Undo" })).toBeInTheDocument();
    });

    it.each([
      [
        "a draft holding only a filter the board keeps (Hide viewed)",
        makeDraft({ queries: ["react"], locations: ["AR"], filters: { hideViewed: true }, sort: "posted" }),
        "from=board&q=react&where=AR&sort=posted",
      ],
      [
        "a draft whose default sort the board replaced",
        makeDraft({ queries: ["react"], locations: ["AR"], filters: { remote: true }, sort: "found" }),
        BOARD,
      ],
    ])("offers no Undo for %s", async (_label, stored, board) => {
      api.getSearchDraft.mockResolvedValue(stored);
      renderView(board);

      const toast = await carryOverToast();
      await waitFor(() => expect(mockCurrentSearch()).not.toContain("from=board"));
      expect(within(toast).queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    });
  });

  it("changes nothing without from=board", async () => {
    renderView("q=react&where=AR");
    await screen.findByRole("article", { name: "Engineer 1" });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, DRAFT_SAVE_DEBOUNCE_MS + 100));
    });
    expect(api.putSearchDraft).not.toHaveBeenCalled();
    expect(mockCurrentSearch()).toBe("q=react&where=AR");
    expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
  });

  it("only drops from=board when the board sent nothing: the draft's filters still seed the page", async () => {
    api.getSearchDraft.mockResolvedValue(makeDraft({ filters: { remote: true }, sort: "posted" }));
    renderView("from=board");

    await waitFor(() => expect(mockCurrentSearch()).toBe("sort=posted&remote=true"));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, DRAFT_SAVE_DEBOUNCE_MS + 100));
    });
    expect(api.putSearchDraft).not.toHaveBeenCalled();
    expect(screen.queryByText(BOARD_CARRY_OVER_MESSAGE)).not.toBeInTheDocument();
  });
});
