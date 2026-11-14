/**
 * What every JobsForYouView.*.test.tsx shares: the module mocks, the URL
 * history, fixtures, helpers and the reset before each test. The view tests
 * are split by area so Jest runs them in parallel workers; in one file they
 * ran one after another in a single worker.
 *
 * Import it first in a view test file: its jest.mock calls must run before any
 * app module loads. The constants the tests read are re-exported below.
 */
import React from "react";
import { act, render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import { createApplication, deleteApplication } from "@/lib/api/applications";
import { fetcherCvs } from "@/lib/swrFetchers";
import type { FeedFacets, FeedItem, FeedQuery, FeedResponse, JobListing, JobMatchScore, JobState, MatchRun, ScoreEstimate, ScoreSettings, SearchDraft, SearchRun, SearchStatus } from "@/types/jobs.types";
import JobsForYouView from "../../JobsForYouView";

export { TOAST_DURATION_MS } from "@/components/common/Toast";
export { BOARD_CARRY_OVER_MESSAGE } from "../hooks/useBoardCarryOver";
export { DRAFT_SAVE_DEBOUNCE_MS } from "../hooks/useSearchDraft";
export { RUN_POLL_INTERVAL_MS } from "../hooks/useSearchRun";

/** The app theme (its tokens) around every render, as in the app. */
export const appTheme = createAppTheme();
export const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
export const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

jest.mock("@/lib/api/jobs");
jest.mock("@/lib/api/applications", () => ({
  ...jest.requireActual("@/lib/api/applications"),
  createApplication: jest.fn(),
  deleteApplication: jest.fn(),
}));
jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn() }));

// Every test mounts the whole view (MUI, SWR, dialogs) in jsdom and walks
// several async steps; a full parallel run is much slower than a single file.
jest.setTimeout(30_000);

/**
 * What waits on a dialog's exit transition (the page reachable again, focus
 * given back) can outlast `waitFor`'s default 1000 ms in a loaded full run.
 */
export const AFTER_DIALOG = { timeout: 5000 };

// ---------- URL: a small history that next/navigation reads through useSyncExternalStore ----------

export const PATH = "/dashboard/jobs-for-you";
export let mockHistory: string[] = [""];
/** Replaces the URL history; the last entry is the current URL. */
export const setHistory = (...entries: string[]) => {
  mockHistory = entries;
};
export const mockListeners = new Set<() => void>();
export const mockCurrentSearch = () => mockHistory[mockHistory.length - 1];
export const mockSearchOf = (href: string) => (href.includes("?") ? href.slice(href.indexOf("?") + 1) : "");
export const mockNotify = () => mockListeners.forEach((listener) => listener());
export const mockSubscribe = (listener: () => void) => {
  mockListeners.add(listener);
  return () => {
    mockListeners.delete(listener);
  };
};
export const mockRouter = {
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

export const mockFetchBalance = jest.fn(() => Promise.resolve());
jest.mock("@/store/billingStore", () => ({
  useBillingStore: { getState: () => ({ fetchBalance: mockFetchBalance }) },
}));

export const mockShowSnackbar = jest.fn();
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

export const api = jobsApi as jest.Mocked<typeof jobsApi>;
export const mockCreateApplication = createApplication as jest.MockedFunction<typeof createApplication>;
export const mockDeleteApplication = deleteApplication as jest.MockedFunction<typeof deleteApplication>;
export const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;

// ---------- Fixtures ----------

export const POSTING_A = "0f8e9c1a-2b3c-4d5e-8f90-123456789abc";
export const POSTING_B = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
export const FOUND_AT = "2026-10-01T00:00:00.000Z";

export const makeState = (overrides: Partial<JobState> = {}): JobState => ({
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
export const recordedApplication = (cvId: string | null = null, created = true) => ({
  application: { id: "app-1", cv_metadata_id: cvId, created_at: FOUND_AT } as never,
  created,
});

export const makeMatch = (overall: number): JobMatchScore => ({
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

export const makeItem = (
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

export const makeFeed = (items: FeedItem[], extra: Partial<FeedResponse> = {}): FeedResponse => ({
  items,
  total: items.length,
  page: 1,
  limit: 20,
  hasMore: false,
  counts: { new: 0, saved: 0, applied: 0, hidden: 0 },
  ...extra,
});

export const makeStatus = (extra: Partial<SearchStatus> = {}): SearchStatus => ({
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

export const firstTimeStatus = () =>
  makeStatus({ freeMatchAvailable: true, freeMatchUsed: false, hasPreviousSearch: false, lastCompletedRun: null });

export const makeDraft = (extra: Partial<SearchDraft> = {}): SearchDraft => ({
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
export const NO_CHARGE = null;

export const makeSearchRun = (overrides: Partial<SearchRun> = {}): SearchRun => ({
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

export const makeMatchRun = (overrides: Partial<MatchRun> = {}): MatchRun => ({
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

export const paidEstimate = (totalJobs: number, extra: Partial<ScoreEstimate> = {}): ScoreEstimate => ({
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

export const makeSettings = (extra: Partial<ScoreSettings> = {}): ScoreSettings => ({
  autoScore: true,
  limitCents: 100,
  minLimitCents: 10,
  maxLimitCents: 500,
  maxJobsPerSearch: 200,
  updatedAt: "2026-10-07T00:00:00.000Z",
  ...extra,
});

/** `match-runs/active` listing these runs. */
export const active = (...runs: MatchRun[]) => ({ run: runs[0] ?? null, runs });

/** The ids selection the score dialog estimates and starts. */
export const ids = (...postingIds: string[]) => ({ kind: "ids" as const, postingIds });

export const FACETS: FeedFacets = {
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

export const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

/** Resolves the snapshots in order; the last one repeats. */
export function script<T>(...snapshots: T[]) {
  const queue = [...snapshots];
  return async () => (queue.length > 1 ? queue.shift() : queue[0]) as T;
}

export const advance = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

/** Names of the jobs API functions that were called. */
export const calledApi = () =>
  Object.entries(api)
    .filter(([, value]) => jest.isMockFunction(value) && value.mock.calls.length > 0)
    .map(([name]) => name)
    .sort();

/** The detail of a key fact in the drawer (`JobFactsGrid`), by its term. */
export const factDetail = (drawer: HTMLElement, term: string) =>
  within(drawer).getByText(term, { selector: "dt" }).nextElementSibling as HTMLElement;

/** Mounts the view with a fresh SWR cache at `search`; mounting again is an F5. */
export const renderView = (search?: string) => {
  if (search !== undefined) mockHistory = [search];
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <JobsForYouView />
    </SWRConfig>
  );
};

export const itemA = () => makeItem(POSTING_A, 1);
export const itemB = () => makeItem(POSTING_B, 2);

/**
 * Engineer 1 and 2 as the server lists them once marking applied (or
 * recording the job's application) flips their state: All leaves out
 * applied jobs, Applied lists only them, the other views both. A posting
 * keeps its one application, sent with the CV it was first recorded with.
 * `undone()`: the last change was "Mark as not applied".
 */
export const serveAppliedLeavingAll = () => {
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

export let openSpy: jest.SpyInstance;
/** Set by `mockBrowserLanguages`; restored after every test, also a failed one. */
export let languagesSpy: jest.SpyInstance | null = null;

export const mockBrowserLanguages = (languages: string[]) => {
  languagesSpy = jest.spyOn(window.navigator, "languages", "get").mockReturnValue(languages);
};

beforeEach(() => {
  jest.clearAllMocks();
  // The server's answer to a new application, without a CV unless a test says otherwise.
  mockCreateApplication.mockResolvedValue(recordedApplication());
  mockDeleteApplication.mockResolvedValue(undefined);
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

// ---------- Stacks by company ----------

/** A uuid-shaped posting id for the n-th job of fixture company `company`. */
export const stackPostingId = (company: number, n: number) =>
  `${String(company).padStart(8, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Jobs `from` to `to` (1-based) of a company, in the stack's order. */
export const companyJobs = (company: number, name: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, offset) =>
    makeItem(stackPostingId(company, from + offset), company * 100 + from + offset, {
      job: { title: `${name} job ${from + offset}`, company: name },
    })
  );

export interface StackFixture {
  key: string;
  company: string;
  /** Every job of the company in the list. */
  jobs: FeedItem[];
}

/** A stacked page: the first 5 jobs of each stack held, `total` and `stackTotal` counted from the stacks. */
export const stackedPage = (stacks: StackFixture[], extra: Partial<FeedResponse> = {}): FeedResponse =>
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
export const stackBatch = (jobs: FeedItem[], page: number): FeedResponse =>
  makeFeed(jobs.slice((page - 1) * 20, page * 20), { total: jobs.length, page, hasMore: page * 20 < jobs.length });

/**
 * The server: the stacked page from `page()`, each stack batch from `batch`
 * (an empty page by default), and an empty list for any other view.
 */
export const serveStacks = (page: () => FeedResponse, batch?: (query: FeedQuery) => Promise<FeedResponse>) =>
  api.getFeed.mockImplementation(async (query) => {
    if (query?.stackKey !== undefined) return batch ? batch(query) : makeFeed([]);
    if (query?.stack) return page();
    return makeFeed([]);
  });

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export const barOf = (company: string) => screen.getByRole("group", { name: new RegExp(`jobs at ${company}$`) });
export const nextAt = (company: string) => screen.getByRole("button", { name: `Next job at ${company}` });
export const hiddenState = () => makeState({ hiddenAt: "2026-10-08T10:00:00.000Z" });
/** The stack batch requests made so far. */
export const batchCalls = () => api.getFeed.mock.calls.filter(([query]) => query?.stackKey !== undefined);

export const mercado = (count: number): StackFixture => ({
  key: "mercado libre",
  company: "Mercado Libre",
  jobs: companyJobs(1, "Mercado Libre", 1, count),
});
export const acme = (): StackFixture => ({ key: "acme", company: "Acme", jobs: companyJobs(2, "Acme", 1, 1) });
