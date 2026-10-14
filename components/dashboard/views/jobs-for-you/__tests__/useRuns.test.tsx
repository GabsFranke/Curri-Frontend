import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type { MatchRun, SearchRun } from "@/types/jobs.types";
import { RUN_POLL_INTERVAL_MS, useSearchRun } from "../hooks/useSearchRun";
import { useMatchRuns } from "../hooks/useMatchRuns";

jest.mock("@/lib/api/jobs");

const api = jobsApi as jest.Mocked<typeof jobsApi>;

/** A fresh SWR cache per mount: a remount is an F5. */
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

/** The app's global retry settings (SwrProvider): SWR gives up on a key after 3 retries. */
const appRetryWrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig
    value={{ provider: () => new Map(), dedupingInterval: 0, errorRetryCount: 3, errorRetryInterval: 5000 }}
  >
    {children}
  </SWRConfig>
);

const FAILED_POLLS = 5;
const RETRY_WINDOW_MS = 10 * 60_000;

const makeSearchRun = (overrides: Partial<SearchRun> = {}): SearchRun => ({
  id: "search-1",
  status: "running",
  queries: ["React"],
  locations: ["AR"],
  filters: {},
  refresh: false,
  providerCalls: 1,
  postingsFound: 0,
  newPostings: 0,
  failures: [],
  error: null,
  freeMatch: null,
  createdAt: "2026-10-08T10:00:00.000Z",
  startedAt: "2026-10-08T10:00:01.000Z",
  finishedAt: null,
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
  free: true,
  postingIds: ["p1", "p2", "p3"],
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

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useSearchRun", () => {
  const running = makeSearchRun();
  const completed = makeSearchRun({
    status: "completed",
    postingsFound: 12,
    newPostings: 5,
    finishedAt: "2026-10-08T10:00:09.000Z",
  });

  it("resumes an active run after an F5, polls it every 2 s and stops at the terminal state", async () => {
    api.getLatestSearchRun.mockImplementation(script({ run: running }));
    const before = renderHook(() => useSearchRun(), { wrapper });
    await waitFor(() => expect(before.result.current.isActive).toBe(true));
    before.unmount();
    await advance(RUN_POLL_INTERVAL_MS * 3);
    // Unmounting cleared the poll timer.
    expect(api.getLatestSearchRun).toHaveBeenCalledTimes(1);

    api.getLatestSearchRun.mockImplementation(
      script({ run: running }, { run: running }, { run: completed })
    );
    const onFinished = jest.fn();
    const { result } = renderHook(() => useSearchRun({ onFinished }), { wrapper });
    await waitFor(() => expect(result.current.run?.status).toBe("running"));
    expect(api.getLatestSearchRun).toHaveBeenCalledTimes(2);

    await advance(RUN_POLL_INTERVAL_MS);
    expect(api.getLatestSearchRun).toHaveBeenCalledTimes(3);
    expect(onFinished).not.toHaveBeenCalled();

    await advance(RUN_POLL_INTERVAL_MS);
    expect(api.getLatestSearchRun).toHaveBeenCalledTimes(4);
    expect(result.current.run).toEqual(completed);
    expect(result.current.isActive).toBe(false);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith(completed);

    await advance(RUN_POLL_INTERVAL_MS * 5);
    expect(api.getLatestSearchRun).toHaveBeenCalledTimes(4);
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it("keeps polling an active run through more failed polls than the global retry count", async () => {
    api.getLatestSearchRun.mockResolvedValueOnce({ run: running });
    for (let failure = 0; failure < FAILED_POLLS; failure += 1) {
      api.getLatestSearchRun.mockRejectedValueOnce(apiError(503, "Service unavailable"));
    }
    api.getLatestSearchRun.mockResolvedValue({ run: completed });
    const onFinished = jest.fn();
    const { result } = renderHook(() => useSearchRun({ onFinished }), { wrapper: appRetryWrapper });
    await waitFor(() => expect(result.current.isActive).toBe(true));

    await advance(RETRY_WINDOW_MS);
    expect(result.current.run).toEqual(completed);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(api.getLatestSearchRun).toHaveBeenCalledTimes(FAILED_POLLS + 2);
  });

  it("stops retrying after the global retry count when no active run is known", async () => {
    api.getLatestSearchRun.mockRejectedValue(apiError(503, "Service unavailable"));
    renderHook(() => useSearchRun(), { wrapper: appRetryWrapper });
    await waitFor(() => expect(api.getLatestSearchRun).toHaveBeenCalledTimes(1));

    await advance(RETRY_WINDOW_MS);
    expect(api.getLatestSearchRun).toHaveBeenCalledTimes(4);
  });

  it("does not poll or report a run that had already ended before the load", async () => {
    api.getLatestSearchRun.mockImplementation(script({ run: completed }));
    const onFinished = jest.fn();
    const { result } = renderHook(() => useSearchRun({ onFinished }), { wrapper });
    await waitFor(() => expect(result.current.run).toEqual(completed));

    await advance(RUN_POLL_INTERVAL_MS * 5);
    expect(api.getLatestSearchRun).toHaveBeenCalledTimes(1);
    expect(onFinished).not.toHaveBeenCalled();
    expect(api.startSearchRun).not.toHaveBeenCalled();
  });

  it("start saves the draft first, then starts, polls and reports the run once", async () => {
    api.getLatestSearchRun.mockImplementation(script<{ run: SearchRun | null }>({ run: null }));
    const queued = makeSearchRun({ status: "queued", startedAt: null });
    api.startSearchRun.mockResolvedValueOnce(queued);
    const flush = jest.fn(() => Promise.resolve());
    const onFinished = jest.fn();
    const { result } = renderHook(() => useSearchRun({ flush, onFinished }), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    api.getLatestSearchRun.mockImplementation(script({ run: running }, { run: completed }));
    await act(async () => {
      await expect(result.current.start({ autoFreeMatch: true })).resolves.toEqual(queued);
    });
    expect(flush.mock.invocationCallOrder[0]).toBeLessThan(
      api.startSearchRun.mock.invocationCallOrder[0]
    );
    expect(api.startSearchRun).toHaveBeenCalledWith({ autoFreeMatch: true });
    expect(result.current.run).toEqual(queued);
    expect(result.current.isActive).toBe(true);

    await advance(RUN_POLL_INTERVAL_MS);
    expect(result.current.run?.status).toBe("running");
    await advance(RUN_POLL_INTERVAL_MS);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith(completed);
    expect(api.startSearchRun).toHaveBeenCalledTimes(1);
  });

  it("does not start a run when the draft could not be saved", async () => {
    api.getLatestSearchRun.mockImplementation(script<{ run: SearchRun | null }>({ run: null }));
    const flush = jest.fn(() => Promise.reject(apiError(500, "boom")));
    const { result } = renderHook(() => useSearchRun({ flush }), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(result.current.start()).rejects.toThrow("request failed");
    });
    expect(api.startSearchRun).not.toHaveBeenCalled();
    expect(result.current.starting).toBe(false);
  });

  it("adopts the active run on 409 SEARCH_IN_PROGRESS, rethrows and never retries the POST", async () => {
    api.getLatestSearchRun.mockImplementation(script<{ run: SearchRun | null }>({ run: null }));
    const onFinished = jest.fn();
    const { result } = renderHook(() => useSearchRun({ onFinished }), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const other = makeSearchRun({ id: "search-2" });
    const otherDone = makeSearchRun({ id: "search-2", status: "partial" });
    api.getLatestSearchRun.mockImplementation(script({ run: other }, { run: otherDone }));
    api.startSearchRun.mockRejectedValueOnce(
      apiError(409, {
        statusCode: 409,
        code: "SEARCH_IN_PROGRESS",
        message: "A search is already running",
        details: { runId: "search-2" },
      })
    );
    await act(async () => {
      await expect(result.current.start()).rejects.toThrow("request failed");
    });
    expect(result.current.run?.id).toBe("search-2");
    expect(result.current.isActive).toBe(true);

    await advance(RUN_POLL_INTERVAL_MS);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith(otherDone);
    expect(api.startSearchRun).toHaveBeenCalledTimes(1);
  });
});

/** `match-runs/active` listing these runs. */
const active = (...runs: MatchRun[]) => ({ run: runs[0] ?? null, runs });

const freeCharge = {
  free: true,
  costCents: 0,
  promptTokens: 900,
  completionTokens: 200,
  jobsMatched: 2,
  cachedJobs: 0,
  freeMatchUsed: true,
};

describe("useMatchRuns", () => {
  it("resumes the queue after an F5, reports progress as scores land and each finish once", async () => {
    const atLoad = makeMatchRun({ scored: 1 });
    api.getActiveMatchRun.mockResolvedValue(active(atLoad));
    const before = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(before.result.current.runs).toEqual([atLoad]));
    before.unmount();
    const callsBefore = api.getActiveMatchRun.mock.calls.length;
    await advance(RUN_POLL_INTERVAL_MS * 3);
    expect(api.getActiveMatchRun).toHaveBeenCalledTimes(callsBefore);

    const two = makeMatchRun({ scored: 2 });
    const twoAndSkipped = makeMatchRun({ scored: 2, skipped: [{ postingId: "p3", reason: "EXTRACTION_FAILED" }] });
    const done = makeMatchRun({
      status: "completed",
      scored: 2,
      skipped: twoAndSkipped.skipped,
      charge: freeCharge,
      finishedAt: "2026-10-08T10:01:00.000Z",
    });
    api.getActiveMatchRun.mockImplementation(script(active(atLoad), active(two), active(twoAndSkipped), active()));
    api.getMatchRun.mockResolvedValue(done);
    const onProgress = jest.fn();
    const onFinished = jest.fn();
    const { result } = renderHook(() => useMatchRuns({ onProgress, onFinished }), { wrapper });
    await waitFor(() => expect(result.current.runs).toEqual([atLoad]));

    await advance(RUN_POLL_INTERVAL_MS);
    await advance(RUN_POLL_INTERVAL_MS);
    await advance(RUN_POLL_INTERVAL_MS);
    // It left the list: read once by id for its summary.
    expect(api.getMatchRun).toHaveBeenCalledWith("match-1");
    expect(result.current.runs).toEqual([]);
    expect(result.current.finished).toEqual([done]);
    expect(onProgress.mock.calls.map(([run]) => run.scored + run.skipped.length)).toEqual([2, 3]);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith(done);

    const calls = api.getActiveMatchRun.mock.calls.length;
    await advance(RUN_POLL_INTERVAL_MS * 5);
    expect(api.getActiveMatchRun).toHaveBeenCalledTimes(calls);
    expect(api.getMatchRun).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it("follows every run of both lanes and reports a queued run that starts", async () => {
    const bulk = makeMatchRun({ id: "bulk-1", scored: 1 });
    const waiting = makeMatchRun({ id: "bulk-2", status: "queued", queuePosition: 1, startedAt: null });
    const card = makeMatchRun({
      id: "card-1",
      lane: "single",
      origin: "card",
      status: "queued",
      queuePosition: 1,
      free: false,
    });
    const cardRunning = { ...card, status: "running" as const, queuePosition: null };
    api.getActiveMatchRun.mockImplementation(script(active(bulk, waiting, card), active(bulk, waiting, cardRunning)));
    const onProgress = jest.fn();
    const { result } = renderHook(() => useMatchRuns({ onProgress }), { wrapper });
    await waitFor(() => expect(result.current.runs.map((run) => run.id)).toEqual(["bulk-1", "bulk-2", "card-1"]));

    await advance(RUN_POLL_INTERVAL_MS);
    // A card's job moves from queued to scoring: the feed shows it.
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalledWith(cardRunning);
    expect(api.getMatchRun).not.toHaveBeenCalled();
  });

  it("keeps polling the queue through more failed polls than the global retry count", async () => {
    const running = makeMatchRun({ scored: 1 });
    const done = makeMatchRun({ status: "completed", scored: 3, finishedAt: "2026-10-08T10:01:00.000Z" });
    api.getActiveMatchRun.mockResolvedValueOnce(active(running));
    for (let failure = 0; failure < FAILED_POLLS; failure += 1) {
      api.getActiveMatchRun.mockRejectedValueOnce(apiError(503, "Service unavailable"));
    }
    api.getActiveMatchRun.mockResolvedValue(active());
    api.getMatchRun.mockResolvedValue(done);
    const onFinished = jest.fn();
    const { result } = renderHook(() => useMatchRuns({ onFinished }), { wrapper: appRetryWrapper });
    await waitFor(() => expect(result.current.runs).toHaveLength(1));

    await advance(RETRY_WINDOW_MS);
    expect(result.current.finished).toEqual([done]);
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it("polls nothing when no run is active", async () => {
    api.getActiveMatchRun.mockResolvedValue(active());
    const { result } = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1));
    await advance(RUN_POLL_INTERVAL_MS * 5);
    expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1);
    expect(api.getMatchRun).not.toHaveBeenCalled();
    expect(result.current.runs).toEqual([]);
  });

  it("start queues a selection with the agreed cost, follows the run and replaces older bulk summaries", async () => {
    const old = makeMatchRun({ id: "match-0", status: "running" });
    const oldDone = { ...old, status: "completed" as const, scored: 3 };
    api.getActiveMatchRun.mockImplementation(script(active(old), active()));
    api.getMatchRun.mockResolvedValue(oldDone);
    const onFinished = jest.fn();
    const { result } = renderHook(() => useMatchRuns({ onFinished }), { wrapper });
    await waitFor(() => expect(result.current.runs).toHaveLength(1));
    await advance(RUN_POLL_INTERVAL_MS);
    await waitFor(() => expect(result.current.finished).toEqual([oldDone]));

    const queued = makeMatchRun({ status: "queued", free: false, startedAt: null, queuePosition: 1 });
    const done = makeMatchRun({ status: "completed", free: false, scored: 3 });
    api.startMatchRun.mockResolvedValueOnce(queued);
    api.getActiveMatchRun.mockImplementation(script(active(queued), active()));
    api.getMatchRun.mockResolvedValue(done);
    const selection = { kind: "top" as const, n: 3, filters: { remote: true }, view: "all" as const };
    await act(async () => {
      await expect(result.current.start(selection, { maxCostCents: 4.5 })).resolves.toEqual(queued);
    });
    expect(api.startMatchRun).toHaveBeenCalledWith(selection, { maxCostCents: 4.5 });
    expect(result.current.runs).toEqual([queued]);
    expect(result.current.finished).toEqual([]);

    await advance(RUN_POLL_INTERVAL_MS);
    expect(onFinished).toHaveBeenLastCalledWith(done);
    expect(result.current.finished).toEqual([done]);
    expect(api.startMatchRun).toHaveBeenCalledTimes(1);
  });

  it("start keeps the earlier summaries with keepSummaries, and never sends it", async () => {
    const old = makeMatchRun({ id: "match-0", status: "running" });
    const oldDone = { ...old, status: "completed" as const, scored: 3 };
    api.getActiveMatchRun.mockImplementation(script(active(old), active()));
    api.getMatchRun.mockResolvedValue(oldDone);
    const { result } = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(result.current.runs).toHaveLength(1));
    await advance(RUN_POLL_INTERVAL_MS);
    await waitFor(() => expect(result.current.finished).toEqual([oldDone]));

    const queued = makeMatchRun({ id: "refresh-1", status: "queued", startedAt: null, queuePosition: 1 });
    api.startMatchRun.mockResolvedValueOnce(queued);
    api.getActiveMatchRun.mockImplementation(script(active(queued)));
    const selection = { kind: "outdated" as const, reasons: ["scorer" as const] };
    await act(async () => {
      await result.current.start(selection, { maxCostCents: 0, keepSummaries: true });
    });
    expect(api.startMatchRun).toHaveBeenCalledWith(selection, { maxCostCents: 0 });
    expect(result.current.finished).toEqual([oldDone]);
  });

  it("keeps the earlier summaries when a start with keepSummaries is answered by a 409 that names a run", async () => {
    const old = makeMatchRun({ id: "match-0", status: "running" });
    const oldDone = { ...old, status: "completed" as const, scored: 3 };
    api.getActiveMatchRun.mockImplementation(script(active(old), active()));
    api.getMatchRun.mockResolvedValue(oldDone);
    const { result } = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(result.current.runs).toHaveLength(1));
    await advance(RUN_POLL_INTERVAL_MS);
    await waitFor(() => expect(result.current.finished).toEqual([oldDone]));

    const holder = makeMatchRun({ id: "refresh-1", status: "queued", startedAt: null, queuePosition: 1 });
    api.getActiveMatchRun.mockImplementation(script(active(holder)));
    api.startMatchRun.mockRejectedValueOnce(
      apiError(409, {
        statusCode: 409,
        code: "NOTHING_TO_SCORE",
        message: "nothing",
        details: { alreadyQueued: 1, runId: "refresh-1" },
      })
    );
    await act(async () => {
      await expect(
        result.current.start({ kind: "outdated", reasons: ["profile"] }, { maxCostCents: 100, keepSummaries: true })
      ).rejects.toThrow();
    });
    await waitFor(() => expect(result.current.runs).toEqual([holder]));
    expect(result.current.finished).toEqual([oldDone]);
  });

  it("follows the run named by a 409 and rethrows; a 409 without a run id follows nothing", async () => {
    api.getActiveMatchRun.mockResolvedValue(active());
    const { result } = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalled());

    api.startMatchRun.mockRejectedValueOnce(
      apiError(409, {
        statusCode: 409,
        code: "MATCH_QUEUE_FULL",
        message: "full",
        details: { maxRuns: 20, maxJobs: 500 },
      })
    );
    await act(async () => {
      await expect(result.current.start({ kind: "ids", postingIds: ["p1"] })).rejects.toThrow();
    });
    expect(result.current.runs).toEqual([]);
    expect(api.getMatchRun).not.toHaveBeenCalled();

    const other = makeMatchRun({ id: "match-9", scored: 4, total: 10 });
    api.getActiveMatchRun.mockResolvedValue(active(other));
    api.startMatchRun.mockRejectedValueOnce(
      apiError(409, {
        statusCode: 409,
        code: "NOTHING_TO_SCORE",
        message: "nothing",
        details: { alreadyQueued: 1, runId: "match-9" },
      })
    );
    await act(async () => {
      await expect(result.current.start({ kind: "ids", postingIds: ["p1"] })).rejects.toThrow();
    });
    await waitFor(() => expect(result.current.runs).toEqual([other]));
    expect(api.startMatchRun).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["a network error", Object.assign(new Error("Network Error: No response received"), { statusCode: 503 })],
    ["a 500", apiError(500, "Internal server error")],
    ["an error without a status", new Error("socket hang up")],
  ])("rereads the queue after %s on start and follows what it lists before rethrowing", async (_label, error) => {
    api.getActiveMatchRun.mockResolvedValueOnce(active());
    const { result } = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1));

    // The run was created, but the 202 never arrived.
    const created = makeMatchRun({ id: "match-7", free: false });
    api.getActiveMatchRun.mockResolvedValue(active(created));
    api.startMatchRun.mockRejectedValueOnce(error);
    let readsAtRejection = 0;
    await act(async () => {
      await expect(
        result.current.start({ kind: "ids", postingIds: ["p1"] }).catch((err: unknown) => {
          readsAtRejection = api.getActiveMatchRun.mock.calls.length;
          throw err;
        })
      ).rejects.toBe(error);
    });

    // Reread before the caller sees the error, so a retry finds the run listed.
    expect(readsAtRejection).toBe(2);
    expect(result.current.runs.map((run) => run.id)).toEqual(["match-7"]);
    expect(api.startMatchRun).toHaveBeenCalledTimes(1);
  });

  it("does not reread the queue after a known start error", async () => {
    api.getActiveMatchRun.mockResolvedValue(active());
    const { result } = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1));

    api.startMatchRun.mockRejectedValueOnce(apiError(402, { statusCode: 402, message: "Insufficient funds" }));
    await act(async () => {
      await expect(result.current.start({ kind: "ids", postingIds: ["p1"] })).rejects.toThrow("request failed");
    });
    expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1);
    expect(result.current.runs).toEqual([]);
  });

  it("adopt reports a run that already finished (fast free match) exactly once", async () => {
    api.getActiveMatchRun.mockResolvedValue(active());
    const done = makeMatchRun({ id: "match-5", status: "completed", scored: 3 });
    api.getMatchRun.mockResolvedValue(done);
    const onFinished = jest.fn();
    const { result } = renderHook(() => useMatchRuns({ onFinished }), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalled());

    act(() => result.current.adopt("match-5"));
    await waitFor(() => expect(onFinished).toHaveBeenCalledWith(done));
    expect(result.current.finished).toEqual([done]);

    act(() => result.current.adopt("match-5"));
    await advance(RUN_POLL_INTERVAL_MS * 3);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(result.current.finished).toEqual([done]);
  });

  it("keeps reading a followed run that is not listed yet until it shows, then follows it", async () => {
    api.getActiveMatchRun.mockResolvedValue(active());
    const { result } = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1));

    // Read by id before the list has it: still queued, so the list keeps polling.
    const queued = makeMatchRun({ id: "auto-1", origin: "auto", status: "queued", startedAt: null });
    api.getMatchRun.mockResolvedValue(queued);
    act(() => result.current.adopt("auto-1"));
    await waitFor(() => expect(api.getMatchRun).toHaveBeenCalledWith("auto-1"));
    api.getActiveMatchRun.mockResolvedValue(active(queued));
    await advance(RUN_POLL_INTERVAL_MS);
    expect(result.current.runs).toEqual([queued]);
    expect(result.current.finished).toEqual([]);
  });

  it("follows a card's run at once, before the next list", async () => {
    api.getActiveMatchRun.mockResolvedValue(active());
    const { result } = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1));

    const card = makeMatchRun({ id: "card-1", lane: "single", origin: "card", status: "queued", free: false });
    let resolveList: (value: ReturnType<typeof active>) => void = () => undefined;
    api.getActiveMatchRun.mockImplementation(() => new Promise((resolve) => (resolveList = resolve)));
    act(() => result.current.follow(card));
    expect(result.current.runs).toEqual([card]);
    await act(async () => resolveList(active(card)));
    expect(result.current.runs).toEqual([card]);
  });

  it("cancels a queued run, reports it as ended and rereads the queue", async () => {
    const queued = makeMatchRun({ id: "match-3", status: "queued", free: false, startedAt: null });
    api.getActiveMatchRun.mockResolvedValueOnce(active(queued)).mockResolvedValue(active());
    const cancelled = { ...queued, status: "cancelled" as const, error: "CANCELLED" as const };
    api.cancelMatchRun.mockResolvedValueOnce(cancelled);
    const onFinished = jest.fn();
    const { result } = renderHook(() => useMatchRuns({ onFinished }), { wrapper });
    await waitFor(() => expect(result.current.runs).toEqual([queued]));

    await act(async () => {
      await expect(result.current.cancel(queued)).resolves.toEqual(cancelled);
    });
    expect(api.cancelMatchRun).toHaveBeenCalledWith("match-3");
    expect(result.current.runs).toEqual([]);
    expect(result.current.finished).toEqual([cancelled]);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(api.getMatchRun).not.toHaveBeenCalled();

    act(() => result.current.dismiss("match-3"));
    expect(result.current.finished).toEqual([]);
  });

  it("rejects a cancel that came too late and rereads the queue", async () => {
    const queued = makeMatchRun({ id: "match-3", status: "queued", free: false, startedAt: null });
    const running = { ...queued, status: "running" as const };
    api.getActiveMatchRun.mockResolvedValueOnce(active(queued)).mockResolvedValue(active(running));
    api.cancelMatchRun.mockRejectedValueOnce(
      apiError(409, {
        statusCode: 409,
        code: "RUN_NOT_CANCELLABLE",
        message: "started",
        details: { status: "running" },
      })
    );
    const { result } = renderHook(() => useMatchRuns(), { wrapper });
    await waitFor(() => expect(result.current.runs).toEqual([queued]));

    await act(async () => {
      await expect(result.current.cancel(queued)).rejects.toThrow("request failed");
    });
    await waitFor(() => expect(result.current.runs).toEqual([running]));
    expect(result.current.finished).toEqual([]);
  });

  it("does not report a finished run again when the view mounts again with the same cache", async () => {
    const cache = new Map();
    const sharedWrapper = ({ children }: { children: React.ReactNode }) => (
      <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>{children}</SWRConfig>
    );
    const running = makeMatchRun();
    const done = makeMatchRun({ status: "completed", scored: 3 });
    api.getActiveMatchRun.mockImplementation(script(active(running), active()));
    api.getMatchRun.mockResolvedValue(done);
    const onFinished = jest.fn();
    const first = renderHook(() => useMatchRuns({ onFinished }), { wrapper: sharedWrapper });
    await waitFor(() => expect(first.result.current.runs).toHaveLength(1));
    await advance(RUN_POLL_INTERVAL_MS);
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1));
    first.unmount();

    // Back to the view (no F5): the server lists no run any more.
    const onFinishedAgain = jest.fn();
    const second = renderHook(() => useMatchRuns({ onFinished: onFinishedAgain }), { wrapper: sharedWrapper });
    await advance(RUN_POLL_INTERVAL_MS * 2);
    expect(onFinishedAgain).not.toHaveBeenCalled();
    expect(second.result.current.runs).toEqual([]);
    expect(second.result.current.finished).toEqual([]);
  });
});
