import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type { MatchRun, SearchRun } from "@/types/jobs.types";
import { RUN_POLL_INTERVAL_MS, useSearchRun } from "../hooks/useSearchRun";
import { useMatchRun } from "../hooks/useMatchRun";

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

describe("useMatchRun", () => {
  it("resumes the active run after an F5, reports progress as scores land and the finish once", async () => {
    const atLoad = makeMatchRun({ scored: 1 });
    api.getActiveMatchRun.mockResolvedValue({ run: atLoad });
    api.getMatchRun.mockImplementation(script(atLoad));
    const before = renderHook(() => useMatchRun(), { wrapper });
    await waitFor(() => expect(before.result.current.run?.id).toBe("match-1"));
    before.unmount();
    const callsBefore = api.getMatchRun.mock.calls.length;
    await advance(RUN_POLL_INTERVAL_MS * 3);
    expect(api.getMatchRun).toHaveBeenCalledTimes(callsBefore);

    const two = makeMatchRun({ scored: 2 });
    const twoAndSkipped = makeMatchRun({
      scored: 2,
      skipped: [{ postingId: "p3", reason: "EXTRACTION_FAILED" }],
    });
    const done = makeMatchRun({
      status: "completed",
      scored: 2,
      skipped: twoAndSkipped.skipped,
      charge: {
        free: true,
        costCents: 0,
        promptTokens: 900,
        completionTokens: 200,
        jobsMatched: 2,
        cachedJobs: 0,
        freeMatchUsed: true,
      },
      finishedAt: "2026-10-08T10:01:00.000Z",
    });
    api.getMatchRun.mockImplementation(script(atLoad, two, twoAndSkipped, done));
    const onProgress = jest.fn();
    const onFinished = jest.fn();
    const { result } = renderHook(() => useMatchRun({ onProgress, onFinished }), { wrapper });
    // Shown from `match-runs/active` at once, then refetched and polled by id.
    await waitFor(() => expect(result.current.run).toEqual(atLoad));
    expect(result.current.isActive).toBe(true);

    await advance(RUN_POLL_INTERVAL_MS);
    await advance(RUN_POLL_INTERVAL_MS);
    await advance(RUN_POLL_INTERVAL_MS);
    expect(api.getMatchRun).toHaveBeenCalledWith("match-1");
    expect(result.current.run).toEqual(done);
    expect(onProgress.mock.calls.map(([run]) => run.scored + run.skipped.length)).toEqual([2, 3]);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith(done);

    const calls = api.getMatchRun.mock.calls.length;
    await advance(RUN_POLL_INTERVAL_MS * 5);
    expect(api.getMatchRun).toHaveBeenCalledTimes(calls);
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it("keeps polling an active run through more failed polls than the global retry count", async () => {
    const running = makeMatchRun({ scored: 1 });
    const done = makeMatchRun({ status: "completed", scored: 3, finishedAt: "2026-10-08T10:01:00.000Z" });
    api.getActiveMatchRun.mockResolvedValue({ run: running });
    api.getMatchRun.mockResolvedValueOnce(running);
    for (let failure = 0; failure < FAILED_POLLS; failure += 1) {
      api.getMatchRun.mockRejectedValueOnce(apiError(503, "Service unavailable"));
    }
    api.getMatchRun.mockResolvedValue(done);
    const onFinished = jest.fn();
    const { result } = renderHook(() => useMatchRun({ onFinished }), { wrapper: appRetryWrapper });
    await waitFor(() => expect(result.current.isActive).toBe(true));

    await advance(RETRY_WINDOW_MS);
    expect(result.current.run).toEqual(done);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith(done);
  });

  it("polls nothing when no run is active", async () => {
    api.getActiveMatchRun.mockResolvedValue({ run: null });
    const { result } = renderHook(() => useMatchRun(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1));
    await advance(RUN_POLL_INTERVAL_MS * 5);
    expect(api.getMatchRun).not.toHaveBeenCalled();
    expect(result.current.run).toBeNull();
  });

  it("start follows the new run", async () => {
    api.getActiveMatchRun.mockResolvedValue({ run: null });
    const queued = makeMatchRun({ status: "queued", free: false, startedAt: null });
    const done = makeMatchRun({ status: "completed", free: false, scored: 3 });
    api.startMatchRun.mockResolvedValueOnce(queued);
    api.getMatchRun.mockImplementation(script(queued, done));
    const onFinished = jest.fn();
    const { result } = renderHook(() => useMatchRun({ onFinished }), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalled());

    await act(async () => {
      await expect(result.current.start(["p1", "p2", "p3"], { expectFree: false })).resolves.toEqual(
        queued
      );
    });
    expect(api.startMatchRun).toHaveBeenCalledWith(["p1", "p2", "p3"], { expectFree: false });
    expect(result.current.run?.id).toBe("match-1");

    await advance(RUN_POLL_INTERVAL_MS);
    expect(onFinished).toHaveBeenCalledWith(done);
    expect(api.startMatchRun).toHaveBeenCalledTimes(1);
  });

  it("follows the active run named by a 409 and rethrows; a 409 without a run id follows nothing", async () => {
    api.getActiveMatchRun.mockResolvedValue({ run: null });
    const { result } = renderHook(() => useMatchRun(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalled());

    api.startMatchRun.mockRejectedValueOnce(
      apiError(409, { statusCode: 409, code: "FREE_MATCH_UNAVAILABLE", message: "used" })
    );
    await act(async () => {
      await expect(result.current.start(["p1"], { expectFree: true })).rejects.toThrow();
    });
    expect(result.current.run).toBeNull();

    const other = makeMatchRun({ id: "match-9", scored: 4, total: 10 });
    api.getMatchRun.mockImplementation(script(other));
    api.startMatchRun.mockRejectedValueOnce(
      apiError(409, {
        statusCode: 409,
        code: "MATCH_IN_PROGRESS",
        message: "busy",
        details: { runId: "match-9" },
      })
    );
    await act(async () => {
      await expect(result.current.start(["p1"])).rejects.toThrow();
    });
    await waitFor(() => expect(result.current.run).toEqual(other));
    expect(api.getMatchRun).toHaveBeenCalledWith("match-9");
    expect(result.current.isActive).toBe(true);
    expect(api.startMatchRun).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["a network error", Object.assign(new Error("Network Error: No response received"), { statusCode: 503 })],
    ["a 500", apiError(500, "Internal server error")],
    ["an error without a status", new Error("socket hang up")],
  ])("rereads the active run after %s on start and follows it before rethrowing", async (_label, error) => {
    api.getActiveMatchRun.mockResolvedValueOnce({ run: null });
    const { result } = renderHook(() => useMatchRun(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1));

    // The run was created, but the 202 never arrived.
    const created = makeMatchRun({ id: "match-7", free: false });
    api.getActiveMatchRun.mockResolvedValue({ run: created });
    api.getMatchRun.mockImplementation(script(created));
    api.startMatchRun.mockRejectedValueOnce(error);
    let activeReadsAtRejection = 0;
    await act(async () => {
      await expect(
        result.current.start(["p1"]).catch((err: unknown) => {
          activeReadsAtRejection = api.getActiveMatchRun.mock.calls.length;
          throw err;
        })
      ).rejects.toBe(error);
    });

    // Reread before the caller sees the error, so a retry finds the run followed.
    expect(activeReadsAtRejection).toBe(2);
    expect(result.current.run?.id).toBe("match-7");
    expect(result.current.isActive).toBe(true);
    expect(api.startMatchRun).toHaveBeenCalledTimes(1);
  });

  it("does not reread the active run after a known start error", async () => {
    api.getActiveMatchRun.mockResolvedValue({ run: null });
    const { result } = renderHook(() => useMatchRun(), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1));

    api.startMatchRun.mockRejectedValueOnce(apiError(402, { statusCode: 402, message: "Insufficient funds" }));
    await act(async () => {
      await expect(result.current.start(["p1"])).rejects.toThrow("request failed");
    });
    expect(api.getActiveMatchRun).toHaveBeenCalledTimes(1);
    expect(result.current.run).toBeNull();
  });

  it("adopt reports a run that already finished (fast free match) exactly once", async () => {
    api.getActiveMatchRun.mockResolvedValue({ run: null });
    const done = makeMatchRun({ id: "match-5", status: "completed", scored: 3 });
    api.getMatchRun.mockImplementation(script(done));
    const onFinished = jest.fn();
    const { result } = renderHook(() => useMatchRun({ onFinished }), { wrapper });
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalled());

    act(() => result.current.adopt("match-5"));
    await waitFor(() => expect(onFinished).toHaveBeenCalledWith(done));

    act(() => result.current.adopt("match-5"));
    await advance(RUN_POLL_INTERVAL_MS * 3);
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it("does not report a finished run again when the view mounts again with the same cache", async () => {
    const cache = new Map();
    const sharedWrapper = ({ children }: { children: React.ReactNode }) => (
      <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>{children}</SWRConfig>
    );
    const running = makeMatchRun();
    const done = makeMatchRun({ status: "completed", scored: 3 });
    api.getActiveMatchRun.mockResolvedValueOnce({ run: running });
    api.getMatchRun.mockImplementation(script(running, done));
    const onFinished = jest.fn();
    const first = renderHook(() => useMatchRun({ onFinished }), { wrapper: sharedWrapper });
    await waitFor(() => expect(first.result.current.run?.id).toBe("match-1"));
    await advance(RUN_POLL_INTERVAL_MS);
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1));
    first.unmount();

    // Back to the view (no F5): the server reports no active run any more.
    api.getActiveMatchRun.mockResolvedValue({ run: null });
    const onFinishedAgain = jest.fn();
    const second = renderHook(() => useMatchRun({ onFinished: onFinishedAgain }), {
      wrapper: sharedWrapper,
    });
    await advance(RUN_POLL_INTERVAL_MS * 2);
    expect(onFinishedAgain).not.toHaveBeenCalled();
    expect(second.result.current.run).toBeNull();
  });
});
