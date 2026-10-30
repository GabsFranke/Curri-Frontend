import React from "react";
import { fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type { BoardFeedResponse, FeedFacets, FeedItem, FeedQuery, SalaryOptions } from "@/types/jobs.types";
import JobFiltersPanel from "../components/JobFiltersPanel";
import JobsResults from "../components/JobsResults";
import { JobsDataContext, type JobsData } from "../context/JobsDataContext";
import { useDrawerStack } from "../hooks/useDrawerStack";
import { useJobsResults } from "../hooks/useJobsResults";
import { useJobsUrlState } from "../hooks/useJobsUrlState";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

jest.mock("@/lib/api/jobs");

// Every test mounts MUI dialogs and the drawer in jsdom; a loaded full run is slow.
jest.setTimeout(30_000);

// ---------- URL: a small history that next/navigation reads through useSyncExternalStore ----------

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
    usePathname: () => "/jobs",
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(mockSubscribe, mockCurrentSearch, mockCurrentSearch)),
    useRouter: () => mockRouter,
  };
});

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const api = jobsApi as jest.Mocked<typeof jobsApi>;

// ---------- Fixtures: a board answer (no counts, neutral states) ----------

const POSTING_A = "0f8e9c1a-2b3c-4d5e-8f90-123456789abc";
const POSTING_B = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const POSTING_C = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";

const makeItem = (postingId: string, index: number, company: string): FeedItem => ({
  postingId,
  job: {
    id: `ext-${index}`,
    source: "fixture",
    title: `Engineer ${index}`,
    company,
    description: "Snippet",
    url: `https://example.com/jobs/${index}`,
    location: "Berlin",
    postedDate: "2026-10-05T00:00:00.000Z",
  },
  state: {
    firstFoundAt: "2026-10-01T00:00:00.000Z",
    lastFoundAt: "2026-10-01T00:00:00.000Z",
    seenAt: null,
    savedAt: null,
    hiddenAt: null,
    appliedAt: null,
    tailoredCvId: null,
  },
  isNew: false,
  isStale: false,
  providerLastSeenAt: "2026-10-07T00:00:00.000Z",
  match: null,
  scoreOutdated: false,
  outdatedReason: null,
});

const itemA = makeItem(POSTING_A, 1, "Acme");
const itemB = makeItem(POSTING_B, 2, "Acme");
const itemC = makeItem(POSTING_C, 3, "Globex");

const BOARD_FEED: BoardFeedResponse = {
  items: [itemA, itemB, itemC],
  total: 3,
  page: 1,
  limit: 20,
  hasMore: false,
  stacks: [
    { key: "acme", company: "Acme", total: 2, postingIds: [POSTING_A, POSTING_B] },
    { key: "globex", company: "Globex", total: 1, postingIds: [POSTING_C] },
  ],
  stackTotal: 2,
};

const FACETS: FeedFacets = {
  total: 3,
  workplace: { remote: 0, onsite: 3 },
  employmentTypes: { FULLTIME: 3, PARTTIME: 0, CONTRACTOR: 0, INTERN: 0 },
  seniorities: { intern: 0, entry: 0, mid: 3, senior: 0, lead: 0, director: 0 },
  withSalary: 0,
  matchTiers: { strong: 0, moderate: 0, weak: 0, unscored: 3 },
  companies: [{ value: "Acme", count: 2 }],
  locations: [{ value: "Berlin", count: 3 }],
  countries: [{ value: "AR", count: 3 }],
  worldwide: 0,
  reachUnknown: 0,
};

/** The board's search, in every request the list makes. */
const SEARCH = { q: ["react developer"], where: "AR" };
const withSearch = (query: FeedQuery): FeedQuery => ({ ...query, scope: "board", ...SEARCH });

const stubData = (): jest.Mocked<JobsData> => ({
  scope: "board",
  getFeed: jest.fn(async (query: FeedQuery) =>
    query.limit === 1 ? { ...BOARD_FEED, items: [], total: 3 } : BOARD_FEED
  ),
  getFeedFacets: jest.fn<Promise<FeedFacets>, Parameters<JobsData["getFeedFacets"]>>(async () => FACETS),
  getSalaryOptions: jest.fn<Promise<SalaryOptions>, Parameters<JobsData["getSalaryOptions"]>>(async () => ({
    defaultCurrency: "ARS",
    currencies: ["ARS", "USD"],
    suggestions: [1000],
  })),
  getPosting: jest.fn(async (postingId: string) => {
    const item = [itemA, itemB, itemC].find((candidate) => candidate.postingId === postingId) as FeedItem;
    return { ...item, job: { ...item.job, description: "Full description." } };
  }),
});

/** A shell like the board's: the shared hooks and `JobsResults`, no inbox. */
function BoardShell() {
  const url = useJobsUrlState();
  const results = useJobsResults(url.state, { toQuery: withSearch });
  const drawer = useDrawerStack({ job: url.state.job, replaceJobIfShowing: url.replaceJobIfShowing, results });
  return (
    <JobsResults
      url={url}
      results={results}
      drawerJob={drawer.drawerJob}
      drawerFallback={drawer.drawerFallback}
      renderActions={() => null}
      emptyAll={{ icon: <span />, title: "No jobs yet", description: "Try again soon." }}
      cardHref={(item) => `/jobs/${item.job.source}/${item.job.id}`}
      stackBar={drawer.renderStackBar()}
      onSeen={() => undefined}
    >
      {({ list, overlays, filters }) => (
        <>
          <JobFiltersPanel {...filters}>{list}</JobFiltersPanel>
          {overlays}
        </>
      )}
    </JobsResults>
  );
}

const renderBoard = (data: JobsData) =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <JobsDataContext.Provider value={data}>
        <BoardShell />
      </JobsDataContext.Provider>
    </SWRConfig>
  );

/** Names of the dashboard API functions that were called. */
const calledApi = () =>
  Object.entries(api)
    .filter(([, value]) => jest.isMockFunction(value) && value.mock.calls.length > 0)
    .map(([name]) => name);

beforeEach(() => {
  jest.clearAllMocks();
  mockHistory = [""];
});

describe("JobsResults with a stub data context", () => {
  it("lists, stacks, opens the drawer and filters from the context, with no dashboard API call", async () => {
    const data = stubData();
    renderBoard(data);

    // The list: the board's search in the query, stacked; no counts on the status tabs.
    const title = await screen.findByRole("link", { name: "Engineer 1" });
    expect(data.getFeed).toHaveBeenCalledWith(expect.objectContaining({ ...withSearch({}), view: "all", stack: true }));
    expect(screen.getByText(/1 of 2 jobs at/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Saved" })).toBeInTheDocument();
    expect(title).toHaveAttribute("href", "/jobs/fixture/ext-1");

    // A plain click opens the drawer in place, with the posting from the context and the stack's bar.
    fireEvent.click(title);
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    await waitFor(() => expect(data.getPosting).toHaveBeenCalledWith(POSTING_A));
    expect(mockHistory[mockHistory.length - 1]).toBe(`job=${POSTING_A}`);
    expect(within(drawer).getByText(/1 of 2 jobs at/)).toBeInTheDocument();
    fireEvent.keyDown(drawer, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Engineer 1" })).not.toBeInTheDocument());

    // The filters panel: the facets and the salary options carry the search, and a change applies to the list.
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const panel = await screen.findByRole("region", { name: "Filters" });
    expect(screen.getByRole("button", { name: "Filters" })).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(data.getFeedFacets).toHaveBeenCalledWith("all", SEARCH));
    await waitFor(() => expect(data.getSalaryOptions).toHaveBeenCalledWith(expect.objectContaining({ where: "AR" })));
    fireEvent.click(within(panel).getByRole("radio", { name: "Past week" }));
    await waitFor(() => expect(mockHistory[mockHistory.length - 1]).toBe("posted=week"));
    await waitFor(() =>
      expect(data.getFeed).toHaveBeenCalledWith(expect.objectContaining({ ...SEARCH, view: "all", datePosted: "week" }))
    );
    // No count request of its own: the header counts the list.
    expect(data.getFeed).not.toHaveBeenCalledWith(expect.objectContaining({ limit: 1 }));

    expect(calledApi()).toEqual([]);
  });

  it("opens the filters from its button only: the edge tab and Escape close them, and nothing is left behind", async () => {
    renderBoard(stubData());
    await screen.findByRole("link", { name: "Engineer 1" });
    const edgeTab = () => document.querySelector("[data-edge-toggle]");
    expect(edgeTab()).toBeNull();

    const button = screen.getByRole("button", { name: "Filters" });
    fireEvent.click(button);
    const panel = await screen.findByRole("region", { name: "Filters" });
    expect(button).toHaveAttribute("aria-controls", panel.id);
    const tab = edgeTab() as HTMLElement;
    expect(tab).toHaveAttribute("aria-label", "Close filters");

    fireEvent.click(tab);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
    expect(edgeTab()).toBeNull();
    await waitFor(() => expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument());
    expect(edgeTab()).toBeNull();

    fireEvent.click(button);
    const reopened = await screen.findByRole("region", { name: "Filters" });
    fireEvent.keyDown(within(reopened).getByRole("heading", { name: "Filters" }), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument());
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(edgeTab()).toBeNull();
  });

  it("asks the facets with the list's remote filter, so they search what the list searches", async () => {
    mockHistory = ["remote=true"];
    const data = stubData();
    renderBoard(data);

    await screen.findByRole("link", { name: "Engineer 1" });
    expect(data.getFeed).toHaveBeenCalledWith(expect.objectContaining({ ...withSearch({}), remote: "true" }));
    fireEvent.click(screen.getByRole("button", { name: "Filters, 1 active" }));
    await screen.findByRole("region", { name: "Filters" });
    await waitFor(() => expect(data.getFeedFacets).toHaveBeenCalledWith("all", { ...SEARCH, remote: "true" }));
  });

  it("asks for a stack's next batch with the board's search", async () => {
    const data = stubData();
    // Acme has 25 jobs, of which the page holds two: the rest come in batches.
    const feed: BoardFeedResponse = {
      ...BOARD_FEED,
      stacks: [
        { key: "acme", company: "Acme", total: 25, postingIds: [POSTING_A, POSTING_B] },
        { key: "globex", company: "Globex", total: 1, postingIds: [POSTING_C] },
      ],
    };
    data.getFeed.mockImplementation(async (query: FeedQuery) =>
      query.stackKey ? { items: [], total: 2, page: query.page ?? 1, limit: 20, hasMore: false } : feed
    );
    renderBoard(data);

    await screen.findByText(/1 of 25 jobs at/);
    fireEvent.click(screen.getByRole("button", { name: "Next job at Acme" }));

    await waitFor(() =>
      expect(data.getFeed).toHaveBeenCalledWith(expect.objectContaining({ ...withSearch({}), stackKey: "acme" }))
    );
  });

  it("fades the last cards out where they were when a filter leaves no jobs, then shows the empty state", async () => {
    // A fading card never finishes here: the ghost stays to be looked at.
    const animate = jest.fn(() => ({ finished: new Promise<void>(() => undefined), cancel: jest.fn() }));
    Object.defineProperty(Element.prototype, "animate", { configurable: true, writable: true, value: animate });
    try {
      const data = stubData();
      data.getFeed.mockImplementation(async (query: FeedQuery) =>
        query.datePosted === "week" ? { ...BOARD_FEED, items: [], total: 0, stacks: [], stackTotal: 0 } : BOARD_FEED
      );
      renderBoard(data);
      await screen.findByRole("link", { name: "Engineer 1" });

      fireEvent.click(screen.getByRole("button", { name: "Filters" }));
      const panel = await screen.findByRole("region", { name: "Filters" });
      fireEvent.click(within(panel).getByRole("radio", { name: "Past week" }));

      expect(await screen.findByRole("heading", { name: "No jobs match these filters" })).toBeInTheDocument();
      // The card that was there is a ghost: still on screen, out of the accessibility tree.
      const ghost = screen.getByText("Engineer 1").closest("[aria-hidden='true']") as HTMLElement;
      expect(ghost).toHaveAttribute("inert");
      expect(screen.queryByRole("link", { name: "Engineer 1" })).not.toBeInTheDocument();
      // The empty grid is not an empty list to announce.
      expect(screen.queryByRole("list", { name: "Your jobs" })).not.toBeInTheDocument();
    } finally {
      delete (Element.prototype as Partial<Element>).animate;
    }
  });
});
