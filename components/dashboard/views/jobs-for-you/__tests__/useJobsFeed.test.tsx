import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig, useSWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type {
  FeedFacets,
  FeedItem,
  FeedQuery,
  FeedResponse,
  JobListing,
  JobState,
  JobStateResponse,
  SavedJobSearch,
} from "@/types/jobs.types";
import {
  feedFacetsKey,
  feedKey,
  isFeedKey,
  isStackBatchKey,
  revalidateFeeds,
  useFeedFacets,
  useJobsFeed,
  useStackBatch,
} from "../hooks/useJobsFeed";
import { useJobStateActions } from "../hooks/useJobStateActions";
import { usePostingDetail } from "../hooks/usePostingDetail";
import { useSavedSearches } from "../hooks/useSavedSearches";
import { useSearchStatus } from "../hooks/useSearchStatus";

jest.mock("@/lib/api/jobs");

const api = jobsApi as jest.Mocked<typeof jobsApi>;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

const ALL: FeedQuery = { view: "all", sort: "found", page: 1 };
const SAVED: FeedQuery = { view: "saved", sort: "found", page: 1 };
const HIDDEN: FeedQuery = { view: "hidden", sort: "found", page: 1 };

const makeJob = (index: number): JobListing => ({
  id: `job-${index}`,
  source: "fixture",
  title: `Engineer ${index}`,
  company: `Company ${index}`,
  description: "Snippet",
  url: `https://example.com/jobs/${index}`,
  location: "Remote",
  postedDate: "2026-10-01T00:00:00.000Z",
});

const makeItem = (index: number, state: Partial<JobState> = {}): FeedItem => ({
  postingId: `posting-${index}`,
  job: makeJob(index),
  state: {
    firstFoundAt: "2026-10-07T00:00:00.000Z",
    lastFoundAt: "2026-10-07T00:00:00.000Z",
    seenAt: null,
    savedAt: null,
    hiddenAt: null,
    appliedAt: null,
    tailoredCvId: null,
    ...state,
  },
  isNew: true,
  isStale: false,
  providerLastSeenAt: "2026-10-07T00:00:00.000Z",
  match: null,
  scoreOutdated: false,
  outdatedReason: null,
  scorable: true,
});

const makeFeed = (items: FeedItem[]): FeedResponse => ({
  items,
  total: items.length,
  page: 1,
  limit: 20,
  hasMore: false,
  counts: { new: items.length, saved: 0, applied: 0, hidden: 0 },
});

const stateResponse = (item: FeedItem, state: Partial<JobState>): JobStateResponse => ({
  postingId: item.postingId,
  state: { ...item.state, ...state },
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

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

/** Keeps every later feed request pending, so assertions see only the cache writes. */
const holdFeedRequests = () => api.getFeed.mockImplementation(() => new Promise(() => undefined));

beforeEach(() => {
  jest.clearAllMocks();
});

describe("useJobsFeed", () => {
  it("builds tuple keys from the query", () => {
    expect(feedKey(ALL)).toEqual(["jobs-feed", JSON.stringify(ALL)]);
    expect(isFeedKey(feedKey(ALL))).toBe(true);
    expect(isFeedKey("jobs-feed")).toBe(false);
    expect(isFeedKey(["jobs-posting", "x"])).toBe(false);
    // Facets share the prefix but are not feed pages (no optimistic page patches).
    expect(feedFacetsKey("saved")).toEqual(["jobs-feed", "facets", "saved"]);
    expect(isFeedKey(feedFacetsKey("all"))).toBe(false);
  });

  it("loads the facets of a view only while asked, and revalidateFeeds refreshes them too", async () => {
    const facets = (total: number): FeedFacets => ({
      total,
      workplace: { remote: 1, onsite: total - 1 },
      employmentTypes: { FULLTIME: total, PARTTIME: 0, CONTRACTOR: 0, INTERN: 0 },
      seniorities: { intern: 0, entry: 0, mid: total, senior: 0, lead: 0, director: 0 },
      withSalary: 0,
      matchTiers: { strong: 0, moderate: 0, weak: 0, unscored: total },
      companies: [{ value: "Acme", count: total }],
      locations: [],
      countries: [],
      worldwide: 0,
      reachUnknown: 0,
    });
    api.getFeedFacets.mockResolvedValueOnce(facets(3)).mockResolvedValueOnce(facets(4));
    const { result, rerender } = renderHook(
      ({ view }: { view: "all" | "saved" | null }) => ({ facets: useFeedFacets(view), config: useSWRConfig() }),
      { wrapper, initialProps: { view: null as "all" | "saved" | null } }
    );
    expect(api.getFeedFacets).not.toHaveBeenCalled();

    rerender({ view: "saved" });
    await waitFor(() => expect(result.current.facets.facets?.total).toBe(3));
    expect(api.getFeedFacets).toHaveBeenCalledWith("saved");

    await act(async () => {
      await revalidateFeeds(result.current.config.mutate);
    });
    await waitFor(() => expect(result.current.facets.facets?.total).toBe(4));
    expect(api.getFeedFacets).toHaveBeenCalledTimes(2);
  });

  it("loads a page, fetches nothing without a query and keeps the previous page while the next loads", async () => {
    api.getFeed.mockResolvedValueOnce(makeFeed([makeItem(1)]));
    const { result, rerender } = renderHook(
      ({ query }: { query: FeedQuery | null }) => useJobsFeed(query),
      { wrapper, initialProps: { query: null as FeedQuery | null } }
    );
    expect(api.getFeed).not.toHaveBeenCalled();
    expect(result.current.items).toEqual([]);

    rerender({ query: ALL });
    await waitFor(() => expect(result.current.items[0]?.postingId).toBe("posting-1"));
    expect(api.getFeed).toHaveBeenCalledWith(ALL);

    const next = deferred<FeedResponse>();
    api.getFeed.mockReturnValueOnce(next.promise);
    rerender({ query: { ...ALL, page: 2 } });
    expect(result.current.items[0]?.postingId).toBe("posting-1");

    await act(async () => next.resolve(makeFeed([makeItem(2)])));
    expect(result.current.items[0]?.postingId).toBe("posting-2");
    expect(api.getFeed).toHaveBeenLastCalledWith({ ...ALL, page: 2 });
  });

  it("revalidateFeeds refetches every mounted feed page", async () => {
    api.getFeed.mockImplementation(async (query) => makeFeed([makeItem(query?.view === "saved" ? 2 : 1)]));
    const { result } = renderHook(
      () => ({ all: useJobsFeed(ALL), saved: useJobsFeed(SAVED), config: useSWRConfig() }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.saved.items).toHaveLength(1));
    await waitFor(() => expect(result.current.all.items).toHaveLength(1));
    expect(api.getFeed).toHaveBeenCalledTimes(2);

    await act(async () => {
      await revalidateFeeds(result.current.config.mutate);
    });
    expect(api.getFeed).toHaveBeenCalledTimes(4);
  });
});

describe("revalidateFeeds and the stacks' batches", () => {
  const BATCH: FeedQuery = { view: "all", sort: "found", page: 1, limit: 20, stackKey: "acme" };
  /** The `getFeed` calls made with this query. */
  const callsOf = (query: FeedQuery) =>
    api.getFeed.mock.calls.filter(([called]) => JSON.stringify(called) === JSON.stringify(query)).length;

  it("tells a stack batch's key from a page's", () => {
    expect(isStackBatchKey(feedKey(BATCH))).toBe(true);
    expect(isStackBatchKey(feedKey(ALL))).toBe(false);
    expect(isStackBatchKey(feedFacetsKey("all"))).toBe(false);
  });

  it("can leave the batches out (a run's progress), and refreshes them by default", async () => {
    api.getFeed.mockImplementation(async (query) => makeFeed([makeItem(query?.stackKey ? 2 : 1)]));
    const { result } = renderHook(
      () => ({ page: useJobsFeed(ALL), batch: useStackBatch(BATCH), config: useSWRConfig() }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.batch.data?.items).toHaveLength(1));
    await waitFor(() => expect(result.current.page.items).toHaveLength(1));
    expect(callsOf(ALL)).toBe(1);
    expect(callsOf(BATCH)).toBe(1);

    await act(async () => {
      await revalidateFeeds(result.current.config.mutate, { stackBatches: false });
    });
    expect(callsOf(ALL)).toBe(2);
    expect(callsOf(BATCH)).toBe(1);

    await act(async () => {
      await revalidateFeeds(result.current.config.mutate);
    });
    expect(callsOf(ALL)).toBe(3);
    expect(callsOf(BATCH)).toBe(2);
  });
});

describe("useJobStateActions", () => {
  const first = makeItem(1, { savedAt: "2026-10-07T01:00:00.000Z" });
  const second = makeItem(2);

  async function renderInbox() {
    api.getFeed.mockImplementation(async (query) =>
      query?.view === "saved" ? makeFeed([first]) : makeFeed([first, second])
    );
    api.getPosting.mockResolvedValue(first);
    const hook = renderHook(
      () => ({
        all: useJobsFeed(ALL),
        saved: useJobsFeed(SAVED),
        detail: usePostingDetail(first.postingId),
        actions: useJobStateActions(),
      }),
      { wrapper }
    );
    await waitFor(() => expect(hook.result.current.all.items).toHaveLength(2));
    await waitFor(() => expect(hook.result.current.saved.items).toHaveLength(1));
    await waitFor(() => expect(hook.result.current.detail.item).not.toBeNull());
    return hook;
  }

  it("hide removes the item from the all view at once, patches the other views and the detail, then revalidates", async () => {
    const { result } = await renderInbox();
    const pending = deferred<JobStateResponse>();
    api.hidePosting.mockReturnValueOnce(pending.promise);
    holdFeedRequests();
    const feedCalls = api.getFeed.mock.calls.length;

    let hiding: Promise<void> | undefined;
    act(() => {
      hiding = result.current.actions.hide(first.postingId);
    });
    await waitFor(() => expect(result.current.all.items.map((item) => item.postingId)).toEqual(["posting-2"]));
    expect(result.current.all.total).toBe(1);
    // Saved items stay in the saved view even when hidden.
    expect(result.current.saved.items[0].state.hiddenAt).not.toBeNull();
    expect(result.current.saved.items[0].isNew).toBe(false);
    expect(result.current.detail.item?.state.hiddenAt).not.toBeNull();
    expect(api.getFeed).toHaveBeenCalledTimes(feedCalls);

    await act(async () => {
      pending.resolve(stateResponse(first, { hiddenAt: "2026-10-08T10:00:00.000Z" }));
      await hiding;
    });
    expect(api.hidePosting).toHaveBeenCalledWith(first.postingId);
    expect(api.getFeed).toHaveBeenCalledTimes(feedCalls + 2);
  });

  it("rolls the patch back and rejects when the request fails", async () => {
    const { result } = await renderInbox();
    api.hidePosting.mockRejectedValueOnce(apiError(404, { code: "JOB_NOT_FOUND", message: "gone" }));
    holdFeedRequests();

    await act(async () => {
      await expect(result.current.actions.hide(first.postingId)).rejects.toThrow("request failed");
    });
    expect(result.current.all.items.map((item) => item.postingId)).toEqual(["posting-1", "posting-2"]);
    expect(result.current.all.total).toBe(2);
    expect(result.current.saved.items[0]).toEqual(first);
    expect(result.current.detail.item).toEqual(first);
  });

  it("unsave removes the item from the saved view and keeps it in all", async () => {
    const { result } = await renderInbox();
    api.unsavePosting.mockResolvedValueOnce(stateResponse(first, { savedAt: null }));
    holdFeedRequests();

    await act(async () => {
      await result.current.actions.toggleSave(first, false);
    });
    expect(api.unsavePosting).toHaveBeenCalledWith(first.postingId);
    expect(result.current.saved.items).toEqual([]);
    expect(result.current.saved.total).toBe(0);
    expect(result.current.all.items[0].state.savedAt).toBeNull();
  });

  it("unhide removes the item from the hidden view", async () => {
    const hidden = makeItem(3, { hiddenAt: "2026-10-07T02:00:00.000Z" });
    api.getFeed.mockResolvedValue(makeFeed([hidden]));
    api.unhidePosting.mockResolvedValueOnce(stateResponse(hidden, { hiddenAt: null }));
    const { result } = renderHook(
      () => ({ hidden: useJobsFeed(HIDDEN), actions: useJobStateActions() }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.hidden.items).toHaveLength(1));
    holdFeedRequests();

    await act(async () => {
      await result.current.actions.unhide(hidden.postingId);
    });
    expect(result.current.hidden.items).toEqual([]);
  });

  it("markSeen is fire-and-forget, once per posting per mount, and ends New", async () => {
    const { result } = await renderInbox();
    api.markSeen.mockResolvedValue(stateResponse(second, { seenAt: "2026-10-08T10:00:00.000Z" }));
    holdFeedRequests();

    act(() => {
      result.current.actions.markSeen(second.postingId);
      result.current.actions.markSeen(second.postingId);
    });
    await waitFor(() => expect(result.current.all.items[1].isNew).toBe(false));
    expect(result.current.all.items[1].state.seenAt).not.toBeNull();
    expect(api.markSeen).toHaveBeenCalledTimes(1);
  });

  it("markApplied takes the item out of the all view, as hide does", async () => {
    const { result } = await renderInbox();
    const before = result.current.all.total;
    api.markApplied.mockResolvedValue(stateResponse(second, { appliedAt: "2026-10-08T10:00:00.000Z" }));
    holdFeedRequests();

    await act(async () => {
      await result.current.actions.markApplied(second.postingId);
    });
    expect(api.markApplied).toHaveBeenCalledWith(second.postingId);
    expect(result.current.all.items.map((item) => item.postingId)).not.toContain(second.postingId);
    expect(result.current.all.total).toBe(before - 1);
  });

  it("unmarkApplied removes the item from the applied view", async () => {
    const applied = makeItem(3, { appliedAt: "2026-10-07T02:00:00.000Z" });
    api.getFeed.mockResolvedValue(makeFeed([applied]));
    api.unmarkApplied.mockResolvedValueOnce(stateResponse(applied, { appliedAt: null }));
    const { result } = renderHook(
      () => ({ applied: useJobsFeed({ view: "applied", sort: "found", page: 1 }), actions: useJobStateActions() }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.applied.items).toHaveLength(1));
    holdFeedRequests();

    await act(async () => {
      await result.current.actions.unmarkApplied(applied.postingId);
    });
    expect(api.unmarkApplied).toHaveBeenCalledWith(applied.postingId);
    expect(result.current.applied.items).toEqual([]);
  });

  it("a failed markSeen only undoes the patch", async () => {
    const { result } = await renderInbox();
    api.markSeen.mockRejectedValueOnce(apiError(500, "boom"));
    holdFeedRequests();

    act(() => result.current.actions.markSeen(second.postingId));
    await waitFor(() => expect(api.markSeen).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.all.items[1]).toEqual(second));
  });

  describe("on a page stacked by company", () => {
    const STACKED: FeedQuery = { ...ALL, stack: true };
    /** Acme: 2 of its 6 jobs held on the page; Globex: its only job. */
    const stackedFeed = (): FeedResponse => ({
      ...makeFeed([makeItem(1), makeItem(2), makeItem(3)]),
      total: 7,
      stacks: [
        { key: "acme", company: "Acme", total: 6, postingIds: ["posting-1", "posting-2"] },
        { key: "globex", company: "Globex", total: 1, postingIds: ["posting-3"] },
      ],
      stackTotal: 2,
    });

    async function renderStacked() {
      api.getFeed.mockResolvedValue(stackedFeed());
      const hook = renderHook(() => ({ feed: useJobsFeed(STACKED), actions: useJobStateActions() }), { wrapper });
      await waitFor(() => expect(hook.result.current.feed.items).toHaveLength(3));
      holdFeedRequests();
      return hook;
    }

    it("a hidden job leaves its stack: the stack's total and the page's total go down by one", async () => {
      const { result } = await renderStacked();
      api.hidePosting.mockResolvedValueOnce(stateResponse(makeItem(1), { hiddenAt: "2026-10-08T10:00:00.000Z" }));

      await act(async () => {
        await result.current.actions.hide("posting-1");
      });
      const data = result.current.feed.data;
      expect(data?.items.map((item) => item.postingId)).toEqual(["posting-2", "posting-3"]);
      expect(data?.total).toBe(6);
      expect(data?.stacks).toEqual([
        { key: "acme", company: "Acme", total: 5, postingIds: ["posting-2"] },
        { key: "globex", company: "Globex", total: 1, postingIds: ["posting-3"] },
      ]);
      expect(data?.stackTotal).toBe(2);
    });

    it("a stack left with none of its jobs goes, and stackTotal goes down by one", async () => {
      const { result } = await renderStacked();
      api.hidePosting.mockResolvedValueOnce(stateResponse(makeItem(3), { hiddenAt: "2026-10-08T10:00:00.000Z" }));

      await act(async () => {
        await result.current.actions.hide("posting-3");
      });
      const data = result.current.feed.data;
      expect(data?.stacks?.map((stack) => stack.key)).toEqual(["acme"]);
      expect(data?.stackTotal).toBe(1);
      expect(data?.total).toBe(6);
    });

    it("a stack whose held jobs are all hidden stays while it has others (loaded in batches or on the server)", async () => {
      const { result } = await renderStacked();
      api.hidePosting.mockImplementation(async (postingId) => ({ postingId, state: makeItem(1, { hiddenAt: "2026-10-08T10:00:00.000Z" }).state }));

      await act(async () => {
        await result.current.actions.hide("posting-1");
        await result.current.actions.hide("posting-2");
      });
      const data = result.current.feed.data;
      expect(data?.stacks).toEqual([
        { key: "acme", company: "Acme", total: 4, postingIds: [] },
        { key: "globex", company: "Globex", total: 1, postingIds: ["posting-3"] },
      ]);
      expect(data?.stackTotal).toBe(2);
      expect(data?.total).toBe(5);
    });

    it("a save keeps the job in its stack", async () => {
      const { result } = await renderStacked();
      api.savePosting.mockResolvedValueOnce(stateResponse(makeItem(2), { savedAt: "2026-10-08T10:00:00.000Z" }));

      await act(async () => {
        await result.current.actions.save("posting-2");
      });
      expect(result.current.feed.data?.stacks).toEqual(stackedFeed().stacks);
      expect(result.current.feed.items[1].state.savedAt).not.toBeNull();
    });

    it("rolls the stacks back when the request fails", async () => {
      const { result } = await renderStacked();
      api.hidePosting.mockRejectedValueOnce(apiError(500, "boom"));

      await act(async () => {
        await expect(result.current.actions.hide("posting-3")).rejects.toThrow("request failed");
      });
      expect(result.current.feed.data).toEqual(stackedFeed());
    });
  });
});

describe("usePostingDetail", () => {
  it("shows the card's item until the full posting arrives, and nothing while closed", async () => {
    const card = makeItem(1);
    const full = { ...card, job: { ...card.job, description: "Full description" } };
    const pending = deferred<FeedItem>();
    api.getPosting.mockReturnValueOnce(pending.promise);
    const { result, rerender } = renderHook(
      ({ id }: { id: string | null }) => usePostingDetail(id, card),
      { wrapper, initialProps: { id: null as string | null } }
    );
    expect(result.current.item).toBeNull();
    expect(api.getPosting).not.toHaveBeenCalled();

    rerender({ id: card.postingId });
    expect(result.current.item?.job.description).toBe("Snippet");
    await waitFor(() => expect(api.getPosting).toHaveBeenCalledWith(card.postingId));
    await act(async () => pending.resolve(full));
    expect(result.current.item?.job.description).toBe("Full description");
  });

  it.each([
    ["a 404 (not in the feed)", apiError(404, { code: "JOB_NOT_FOUND", message: "gone" })],
    ["a 400 (the id is not a UUID)", apiError(400, { message: ["Validation failed (uuid is expected)"] })],
  ])("reports %s as notFound and does not retry it", async (_label, error) => {
    jest.useFakeTimers();
    try {
      api.getPosting.mockReset();
      api.getPosting.mockRejectedValue(error);
      const { result } = renderHook(() => usePostingDetail("posting-9"), { wrapper });
      await waitFor(() => expect(result.current.notFound).toBe(true));
      await act(async () => {
        await jest.advanceTimersByTimeAsync(60000);
      });
      expect(api.getPosting).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("useSavedSearches", () => {
  const saved: SavedJobSearch = {
    id: "saved-1",
    name: "Frontend",
    queries: ["React"],
    locations: [],
    filters: null,
    sort: "match",
    aiQueryKeys: [],
    createdAt: "2026-10-08T10:00:00.000Z",
    updatedAt: "2026-10-08T10:00:00.000Z",
  };

  it("save flushes the draft first, then lists the new search first", async () => {
    api.listSavedSearches.mockResolvedValue([]);
    api.createSavedSearch.mockResolvedValueOnce(saved);
    const flush = jest.fn(() => Promise.resolve());
    const { result } = renderHook(() => useSavedSearches({ flush }), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.save("Frontend");
    });
    expect(flush.mock.invocationCallOrder[0]).toBeLessThan(
      api.createSavedSearch.mock.invocationCallOrder[0]
    );
    expect(api.createSavedSearch).toHaveBeenCalledWith({ name: "Frontend" });
    expect(result.current.savedSearches).toEqual([saved]);
  });

  it("delete is optimistic and comes back when it fails", async () => {
    api.listSavedSearches.mockResolvedValue([saved]);
    api.deleteSavedSearch.mockRejectedValueOnce(apiError(500, "boom"));
    const { result } = renderHook(() => useSavedSearches(), { wrapper });
    await waitFor(() => expect(result.current.savedSearches).toHaveLength(1));

    await act(async () => {
      await expect(result.current.remove("saved-1")).rejects.toThrow("request failed");
    });
    expect(result.current.savedSearches).toEqual([saved]);
  });

  it("deleting a search that no longer exists succeeds and loads the list again", async () => {
    const other = { ...saved, id: "saved-2", name: "Backend" };
    api.listSavedSearches.mockResolvedValueOnce([saved, other]).mockResolvedValue([other]);
    api.deleteSavedSearch.mockRejectedValueOnce(apiError(404, { code: "SAVED_SEARCH_NOT_FOUND" }));
    const { result } = renderHook(() => useSavedSearches(), { wrapper });
    await waitFor(() => expect(result.current.savedSearches).toHaveLength(2));

    await act(async () => {
      await result.current.remove("saved-1");
    });
    expect(result.current.savedSearches).toEqual([other]);
    await waitFor(() => expect(api.listSavedSearches).toHaveBeenCalledTimes(2));
  });

  it("running a search that no longer exists loads the list again and rejects", async () => {
    api.listSavedSearches.mockResolvedValueOnce([saved]).mockResolvedValue([]);
    api.applySavedSearch.mockRejectedValueOnce(apiError(404, { code: "SAVED_SEARCH_NOT_FOUND" }));
    const { result } = renderHook(() => useSavedSearches(), { wrapper });
    await waitFor(() => expect(result.current.savedSearches).toHaveLength(1));

    await act(async () => {
      await expect(result.current.apply("saved-1")).rejects.toThrow("request failed");
    });
    await waitFor(() => expect(result.current.savedSearches).toEqual([]));
    expect(api.listSavedSearches).toHaveBeenCalledTimes(2);
  });
});

describe("useSearchStatus", () => {
  /** SWR's default `focusThrottleInterval`. */
  const SWR_FOCUS_THROTTLE_MS = 5000;

  it("loads the status through the jobs API", async () => {
    api.getSearchStatus.mockResolvedValueOnce({
      freeMatchAvailable: true,
      freeMatchUsed: false,
      profileSectionsFilled: 4,
      profileSectionsRequired: 3,
      freeMatchJobLimit: 25,
      paidMatchJobLimit: 50,
      savedSearchesCount: 0,
      hasPreviousSearch: true,
      lastCompletedRun: null,
      providers: ["fixture"],
    });
    const { result } = renderHook(() => useSearchStatus(), { wrapper });
    await waitFor(() => expect(result.current.status?.freeMatchAvailable).toBe(true));
  });

  it("reads the free scores left again when the tab regains focus, at most once per focus throttle", async () => {
    const status = (freeScoresLeft: number) => ({
      freeScoresLeft,
      freeScoresTotal: 25,
      freeMatchAvailable: freeScoresLeft > 0,
      freeMatchUsed: freeScoresLeft === 0,
      profileSectionsFilled: 4,
      profileSectionsRequired: 3,
      freeMatchJobLimit: 25,
      paidMatchJobLimit: 50,
      savedSearchesCount: 0,
      hasPreviousSearch: true,
      lastCompletedRun: null,
      providers: ["fixture"],
    });
    /** Focuses the window `afterMs` from now. */
    const focusAfter = async (afterMs: number) => {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(afterMs);
        window.dispatchEvent(new Event("focus"));
        await jest.advanceTimersByTimeAsync(0);
      });
    };
    jest.useFakeTimers();
    try {
      // Used up in another tab meanwhile.
      api.getSearchStatus.mockResolvedValueOnce(status(3)).mockResolvedValue(status(0));
      const { result } = renderHook(() => useSearchStatus(), { wrapper });
      await waitFor(() => expect(result.current.status?.freeScoresLeft).toBe(3));

      // SWR's default focus throttle (5 s) counts from the mount.
      await focusAfter(SWR_FOCUS_THROTTLE_MS + 1);
      await waitFor(() => expect(result.current.status?.freeScoresLeft).toBe(0));
      expect(api.getSearchStatus).toHaveBeenCalledTimes(2);

      await focusAfter(1000);
      expect(api.getSearchStatus).toHaveBeenCalledTimes(2);
      await focusAfter(SWR_FOCUS_THROTTLE_MS);
      expect(api.getSearchStatus).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
  });
});
