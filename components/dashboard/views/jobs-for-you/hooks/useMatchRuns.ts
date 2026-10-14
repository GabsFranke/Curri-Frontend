import { useCallback, useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  JOBS_DASHBOARD_API,
  cancelMatchRun,
  getActiveMatchRun,
  getMatchRun,
  startMatchRun,
} from "@/lib/api/jobs";
import {
  getApiErrorStatus,
  getJobsErrorDetails,
  isMatchRunActive,
  isOutcomeUnknown,
} from "@/lib/jobs/jobUtils";
import type {
  ActiveMatchRunResponse,
  MatchRun,
  ScoreSelection,
  StartMatchRunRequest,
} from "@/types/jobs.types";
import { RUN_POLL_INTERVAL_MS, runPollErrorRetry } from "./useSearchRun";

/** SWR key of `GET /dashboard/jobs/match-runs/active`. */
export const MATCH_RUN_ACTIVE_KEY = `${JOBS_DASHBOARD_API}/match-runs/active`;

export type StartMatchRunOptions = Pick<StartMatchRunRequest, "expectFree" | "maxCostCents"> & {
  /** Keep the summaries of earlier bulk runs (the page's score refresh, which waited for them). */
  keepSummaries?: boolean;
};

export interface UseMatchRunsOptions {
  /**
   * A followed run scored or skipped more postings, or started: each new
   * score (and each job's queued or scoring state) is readable through `GET
   * feed` and `GET postings/:id` now.
   */
  onProgress?: (run: MatchRun) => void;
  /** Once per followed run, when it turns terminal (`charge` is set by then). */
  onFinished?: (run: MatchRun) => void;
}

const NO_RUNS: MatchRun[] = [];

const processed = (run: MatchRun) => run.scored + run.skipped.length;

/** The list with `run` in it (replaced, or added at the end until the server orders it). */
function withRun(current: ActiveMatchRunResponse | undefined, run: MatchRun): ActiveMatchRunResponse {
  const runs = current?.runs ?? NO_RUNS;
  const listed = runs.some((item) => item.id === run.id);
  return {
    run: current?.run ?? run,
    runs: listed ? runs.map((item) => (item.id === run.id ? run : item)) : [...runs, run],
  };
}

function withoutRun(current: ActiveMatchRunResponse | undefined, runId: string): ActiveMatchRunResponse | undefined {
  if (!current) return current;
  const runs = current.runs.filter((item) => item.id !== runId);
  return { run: current.run?.id === runId ? (runs[0] ?? null) : current.run, runs };
}

/**
 * The user's scoring queue. Reads `match-runs/active` on mount (so runs
 * started before an F5, in another tab or by a search are shown) and polls
 * it every `RUN_POLL_INTERVAL_MS` while it lists a run or a followed run's
 * end is not read yet (SWR clears the timer on unmount and pauses it in
 * hidden tabs). Every listed run is followed; a followed run that leaves the
 * list is read once by id for its summary (`finished`, until dismissed). A
 * run started here or adopted by id replaces the summaries of earlier bulk
 * runs.
 */
export function useMatchRuns({ onProgress, onFinished }: UseMatchRunsOptions = {}) {
  const { cache } = useSWRConfig();
  /** Followed runs by id: the last state seen, or null for a run known only by its id. */
  const trackedRef = useRef(new Map<string, MatchRun | null>());
  const finishedIdsRef = useRef(new Set<string>());
  const settlingRef = useRef(new Set<string>());
  /** Ids in the latest list. */
  const listedRef = useRef(new Set<string>());
  /** Followed runs missing from the latest list whose end is not read yet: the list keeps polling for them. */
  const [waiting, setWaiting] = useState(0);
  const [finished, setFinished] = useState<MatchRun[]>([]);
  const [starting, setStarting] = useState(false);
  const onProgressRef = useRef(onProgress);
  const onFinishedRef = useRef(onFinished);

  useEffect(() => {
    onProgressRef.current = onProgress;
    onFinishedRef.current = onFinished;
  }, [onProgress, onFinished]);

  const countWaiting = () =>
    Array.from(trackedRef.current.keys()).filter((id) => !listedRef.current.has(id)).length;

  // The interval must change with the queue, or SWR would not start polling a run found later.
  const cached = cache.get(MATCH_RUN_ACTIVE_KEY)?.data as ActiveMatchRunResponse | undefined;
  const polling = (cached?.runs.length ?? 0) > 0 || waiting > 0;
  // `reconcile` reads every answer, also one equal to the last; SWR's onSuccess reaches it through a ref.
  const reconcileRef = useRef<(response: ActiveMatchRunResponse) => void>(() => undefined);
  const { data, error, mutate } = useSWR<ActiveMatchRunResponse>(MATCH_RUN_ACTIVE_KEY, () => getActiveMatchRun(), {
    refreshInterval: polling ? RUN_POLL_INTERVAL_MS : 0,
    onErrorRetry: runPollErrorRetry(polling),
    onSuccess: (response) => reconcileRef.current(response),
  });
  const runs = data?.runs ?? NO_RUNS;

  const finish = useCallback((run: MatchRun) => {
    trackedRef.current.delete(run.id);
    if (finishedIdsRef.current.has(run.id)) return;
    finishedIdsRef.current.add(run.id);
    setFinished((current) => [...current.filter((item) => item.id !== run.id), run]);
    onFinishedRef.current?.(run);
  }, []);

  /** Reads a followed run that left the list: its end, or (created after the list was read) its state. */
  const settle = useCallback(
    async (runId: string) => {
      if (settlingRef.current.has(runId)) return;
      settlingRef.current.add(runId);
      try {
        const run = await getMatchRun(runId);
        if (isMatchRunActive(run)) {
          if (trackedRef.current.has(runId)) trackedRef.current.set(runId, run);
        } else {
          finish(run);
        }
      } catch (err) {
        // Not the user's run (or gone): stop following it. Other errors retry with the next list.
        if (getApiErrorStatus(err) === 404) trackedRef.current.delete(runId);
      } finally {
        settlingRef.current.delete(runId);
        setWaiting(countWaiting());
      }
    },
    [finish]
  );

  reconcileRef.current = (response: ActiveMatchRunResponse) => {
    listedRef.current = new Set(response.runs.map((run) => run.id));
    for (const run of response.runs) {
      if (finishedIdsRef.current.has(run.id)) continue;
      const previous = trackedRef.current.get(run.id);
      trackedRef.current.set(run.id, run);
      if (previous && (processed(run) > processed(previous) || run.status !== previous.status)) {
        onProgressRef.current?.(run);
      }
    }
    for (const runId of Array.from(trackedRef.current.keys())) {
      if (!listedRef.current.has(runId)) void settle(runId);
    }
    setWaiting(countWaiting());
  };

  /** A new bulk run replaces the summaries of the earlier ones. */
  const clearBulkSummaries = useCallback(
    () => setFinished((current) => current.filter((run) => run.lane !== "bulk")),
    []
  );

  /**
   * Follows a run by id (e.g. one a search run started); its summary comes
   * even when it already ended. With `keepSummaries` the summaries of
   * earlier bulk runs stay.
   */
  const adopt = useCallback(
    (runId: string, { keepSummaries = false }: { keepSummaries?: boolean } = {}) => {
      if (trackedRef.current.has(runId) || finishedIdsRef.current.has(runId)) return;
      if (!keepSummaries) clearBulkSummaries();
      trackedRef.current.set(runId, null);
      void mutate();
    },
    [clearBulkSummaries, mutate]
  );

  /** Follows a run whose current state is known (a start or a card's answer), without waiting for the next list. */
  const follow = useCallback(
    (run: MatchRun) => {
      if (finishedIdsRef.current.has(run.id)) return;
      trackedRef.current.set(run.id, run);
      void mutate((current) => withRun(current, run), { revalidate: true });
    },
    [mutate]
  );

  /**
   * Queues a scoring run (202) and follows it. A 409 that names a run
   * (`details.runId`, e.g. NOTHING_TO_SCORE when one run holds every job)
   * follows that run instead. When the outcome is unknown (network error,
   * 5xx) it rereads the queue first, so a run the request may have created
   * is followed. Every error is rethrown (402, 409, ...). Never retried.
   * With `keepSummaries` the summaries of earlier bulk runs stay.
   */
  const start = useCallback(
    async (selection: ScoreSelection, options: StartMatchRunOptions = {}): Promise<MatchRun> => {
      const { keepSummaries = false, ...request } = options;
      setStarting(true);
      try {
        const started = await startMatchRun(selection, request);
        if (!keepSummaries) clearBulkSummaries();
        follow(started);
        return started;
      } catch (err) {
        const runId = getJobsErrorDetails(err)?.runId;
        if (getApiErrorStatus(err) === 409 && typeof runId === "string") {
          adopt(runId, { keepSummaries });
        } else if (isOutcomeUnknown(err)) {
          await mutate().catch(() => undefined);
        }
        throw err;
      } finally {
        setStarting(false);
      }
    },
    [follow, adopt, mutate, clearBulkSummaries]
  );

  /**
   * Cancels a queued run (nothing is charged) and reports it like any run
   * that ended. Rejects with the API error (409 RUN_NOT_CANCELLABLE once it
   * started); the queue is read again either way.
   */
  const cancel = useCallback(
    async (run: MatchRun): Promise<MatchRun> => {
      try {
        const cancelled = await cancelMatchRun(run.id);
        finish(cancelled);
        await mutate((current) => withoutRun(current, cancelled.id), { revalidate: true });
        return cancelled;
      } catch (err) {
        void mutate();
        throw err;
      }
    },
    [finish, mutate]
  );

  /** The queue as last read (e.g. by a start that re-read it after a lost answer), before any render shows it. */
  const queueNow = useCallback(
    (): MatchRun[] => (cache.get(MATCH_RUN_ACTIVE_KEY)?.data as ActiveMatchRunResponse | undefined)?.runs ?? NO_RUNS,
    [cache]
  );

  const dismiss = useCallback(
    (runId: string) => setFinished((current) => current.filter((run) => run.id !== runId)),
    []
  );

  return {
    /** Queued and running runs, bulk lane first, each lane in queue order. */
    runs,
    /** The queue was read at least once (until then `runs` is empty without meaning it). */
    loaded: data !== undefined,
    /** The queue could not be read and was never read: nothing can be started on it in good faith. */
    failed: data === undefined && error !== undefined,
    queueNow,
    /** Followed runs that ended, oldest first, until dismissed or replaced. */
    finished,
    start,
    starting,
    adopt,
    follow,
    cancel,
    dismiss,
  };
}
