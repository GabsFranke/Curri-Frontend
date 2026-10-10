import { useCallback, useEffect, useRef, useState } from "react";
import useSWR, { unstable_serialize, useSWRConfig } from "swr";
import {
  JOBS_DASHBOARD_API,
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
  StartMatchRunRequest,
} from "@/types/jobs.types";
import { RUN_POLL_INTERVAL_MS, runPollErrorRetry } from "./useSearchRun";

/** SWR key of `GET /dashboard/jobs/match-runs/active`. */
export const MATCH_RUN_ACTIVE_KEY = `${JOBS_DASHBOARD_API}/match-runs/active`;

/** First element of every `GET match-runs/:runId` SWR key. */
export const MATCH_RUN_KEY_PREFIX = "jobs-match-run";

export type MatchRunKey = readonly [typeof MATCH_RUN_KEY_PREFIX, string];

export function matchRunKey(runId: string): MatchRunKey {
  return [MATCH_RUN_KEY_PREFIX, runId];
}

const fetchMatchRun = ([, runId]: MatchRunKey) => getMatchRun(runId);

export interface UseMatchRunOptions {
  /**
   * The followed run scored or skipped more postings (`scored +
   * skipped.length` grew): each new score is readable through `GET feed`
   * and `GET postings/:id` now.
   */
  onProgress?: (run: MatchRun) => void;
  /** Once per followed run, when it turns terminal (`charge` is set by then). */
  onFinished?: (run: MatchRun) => void;
}

/**
 * The scoring run to show. On mount it reads `match-runs/active` and follows
 * the active run (F5 or another tab); `start` and `adopt` follow a run too.
 * A followed run is polled through `match-runs/:runId` every
 * `RUN_POLL_INTERVAL_MS` while it is queued or running (SWR clears the timer
 * on unmount and pauses it in hidden tabs) and stays in `run` once terminal.
 */
export function useMatchRun({ onProgress, onFinished }: UseMatchRunOptions = {}) {
  const { cache, mutate: mutateCache } = useSWRConfig();
  const { data: active, mutate: mutateActive } = useSWR<ActiveMatchRunResponse>(
    MATCH_RUN_ACTIVE_KEY,
    () => getActiveMatchRun()
  );

  const [runId, setRunId] = useState<string | null>(null);
  const key = runId ? matchRunKey(runId) : null;
  // The interval must change with the data, or SWR would not start polling a run found later.
  const cached = key ? (cache.get(unstable_serialize(key))?.data as MatchRun | undefined) : undefined;
  const polling = isMatchRunActive(cached);
  const { data, error } = useSWR<MatchRun, unknown, MatchRunKey | null>(key, fetchMatchRun, {
    refreshInterval: polling ? RUN_POLL_INTERVAL_MS : 0,
    onErrorRetry: runPollErrorRetry(polling),
    // Never show the previous run while the next one loads.
    keepPreviousData: false,
  });
  const run = data ?? null;

  const [starting, setStarting] = useState(false);
  /** Runs this mount follows, until their `onFinished`. */
  const trackedRef = useRef(new Set<string>());
  const finishedRef = useRef(new Set<string>());
  const progressRef = useRef<{ id: string; count: number } | null>(null);
  const onProgressRef = useRef(onProgress);
  const onFinishedRef = useRef(onFinished);

  useEffect(() => {
    onProgressRef.current = onProgress;
    onFinishedRef.current = onFinished;
  }, [onProgress, onFinished]);

  /** Follows a run by id (fetched and polled); `onFinished` fires even when it already ended. */
  const adopt = useCallback((id: string) => {
    trackedRef.current.add(id);
    setRunId(id);
  }, []);

  /** Follows a run whose current state is known, without waiting for its first fetch. */
  const follow = useCallback(
    (next: MatchRun) => {
      const nextKey = matchRunKey(next.id);
      if (cache.get(unstable_serialize(nextKey))?.data === undefined) {
        void mutateCache(nextKey, next, { revalidate: false });
      }
      adopt(next.id);
    },
    [cache, mutateCache, adopt]
  );

  const activeRun = active?.run ?? null;
  useEffect(() => {
    if (activeRun && isMatchRunActive(activeRun)) follow(activeRun);
  }, [activeRun, follow]);

  useEffect(() => {
    if (!run) return;
    const count = run.scored + run.skipped.length;
    const previous = progressRef.current?.id === run.id ? progressRef.current.count : null;
    progressRef.current = { id: run.id, count: Math.max(count, previous ?? 0) };
    if (previous !== null && count > previous) onProgressRef.current?.(run);

    if (isMatchRunActive(run)) {
      trackedRef.current.add(run.id);
      return;
    }
    // A cached "active" copy of this run would make the next mount follow and report it again.
    void mutateActive((current) => (current?.run?.id === run.id ? { run: null, runs: [] } : current), {
      revalidate: false,
    });
    if (trackedRef.current.delete(run.id) && !finishedRef.current.has(run.id)) {
      finishedRef.current.add(run.id);
      onFinishedRef.current?.(run);
    }
  }, [run, mutateActive]);

  /**
   * Starts a scoring run (202) and follows it. A 409 that names the active
   * run (`details.runId`, MATCH_IN_PROGRESS) follows that run instead. When
   * the outcome is unknown (network error, 5xx) it rereads `match-runs/active`
   * and follows the active run first, so a retry cannot start a second paid
   * run. Every error is rethrown (402, 409, ...). Never retried.
   */
  const start = useCallback(
    async (
      postingIds: string[],
      options: Pick<StartMatchRunRequest, "expectFree"> = {}
    ): Promise<MatchRun> => {
      setStarting(true);
      try {
        const started = await startMatchRun({ kind: "ids", postingIds }, options);
        follow(started);
        return started;
      } catch (err) {
        const activeId = getJobsErrorDetails(err)?.runId;
        if (getApiErrorStatus(err) === 409 && typeof activeId === "string") {
          adopt(activeId);
        } else if (isOutcomeUnknown(err)) {
          const latest = await mutateActive().catch(() => undefined);
          if (latest?.run && isMatchRunActive(latest.run)) follow(latest.run);
        }
        throw err;
      } finally {
        setStarting(false);
      }
    },
    [follow, adopt, mutateActive]
  );

  return {
    run,
    isActive: isMatchRunActive(run),
    start,
    adopt,
    starting,
    error,
  };
}
