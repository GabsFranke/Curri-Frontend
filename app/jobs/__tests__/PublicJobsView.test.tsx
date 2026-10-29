import React from "react";
import { act, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SWRConfig } from "swr";
import { useUser } from "@auth0/nextjs-auth0";
import * as jobsApi from "@/lib/api/jobs";
import { LOCKED_FEATURES } from "@/components/dashboard/views/jobs-for-you/components/lockedFeatures";
import type { LockedFeature } from "@/components/dashboard/views/jobs-for-you/context/JobsAccessContext";
import { parseBoardUrlState, signUpHref, logInHref, toBoardFeedQuery } from "@/lib/jobs/boardUrlState";
import type { BoardFeedResponse, BoardStats, FeedFacets, FeedItem, FeedQuery } from "@/types/jobs.types";
import PublicJobsView, {
  BOARD_POLL_INTERVAL_MS,
  BOARD_POLL_LIMIT_MS,
  STILL_LOOKING_MESSAGE,
} from "../PublicJobsView";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

jest.mock("@/lib/api/jobs");
jest.mock("@auth0/nextjs-auth0");

// Every test mounts the board (MUI, SWR, dialogs, the drawer) in jsdom; a loaded full run is slow.
jest.setTimeout(30_000);

// ---------- URL: a small history that next/navigation reads, written by the board's shallow writes ----------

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
  push: jest.fn(),
  replace: jest.fn(),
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
const mockUseUser = useUser as jest.Mock;

// ---------- Fixtures: board answers (no counts, neutral states) ----------

const POSTING_A = "0f8e9c1a-2b3c-4d5e-8f90-123456789abc";
const POSTING_B = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const POSTING_C = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";
const POSTING_D = "3c4d5e6f-7a8b-4c9d-8e0f-2a3b4c5d6e7f";

const makeItem = (postingId: string, index: number, company: string, job: Partial<FeedItem["job"]> = {}): FeedItem => ({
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
    ...job,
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
  scorable: true,
  requirements: { mustHaveSkills: ["React"], niceToHaveSkills: ["GraphQL"] } as FeedItem["requirements"],
});

const itemA = makeItem(POSTING_A, 1, "Acme");
const itemB = makeItem(POSTING_B, 2, "Acme");
const itemC = makeItem(POSTING_C, 3, "Globex");
const itemD = makeItem(POSTING_D, 4, "Acme");

const DONE = { pending: false, degraded: false, unavailable: false };
const PENDING = { pending: true, degraded: false, unavailable: false };

const boardFeed = (extra: Partial<BoardFeedResponse> = {}, acmeTotal = 2): BoardFeedResponse => ({
  items: [itemA, itemB, itemC],
  total: acmeTotal + 1,
  page: 1,
  limit: 20,
  hasMore: false,
  stacks: [
    { key: "acme", company: "Acme", total: acmeTotal, postingIds: [POSTING_A, POSTING_B] },
    { key: "globex", company: "Globex", total: 1, postingIds: [POSTING_C] },
  ],
  stackTotal: 2,
  search: DONE,
  ...extra,
});

const FACETS: FeedFacets = {
  total: 3,
  workplace: { remote: 1, onsite: 2 },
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

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

/** The first page as the server page fetched it for `search`. */
const initialFor = (search: string, data: BoardFeedResponse) => ({
  query: toBoardFeedQuery(parseBoardUrlState(new URLSearchParams(search))),
  data,
});

/** Mounts the board at `search`, seeded with the server's page unless `data` is null, and the server's stats. */
const renderBoard = (search = "", data: BoardFeedResponse | null = boardFeed(), stats: BoardStats | null = null) => {
  mockHistory = [search];
  return render(
    <SWRConfig value={{ dedupingInterval: 0 }}>
      <PublicJobsView initialFeed={data ? initialFor(search, data) : null} stats={stats} />
    </SWRConfig>
  );
};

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

/** The feed queries the board asked for (pages, batches, counts). */
const feedQueries = () => api.getBoardFeed.mock.calls.map(([query]) => query as FeedQuery);

/** The first card's cell. */
const firstCard = () => within(screen.getByRole("list", { name: "Your jobs" })).getAllByRole("listitem")[0];

/** Checks the open prompt of `feature` and its links to `carryOver`, closes it, and returns it. */
async function expectPrompt(feature: LockedFeature, carryOver: string) {
  const { title, line } = LOCKED_FEATURES[feature];
  const dialog = await screen.findByRole("dialog", { name: title });
  expect(dialog).toHaveAccessibleDescription(line);
  expect(within(dialog).getByRole("link", { name: "Sign up free" })).toHaveAttribute("href", signUpHref(carryOver));
  expect(within(dialog).getByRole("link", { name: "Log in" })).toHaveAttribute("href", logInHref(carryOver));
  fireEvent.click(within(dialog).getByRole("button", { name: "Not now" }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: title })).not.toBeInTheDocument());
}

let openSpy: jest.SpyInstance;
let pushState: jest.SpyInstance;
let replaceState: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockHistory = [""];
  mockUseUser.mockReturnValue({ user: undefined, isLoading: false });
  openSpy = jest.spyOn(window, "open").mockReturnValue(null);
  // Next keeps useSearchParams in step with these writes.
  pushState = jest.spyOn(window.history, "pushState").mockImplementation((_data, _unused, href) => {
    mockHistory.push(mockSearchOf(String(href)));
    mockNotify();
  });
  replaceState = jest.spyOn(window.history, "replaceState").mockImplementation((_data, _unused, href) => {
    mockHistory[mockHistory.length - 1] = mockSearchOf(String(href));
    mockNotify();
  });
  api.getBoardFeed.mockImplementation(async (query?: FeedQuery) =>
    query?.limit === 1 ? { ...boardFeed(), items: [], total: 3 } : boardFeed()
  );
  api.getBoardFeedFacets.mockResolvedValue(FACETS);
  api.getBoardSalaryOptions.mockResolvedValue({ defaultCurrency: "ARS", currencies: ["ARS", "USD"], suggestions: [] });
  api.getBoardPosting.mockImplementation(async (postingId: string) => {
    const item = [itemA, itemB, itemC, itemD].find((candidate) => candidate.postingId === postingId) as FeedItem;
    return { ...item, job: { ...item.job, description: "Full description." } };
  });
});

afterEach(() => {
  openSpy.mockRestore();
  pushState.mockRestore();
  replaceState.mockRestore();
  jest.useRealTimers();
});

describe("PublicJobsView: first paint and links", () => {
  it("shows the server's page at once with no request, cards linking to their own pages", async () => {
    renderBoard();

    expect(screen.getByRole("heading", { level: 1, name: "Latest jobs" })).toBeInTheDocument();
    const title = screen.getByRole("link", { name: "Engineer 1" });
    expect(title).toHaveAttribute("href", "/jobs/fixture/ext-1");
    expect(screen.getByText(/1 of 2 jobs at/)).toBeInTheDocument();

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(calledApi()).toEqual([]);
  });

  it("outlines the page with one h1, a heading for the list and each job's title as a linked heading in a list", () => {
    renderBoard();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: "Job listings" })).toBeInTheDocument();
    const jobs = within(screen.getByRole("list", { name: "Your jobs" })).getAllByRole("listitem");
    expect(jobs).toHaveLength(2);
    const title = within(jobs[0]).getByRole("heading", { level: 3, name: "Engineer 1" });
    expect(within(title).getByRole("link", { name: "Engineer 1" })).toHaveAttribute("href", "/jobs/fixture/ext-1");
  });

  it("loads the page in the browser when the server's fetch failed", async () => {
    renderBoard("q=react", null);

    expect(await screen.findByRole("link", { name: "Engineer 1" })).toBeInTheDocument();
    expect(api.getBoardFeed).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "board", q: ["react"], view: "all", stack: true })
    );
  });

  it("opens the drawer in place on a plain click, with the posting from the board", async () => {
    renderBoard();

    fireEvent.click(screen.getByRole("link", { name: "Engineer 1" }));
    expect(await screen.findByRole("dialog", { name: "Engineer 1" })).toBeInTheDocument();
    expect(mockHistory[mockHistory.length - 1]).toBe(`job=${POSTING_A}`);
    await waitFor(() => expect(api.getBoardPosting).toHaveBeenCalledWith(POSTING_A));
  });

  it("makes the page numbers real board links that keep the search", async () => {
    renderBoard("q=react&where=AR", boardFeed({ stackTotal: 45 }));

    expect(screen.getByRole("link", { name: "Go to page 2" })).toHaveAttribute("href", "/jobs?page=2&q=react&where=AR");
  });

  it("names no job site outside the credit line", async () => {
    const himalayas = makeItem(POSTING_D, 4, "Initech", {
      source: "himalayas",
      isRemote: true,
      attribution: { name: "Himalayas", url: "https://himalayas.app/companies/initech/jobs/4" },
      syndicationAllowed: false,
    });
    const { container } = renderBoard(
      "",
      boardFeed({
        items: [itemA, itemB, itemC, himalayas],
        stacks: [
          { key: "acme", company: "Acme", total: 2, postingIds: [POSTING_A, POSTING_B] },
          { key: "globex", company: "Globex", total: 1, postingIds: [POSTING_C] },
          { key: "initech", company: "Initech", total: 1, postingIds: [POSTING_D] },
        ],
      })
    );

    const credit = screen.getByRole("link", { name: "Remote jobs from Himalayas" });
    expect((container.textContent ?? "").replace(credit.textContent ?? "", "")).not.toMatch(/himalayas|fixture/i);
  });
});

describe("PublicJobsView: locked features", () => {
  const SEARCH = "q=react&where=AR&sort=posted";
  const CARRY_OVER = "/dashboard/jobs-for-you?from=board&q=react&where=AR&sort=posted";

  /** What each locked control's tooltip says: the feature, and that it is free with an account. */
  const TOOLTIPS: Partial<Record<LockedFeature, string>> = {
    match: "See how well you match. Free with an account.",
    score: "Score jobs against your profile. Free with an account.",
    autoScore: "Auto-score new jobs against your profile. Free with an account.",
    suggest: "Get search ideas that fit your profile. Free with an account.",
    tailor: "Tailor your CV to this job. Free with an account.",
    chat: "Ask Curri about this job. Free with an account.",
    save: "Save jobs for later. Free with an account.",
    hide: "Hide jobs you do not want. Free with an account.",
    viewed: "Hide jobs you have already seen. Free with an account.",
    applied: "Keep track of your applications. Free with an account.",
    savedSearches: "Save searches and run them again. Free with an account.",
  };

  /** Shows `control`'s tooltip on hover, checks it and its description, and that a click still opens the prompt. */
  async function expectTooltip(control: HTMLElement, feature: LockedFeature) {
    expect(control).toHaveAccessibleDescription(TOOLTIPS[feature]);
    fireEvent.mouseOver(control);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(TOOLTIPS[feature] as string);
    // The tooltip does not get in the way of the click.
    fireEvent.click(control);
    await expectPrompt(feature, CARRY_OVER);
    fireEvent.mouseLeave(control);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  }

  const LOCKED_CONTROLS: Array<[string, LockedFeature, () => HTMLElement]> = [
    ["Tailor CV on a card", "tailor", () => within(firstCard()).getByRole("button", { name: "Tailor CV" })],
    ["Score on a card", "score", () => within(firstCard()).getByRole("button", { name: "Score this job" })],
    ["Add to Chat on a card", "chat", () => within(firstCard()).getByRole("button", { name: "Add to Chat" })],
    ["Save on a card", "save", () => within(firstCard()).getByRole("button", { name: "Save job" })],
    ["Mark as applied on a card", "applied", () => within(firstCard()).getByRole("button", { name: "Mark as applied" })],
    ["Not interested on a card", "hide", () => within(firstCard()).getByRole("button", { name: "Not interested" })],
    ["Score jobs", "score", () => screen.getByRole("button", { name: "Score jobs" })],
    ["Save search", "savedSearches", () => screen.getByRole("button", { name: "Save search" })],
    ["Auto-score", "autoScore", () => screen.getByRole("button", { name: "Auto-score" })],
    [
      "Suggest",
      "suggest",
      () => {
        // A visitor can open the describe field; its Suggest is the locked control.
        fireEvent.click(screen.getByRole("button", { name: "Suggest searches with AI" }));
        return screen.getByRole("button", { name: "Suggest more" });
      },
    ],
    ["the Saved tab", "save", () => screen.getByRole("tab", { name: "Saved" })],
    ["the Applied tab", "applied", () => screen.getByRole("tab", { name: "Applied" })],
    ["the Hidden tab", "hide", () => screen.getByRole("tab", { name: "Hidden" })],
    ["the Saved searches tab", "savedSearches", () => screen.getByRole("tab", { name: "Saved searches" })],
  ];

  it.each(LOCKED_CONTROLS)(
    "%s says in its tooltip what it does and that it is free with an account",
    async (_label, feature, control) => {
      renderBoard(SEARCH);

      await expectTooltip(control(), feature);
    }
  );

  it("says in their tooltips what Best match, Match score and the Hide boxes need", async () => {
    renderBoard(SEARCH);

    fireEvent.click(screen.getByRole("button", { name: "Sort: Recently posted" }));
    await expectTooltip(await screen.findByRole("menuitemradio", { name: "Best match" }), "match");

    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const filters = await screen.findByRole("region", { name: "Filters" });
    await expectTooltip(within(filters).getByRole("button", { name: "Match score" }), "match");
    await expectTooltip(within(filters).getByRole("button", { name: "Hide jobs I've viewed" }), "viewed");
  });

  it.each(LOCKED_CONTROLS)(
    "%s opens the sign-up prompt that names it, and focus comes back",
    async (_label, feature, control) => {
      renderBoard(SEARCH);

      const button = control();
      expect(button).toHaveAttribute("aria-haspopup", "dialog");
      button.focus();
      fireEvent.click(button);
      await expectPrompt(feature, CARRY_OVER);
      await waitFor(() => expect(button).toHaveFocus());
      // Nothing moved: the view, the URL and the requests are the board's.
      expect(mockHistory).toEqual([SEARCH]);
      expect(calledApi()).toEqual([]);
    }
  );

  it("locks Best match in the sort menu", async () => {
    renderBoard(SEARCH);

    fireEvent.click(screen.getByRole("button", { name: "Sort: Recently posted" }));
    const bestMatch = await screen.findByRole("menuitemradio", { name: "Best match" });
    expect(bestMatch).toHaveAttribute("aria-haspopup", "dialog");
    fireEvent.click(bestMatch);
    await expectPrompt("match", CARRY_OVER);
    expect(mockHistory).toEqual([SEARCH]);
  });

  it("locks Match score and the Hide viewed box in the filters", async () => {
    renderBoard(SEARCH);

    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const filters = await screen.findByRole("region", { name: "Filters" });
    fireEvent.click(within(filters).getByRole("button", { name: "Match score" }));
    await expectPrompt("match", CARRY_OVER);

    expect(within(filters).getByRole("switch", { name: "Hide jobs that may be closed" })).toBeInTheDocument();
    expect(within(filters).queryByRole("switch", { name: "Hide jobs I've viewed" })).not.toBeInTheDocument();
    fireEvent.click(within(filters).getByRole("button", { name: "Hide jobs I've viewed" }));
    await expectPrompt("viewed", CARRY_OVER);
    expect(within(filters).queryByRole("button", { name: "Hide jobs I've applied to" })).not.toBeInTheDocument();
  });

  it("offers a signed-in visitor one way into Jobs For You with the search", async () => {
    mockUseUser.mockReturnValue({ user: { sub: "auth0|1" }, isLoading: false });
    renderBoard(SEARCH);

    fireEvent.click(within(firstCard()).getByRole("button", { name: "Save job" }));
    const dialog = await screen.findByRole("dialog", { name: LOCKED_FEATURES.save.title });
    expect(within(dialog).getByRole("link", { name: "Open in Jobs For You" })).toHaveAttribute("href", CARRY_OVER);
    expect(within(dialog).queryByRole("link", { name: "Sign up free" })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
  });

  it("lets Apply open the company's site, with no Did you apply question", async () => {
    renderBoard();

    fireEvent.click(within(firstCard()).getByRole("button", { name: "Apply" }));
    expect(openSpy).toHaveBeenCalledWith("https://example.com/jobs/1", "_blank", "noopener,noreferrer");
    expect(screen.queryByText(/Did you apply/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("PublicJobsView: the job drawer", () => {
  it("shows no description edit buttons and a locked match card with the job's skills", async () => {
    renderBoard();
    api.getBoardPosting.mockResolvedValue({
      ...itemA,
      job: { ...itemA.job, description: "Short excerpt.", descriptionComplete: false },
    });

    fireEvent.click(screen.getByRole("link", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    await within(drawer).findByText("Short excerpt.");

    expect(within(drawer).queryByRole("button", { name: "Add the full description" })).not.toBeInTheDocument();
    expect(within(drawer).queryByRole("button", { name: "Replace description" })).not.toBeInTheDocument();
    expect(within(drawer).getByRole("list", { name: "Must-have skills" })).toHaveTextContent("React");
    // Apply leads the drawer's actions, the others locked.
    const actions = within(drawer)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label") ?? button.textContent);
    expect(actions.indexOf("Apply")).toBeLessThan(actions.indexOf("Tailor CV"));

    const seeMatch = within(drawer).getByRole("button", { name: "See how you match" });
    expect(seeMatch).toHaveAttribute("aria-haspopup", "dialog");
    fireEvent.click(seeMatch);
    expect(await screen.findByRole("dialog", { name: LOCKED_FEATURES.match.title })).toBeInTheDocument();
  });

  it("says in tooltips what its locked actions do and that they are free with an account", async () => {
    renderBoard();

    fireEvent.click(screen.getByRole("link", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const seeMatch = await within(drawer).findByRole("button", { name: "See how you match" });
    expect(seeMatch).toHaveAccessibleDescription("See how well you match. Free with an account.");
    fireEvent.mouseOver(seeMatch);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("See how well you match. Free with an account.");
    expect(within(drawer).getByRole("button", { name: "Tailor CV" })).toHaveAccessibleDescription(
      "Tailor your CV to this job. Free with an account."
    );
    expect(within(drawer).getByRole("button", { name: "Score this job" })).toHaveAccessibleDescription(
      "Score jobs against your profile. Free with an account."
    );
    expect(within(drawer).getByRole("button", { name: "Add to Chat" })).toHaveAccessibleDescription(
      "Ask Curri about this job. Free with an account."
    );
    expect(within(drawer).getByRole("button", { name: "Save job" })).toHaveAccessibleDescription(
      "Save jobs for later. Free with an account."
    );
    expect(within(drawer).getByRole("button", { name: "Not interested" })).toHaveAccessibleDescription(
      "Hide jobs you do not want. Free with an account."
    );

    fireEvent.click(seeMatch);
    expect(await screen.findByRole("dialog", { name: LOCKED_FEATURES.match.title })).toBeInTheDocument();
  });

  it("flips through a company's jobs in the drawer's bar with no lock", async () => {
    renderBoard();

    fireEvent.click(screen.getByRole("link", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(within(drawer).getByText(/1 of 2 jobs at/)).toBeInTheDocument();
    const next = within(drawer).getByRole("button", { name: "Next job at Acme" });
    expect(next).not.toHaveAttribute("aria-disabled");

    fireEvent.click(next);
    expect(await screen.findByRole("dialog", { name: "Engineer 2" })).toBeInTheDocument();
    expect(mockHistory).toEqual(["", `job=${POSTING_B}`]);
  });
});

describe("PublicJobsView: search", () => {
  it("writes the words and keeps the Location, the filters and the sort, back on page 1", async () => {
    renderBoard("sort=posted&remote=true&page=2&where=AR");

    fireEvent.change(screen.getByRole("textbox", { name: "Search jobs" }), {
      target: { value: "react developer, node" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(pushState).toHaveBeenLastCalledWith(
      null,
      "",
      "/jobs?sort=posted&remote=true&q=react%20developer&q=node&where=AR"
    );
    await waitFor(() =>
      expect(api.getBoardFeed).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: "board",
          q: ["react developer", "node"],
          where: "AR",
          sort: "posted",
          page: 1,
        })
      )
    );
    expect(await screen.findByRole("heading", { level: 1, name: "react developer, node jobs" })).toBeInTheDocument();
  });

  it("runs a search with no words: the latest jobs", async () => {
    renderBoard("q=react");

    fireEvent.click(screen.getByTitle("Remove react"));
    const search = screen.getByRole("button", { name: "Search" });
    expect(search).toBeEnabled();
    fireEvent.click(search);

    expect(pushState).toHaveBeenLastCalledWith(null, "", "/jobs");
    await waitFor(() => expect(api.getBoardFeed).toHaveBeenCalled());
    expect(feedQueries()[0]).not.toHaveProperty("q");
    expect(await screen.findByRole("heading", { level: 1, name: "Latest jobs" })).toBeInTheDocument();
  });

  it("carries the words and the Location in a stack's next batch and in the filters panel", async () => {
    renderBoard("q=react&where=AR", boardFeed({}, 25));

    await waitFor(() =>
      expect(api.getBoardFeed).toHaveBeenCalledWith(
        expect.objectContaining({ scope: "board", q: ["react"], where: "AR", stackKey: "acme" })
      )
    );

    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const filters = await screen.findByRole("region", { name: "Filters" });
    await waitFor(() => expect(api.getBoardFeedFacets).toHaveBeenCalledWith({ q: ["react"], where: "AR" }));
    // A change applies to the list, which keeps the search.
    fireEvent.click(within(filters).getByRole("button", { name: /^Remote/ }));
    await waitFor(() =>
      expect(api.getBoardFeed).toHaveBeenCalledWith(
        expect.objectContaining({ q: ["react"], where: "AR", remote: "true", stack: true })
      )
    );
  });

  it("drops a press of › waiting for more jobs when a locked control opens the prompt", async () => {
    let answerBatch: (page: BoardFeedResponse) => void = () => undefined;
    api.getBoardFeed.mockImplementation((query?: FeedQuery) =>
      query?.stackKey
        ? new Promise<BoardFeedResponse>((resolve) => {
            answerBatch = resolve;
          })
        : Promise.resolve(boardFeed({}, 25))
    );
    renderBoard("q=react", boardFeed({}, 25));
    await waitFor(() => expect(api.getBoardFeed).toHaveBeenCalledWith(expect.objectContaining({ stackKey: "acme" })));

    // The second job is the last one loaded: › waits for the batch.
    fireEvent.click(within(firstCard()).getByRole("button", { name: "Next job at Acme" }));
    expect(within(firstCard()).getByText(/2 of 25 jobs at/)).toBeInTheDocument();
    fireEvent.click(within(firstCard()).getByRole("button", { name: "Next job at Acme" }));

    fireEvent.click(within(firstCard()).getByRole("button", { name: "Save job" }));
    await screen.findByRole("dialog", { name: LOCKED_FEATURES.save.title });
    await act(async () => {
      answerBatch({ items: [itemA, itemB, itemD], total: 25, page: 1, limit: 20, hasMore: true });
    });

    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(within(firstCard()).getByText(/2 of 25 jobs at/)).toBeInTheDocument();
    expect(within(firstCard()).getByRole("link", { name: "Engineer 2" })).toBeInTheDocument();
  });
});

describe("PublicJobsView: a search still looking", () => {
  it("asks again every 5 s while it is still looking, says so, and stops once it is done", async () => {
    jest.useFakeTimers();
    api.getBoardFeed
      .mockResolvedValueOnce(boardFeed({ search: PENDING, total: 4 }))
      .mockResolvedValue(boardFeed({ search: DONE, total: 5 }));
    renderBoard("q=react", boardFeed({ search: PENDING }));

    expect(screen.getByText(STILL_LOOKING_MESSAGE)).toBeInTheDocument();
    await advance(BOARD_POLL_INTERVAL_MS - 100);
    expect(api.getBoardFeed).not.toHaveBeenCalled();
    await advance(100);
    expect(api.getBoardFeed).toHaveBeenCalledTimes(1);
    const live = screen.getByText(/jobs? found/, { selector: "[role='status']" });
    const first = live.textContent;

    await advance(BOARD_POLL_INTERVAL_MS);
    expect(api.getBoardFeed).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(STILL_LOOKING_MESSAGE)).not.toBeInTheDocument();
    // One more job again: new words, or a screen reader would not say it.
    expect(live.textContent).not.toBe(first);
    expect(first).toBe("4 jobs found so far");
    expect(live.textContent).toBe("5 jobs found");

    await advance(30_000);
    expect(api.getBoardFeed).toHaveBeenCalledTimes(2);
  });

  it("stops after 90 s, says nothing of the sites that did not answer, and with 10 filter changes stays under 60 requests a minute", async () => {
    jest.useFakeTimers();
    const askedAt: number[] = [];
    api.getBoardFeed.mockImplementation(async () => {
      askedAt.push(Date.now());
      return boardFeed({ search: PENDING });
    });
    const start = Date.now();
    renderBoard("q=react", boardFeed({ search: PENDING }));

    // Ten changes in the filters panel, while the search polls: each applies to the list itself.
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const filters = await screen.findByRole("region", { name: "Filters" });
    for (let change = 0; change < 10; change += 1) {
      fireEvent.click(within(filters).getByRole("button", { name: change % 2 === 0 ? /^Remote/ : /^On-site/ }));
      await advance(400);
    }

    fireEvent.keyDown(filters, { key: "Escape" });
    await advance(1000);
    expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument();
    await advance(BOARD_POLL_LIMIT_MS + 30_000);
    expect(screen.queryByText(STILL_LOOKING_MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByText(/did not respond|incomplete/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Engineer 1" })).toBeInTheDocument();

    expect(askedAt.length).toBeGreaterThanOrEqual(17);
    expect(Math.max(...askedAt) - start).toBeLessThanOrEqual(BOARD_POLL_LIMIT_MS + BOARD_POLL_INTERVAL_MS);
    // The changes asked for lists, never for counts of their own.
    expect(feedQueries().some((query) => query.remote === "true")).toBe(true);
    expect(feedQueries().some((query) => query.remote === "false")).toBe(true);
    expect(feedQueries().filter((query) => query.limit === 1)).toHaveLength(0);
    for (const at of askedAt) {
      expect(askedAt.filter((other) => other >= at && other < at + 60_000).length).toBeLessThan(60);
    }
  });

  it("says Too many searches on a 429 and keeps the list, never the server's text", async () => {
    jest.useFakeTimers();
    api.getBoardFeed.mockRejectedValue(apiError(429, "ThrottlerException: Too Many Requests"));
    renderBoard("q=react", boardFeed({ search: PENDING }));

    await advance(BOARD_POLL_INTERVAL_MS);
    expect(
      screen.getByText("Too many searches right now. Please wait a minute and try again. Showing earlier results.")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.queryByText(/ThrottlerException/)).not.toBeInTheDocument();
  });

  it("takes nothing from the earlier list when a new list's first request fails", async () => {
    jest.useFakeTimers();
    api.getBoardFeed
      .mockRejectedValueOnce(apiError(429, "ThrottlerException: Too Many Requests"))
      .mockResolvedValue(boardFeed({ search: PENDING, total: 2000 }));
    mockHistory = ["q=react"];
    // No retry by itself: Try again, 60 s later, gives the list its first answer.
    render(
      <SWRConfig value={{ dedupingInterval: 0, shouldRetryOnError: false }}>
        <PublicJobsView initialFeed={initialFor("q=react", boardFeed({ search: PENDING, total: 12 }))} />
      </SWRConfig>
    );
    expect(screen.getByText(STILL_LOOKING_MESSAGE)).toBeInTheDocument();

    // The latest jobs: their first request fails.
    fireEvent.click(screen.getByTitle("Remove react"));
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await advance(0);
    expect(screen.getByText(/^Too many searches right now/)).toBeInTheDocument();
    // The earlier search was still looking; this list is not.
    expect(screen.queryByText(STILL_LOOKING_MESSAGE)).not.toBeInTheDocument();

    await advance(60_000);
    fireEvent.click(screen.getByRole("button", { name: "Try again to load the list" }));
    await advance(0);
    expect(screen.getByText("2000 jobs")).toBeInTheDocument();
    expect(screen.getByText(STILL_LOOKING_MESSAGE)).toBeInTheDocument();
    // Its first answer: nothing to say, and no 12 to count from.
    expect(screen.queryByText(/jobs? found/, { selector: "[role='status']" })).not.toBeInTheDocument();

    // Its 90 s run from that answer, not from the failure.
    await advance(BOARD_POLL_LIMIT_MS - 30_000);
    expect(screen.getByText(STILL_LOOKING_MESSAGE)).toBeInTheDocument();
  });

  it("gives fixed words when the board cannot be loaded", async () => {
    api.getBoardFeed.mockRejectedValue(apiError(500, "TypeError: cannot read properties of undefined"));
    renderBoard("q=react", null);

    expect(
      await screen.findByText("Job search is temporarily unavailable. Please try again in a few minutes.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/TypeError/)).not.toBeInTheDocument();
  });

  it("says the search is unavailable, not that nothing was found, when no job site answered", async () => {
    renderBoard(
      "q=react",
      boardFeed({
        items: [],
        total: 0,
        stacks: [],
        stackTotal: 0,
        search: { pending: false, degraded: true, unavailable: true },
      })
    );

    expect(screen.getByRole("heading", { name: "Search unavailable" })).toBeInTheDocument();
    expect(screen.queryByText(/No jobs found/)).not.toBeInTheDocument();
  });

  it.each([
    ["some job sites failed", { pending: false, degraded: true, unavailable: false }],
    ["every job site failed", { pending: false, degraded: true, unavailable: true }],
  ])("shows the jobs it has with no notice when %s", (_label, search) => {
    renderBoard("q=react", boardFeed({ search }));

    expect(screen.getByRole("link", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.queryByText(/did not respond|incomplete|unavailable/i)).not.toBeInTheDocument();
  });

  it("names an empty board plainly, with and without words", async () => {
    const empty = boardFeed({ items: [], total: 0, stacks: [], stackTotal: 0 });
    const { unmount } = renderBoard("", empty);
    expect(screen.getByRole("heading", { name: "No jobs yet" })).toBeInTheDocument();
    expect(screen.getByText("Try again soon.")).toBeInTheDocument();
    unmount();

    renderBoard("q=react", empty);
    expect(screen.getByRole("heading", { name: "No jobs found" })).toBeInTheDocument();
    expect(screen.getByText("Try other words or remove a filter.")).toBeInTheDocument();
  });
});

describe("PublicJobsView: the board's stats", () => {
  const STATS: BoardStats = {
    jobs: 21509,
    companies: 1966,
    checkedAt: "2026-10-15T06:30:00.000Z",
    computedAt: "2026-10-15T20:00:00.000Z",
  };
  const STATS_LINE =
    "21,509 open jobs from 1,966 companies. Updated daily; company job boards last checked Oct 15, 2026.";
  /** The paragraph that holds the stats line, by its date. */
  const statsLine = () => screen.getByText("Oct 15, 2026").closest("p") as HTMLElement;

  it("says how big the whole board is right under the h1, also on a search", () => {
    const { unmount } = renderBoard("", boardFeed(), STATS);
    const heading = screen.getByRole("heading", { level: 1, name: "Latest jobs" });
    expect(statsLine()).toHaveTextContent(STATS_LINE);
    expect(heading.nextElementSibling).toBe(statsLine());
    expect(screen.getByText("Oct 15, 2026")).toHaveAttribute("dateTime", STATS.checkedAt);
    unmount();

    renderBoard("q=react", boardFeed(), STATS);
    expect(screen.getByRole("heading", { level: 1, name: "react jobs" })).toBeInTheDocument();
    expect(statsLine()).toHaveTextContent(STATS_LINE);
  });

  it("leaves the line out without stats", () => {
    renderBoard();
    expect(screen.queryByText(/open jobs from/)).not.toBeInTheDocument();
  });

  it("names the board's size in the sign-up prompt", async () => {
    renderBoard("", boardFeed(), STATS);

    fireEvent.click(within(firstCard()).getByRole("button", { name: "Save job" }));
    const dialog = await screen.findByRole("dialog", { name: LOCKED_FEATURES.save.title });
    expect(within(dialog).getByText("21,509 open jobs from 1,966 companies, free to search.")).toBeInTheDocument();
    // The prompt still describes itself by the feature's line.
    expect(dialog).toHaveAccessibleDescription(LOCKED_FEATURES.save.line);
  });

  it("says the latest jobs are the newest ones when the board cut them, one size with or without filters", async () => {
    const { unmount } = renderBoard("", boardFeed({ baseCapped: true, total: 1987, baseTotal: 1987 }));
    expect(screen.getByText("Newest 1,987 jobs")).toBeInTheDocument();
    unmount();

    const filtered = renderBoard("remote=true", boardFeed({ baseCapped: true, total: 45, baseTotal: 1987 }));
    expect(screen.getByText("45 of the newest 1,987 jobs")).toBeInTheDocument();
    // The filters panel's count says so too.
    fireEvent.click(screen.getByRole("button", { name: "Filters, 1 active" }));
    const panel = await screen.findByRole("region", { name: "Filters" });
    expect(within(panel).getByRole("heading", { name: "Filters" }).nextElementSibling).toHaveTextContent(
      /^45 jobsof the newest 1,987$/
    );
    filtered.unmount();

    renderBoard("q=react", boardFeed({ baseCapped: true, total: 3, baseTotal: 1987 }));
    expect(screen.getByText("3 jobs")).toBeInTheDocument();
  });

  it("falls back to its own numbers when the board does not send the list's size", () => {
    const { unmount } = renderBoard("", boardFeed({ baseCapped: true, total: 1987 }));
    expect(screen.getByText("Newest 1,987 jobs")).toBeInTheDocument();
    unmount();

    renderBoard("remote=true", boardFeed({ baseCapped: true, total: 45 }));
    expect(screen.getByText("45 of the newest 2,000 jobs")).toBeInTheDocument();
  });
});
