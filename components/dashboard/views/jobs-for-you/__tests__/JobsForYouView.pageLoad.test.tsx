// Shared mocks, fixtures and helpers: see JobsForYouView.harness.tsx. Import it first.
import {
  PATH,
  setHistory,
  mockCurrentSearch,
  mockRouter,
  mockFetchBalance,
  mockShowSnackbar,
  api,
  POSTING_A,
  POSTING_B,
  FOUND_AT,
  makeState,
  makeItem,
  makeFeed,
  makeStatus,
  firstTimeStatus,
  makeDraft,
  makeSearchRun,
  makeMatchRun,
  paidEstimate,
  active,
  apiError,
  script,
  advance,
  calledApi,
  renderView,
  itemA,
  itemB,
  mockBrowserLanguages,
  DRAFT_SAVE_DEBOUNCE_MS,
  RUN_POLL_INTERVAL_MS,
} from "./JobsForYouView.harness";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { FeedItem, SavedJobSearch, SearchDraft, SearchRun } from "@/types/jobs.types";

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
    setHistory("", "remote=true");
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

  it("shows a running search's jobs as they are found, then the final list once it ends", async () => {
    jest.useFakeTimers();
    api.getSearchStatus.mockResolvedValue(makeStatus());
    const running = makeSearchRun({ status: "running", finishedAt: null, postingsFound: 0, newPostings: 0 });
    api.getLatestSearchRun.mockImplementation(
      script(
        { run: running },
        { run: { ...running, postingsFound: 1 } },
        { run: { ...running, postingsFound: 1 } },
        { run: makeSearchRun({ postingsFound: 2, newPostings: 2 }) }
      )
    );
    // The server writes the run's jobs while it goes on: the feed holds what was found so far.
    let found: FeedItem[] = [];
    api.getFeed.mockImplementation(() => Promise.resolve(makeFeed(found)));
    renderView();

    expect(await screen.findByText("Searching for jobs")).toBeInTheDocument();
    expect(screen.getByText("Jobs show up here as they are found.")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();

    // A site answered: the run's count grew, so the list is read again and the job shows under the banner.
    found = [itemA()];
    const feedCalls = api.getFeed.mock.calls.length;
    await advance(RUN_POLL_INTERVAL_MS);
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(api.getFeed.mock.calls.length).toBeGreaterThan(feedCalls);
    expect(screen.getByText("Searching 2 searches...")).toBeInTheDocument();
    expect(screen.queryByText("Searching for jobs")).not.toBeInTheDocument();

    // The count did not change: no new read for it.
    const afterGrowth = api.getFeed.mock.calls.length;
    await advance(RUN_POLL_INTERVAL_MS);
    expect(api.getFeed.mock.calls.length).toBe(afterGrowth);

    found = [itemA(), itemB()];
    await advance(RUN_POLL_INTERVAL_MS);
    expect(await screen.findByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.queryByText("Searching 2 searches...")).not.toBeInTheDocument();
  });

  it("says a running search is still looking with filters on too, never that no job matches them yet", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus());
    api.getLatestSearchRun.mockResolvedValue({
      run: makeSearchRun({ status: "running", finishedAt: null, postingsFound: 0, newPostings: 0 }),
    });
    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView("remote=true");

    expect(await screen.findByText("Searching for jobs")).toBeInTheDocument();
    expect(screen.queryByText("No jobs match these filters")).not.toBeInTheDocument();
  });

  it("does not show the last search's jobs while a new search starts", async () => {
    jest.useFakeTimers();
    api.getSearchDraft.mockResolvedValue(makeDraft());
    api.getLatestSearchRun.mockResolvedValue({ run: makeSearchRun() });
    // A page read before the new search began is the last one's: the new list is not read yet.
    const pending: Array<() => void> = [];
    let started = false;
    api.getFeed.mockImplementation(() =>
      started
        ? new Promise((resolve) => pending.push(() => resolve(makeFeed([itemB()]))))
        : Promise.resolve(makeFeed([itemA()]))
    );
    api.startSearchRun.mockResolvedValue(makeSearchRun({ id: "search-2", status: "queued", finishedAt: null }));
    renderView();

    await screen.findByRole("article", { name: "Engineer 1" });
    const search = screen.getByRole("button", { name: "Search" });
    await waitFor(() => expect(search).toBeEnabled());
    started = true;
    fireEvent.click(search);

    await waitFor(() => expect(pending.length).toBeGreaterThan(0));
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();

    await act(async () => pending.splice(0).forEach((resolve) => resolve()));
    expect(await screen.findByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();
  });

  it("keeps the last search's jobs hidden when a newer reload drops the request that followed the start", async () => {
    jest.useFakeTimers();
    api.getSearchDraft.mockResolvedValue(makeDraft());
    api.getLatestSearchRun.mockResolvedValue({ run: makeSearchRun() });
    const pending: Array<(items: FeedItem[]) => void> = [];
    let started = false;
    api.getFeed.mockImplementation(() =>
      started
        ? new Promise((resolve) => pending.push((items) => resolve(makeFeed(items))))
        : Promise.resolve(makeFeed([itemA()]))
    );
    api.startSearchRun.mockResolvedValue(
      makeSearchRun({ id: "search-2", status: "queued", finishedAt: null, postingsFound: 0, newPostings: 0 })
    );
    renderView();

    await screen.findByRole("article", { name: "Engineer 1" });
    const search = screen.getByRole("button", { name: "Search" });
    await waitFor(() => expect(search).toBeEnabled());
    started = true;
    fireEvent.click(search);
    await waitFor(() => expect(pending.length).toBe(1));

    // The run found jobs: its progress reloads the list while the first request is still out.
    api.getLatestSearchRun.mockResolvedValue({
      run: makeSearchRun({ id: "search-2", status: "running", finishedAt: null, postingsFound: 3, newPostings: 3 }),
    });
    await advance(RUN_POLL_INTERVAL_MS);
    await waitFor(() => expect(pending.length).toBe(2));
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();

    // The first request ends, dropped for the newer one: the cache still holds the last search's page.
    await act(async () => pending[0]([itemA()]));
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();

    await act(async () => pending[1]([itemB()]));
    expect(await screen.findByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();
  });

  it("keeps the last search's jobs hidden until the reload that follows a 409 SEARCH_IN_PROGRESS returns", async () => {
    jest.useFakeTimers();
    api.getSearchDraft.mockResolvedValue(makeDraft());
    api.getLatestSearchRun.mockResolvedValue({ run: makeSearchRun() });
    const pending: Array<(items: FeedItem[]) => void> = [];
    let started = false;
    api.getFeed.mockImplementation(() =>
      started
        ? new Promise((resolve) => pending.push((items) => resolve(makeFeed(items))))
        : Promise.resolve(makeFeed([itemA()]))
    );
    api.startSearchRun.mockRejectedValue(
      apiError(409, {
        statusCode: 409,
        code: "SEARCH_IN_PROGRESS",
        message: "A search is already running",
        details: { runId: "search-9" },
      })
    );
    renderView();

    await screen.findByRole("article", { name: "Engineer 1" });
    const search = screen.getByRole("button", { name: "Search" });
    await waitFor(() => expect(search).toBeEnabled());
    started = true;
    api.getLatestSearchRun.mockResolvedValue({
      run: makeSearchRun({ id: "search-9", status: "running", finishedAt: null, postingsFound: 0, newPostings: 0 }),
    });
    fireEvent.click(search);

    await waitFor(() => expect(pending.length).toBeGreaterThan(0));
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();

    await act(async () => pending.splice(0).forEach((resolve) => resolve([itemB()])));
    expect(await screen.findByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();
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
