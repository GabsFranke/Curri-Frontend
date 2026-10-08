import { useCallback, useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { JOBS_DASHBOARD_API, getLatestSearchRun, startSearchRun } from "@/lib/api/jobs";
import {
  getJobsErrorCode,
  getJobsErrorDetails,
  isSearchRunActive,
} from "@/lib/jobs/jobUtils";
import type {
  LatestSearchRunResponse,
  SearchRun,
  StartSearchRunRequest,
} from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/search-runs/latest`. */
export const SEARCH_RUN_LATEST_KEY = `${JOBS_DASHBOARD_API}/search-runs/latest`;

/** Poll interval of an active search or match run (contract 3.5). */
export const RUN_POLL_INTERVAL_MS = 2000;

export interface UseSearchRunOptions {
  /** Saves pending draft edits before a run starts (`useSearchDraft().flush`). */
  flush?: () => Promise<void>;
  /** Once per run that this mount saw active (or started), when it turns terminal. */
  onFinished?: (run: SearchRun) => void;
}

/**
 * The user's latest search run. Loads `search-runs/latest` on mount, so a
 * run started before an F5 or in another tab is resumed, and polls it every
 * `RUN_POLL_INTERVAL_MS` while it is queued or running (SWR clears the timer
 * on unmount and pauses it in hidden tabs).
 */
export function useSearchRun({ flush, onFinished }: UseSearchRunOptions = {}) {
  const { cache } = useSWRConfig();
  // The interval must change with the data, or SWR would not start polling a run found later.
  const cached = cache.get(SEARCH_RUN_LATEST_KEY)?.data as LatestSearchRunResponse | undefined;
  const { data, error, isLoading, mutate } = useSWR<LatestSearchRunResponse>(
    SEARCH_RUN_LATEST_KEY,
    () => getLatestSearchRun(),
    { refreshInterval: isSearchRunActive(cached?.run) ? RUN_POLL_INTERVAL_MS : 0 }
  );
  const run = data?.run ?? null;

  const [starting, setStarting] = useState(false);
  /** Runs seen active or started by this mount, until their `onFinished`. */
  const trackedRef = useRef(new Set<string>());
  const finishedRef = useRef(new Set<string>());
  const onFinishedRef = useRef(onFinished);

  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    if (!run) return;
    if (isSearchRunActive(run)) {
      trackedRef.current.add(run.id);
      return;
    }
    if (trackedRef.current.delete(run.id) && !finishedRef.current.has(run.id)) {
      finishedRef.current.add(run.id);
      onFinishedRef.current?.(run);
    }
  }, [run]);

  /**
   * Saves the draft, then starts a run of it (202) and polls it. On 409
   * SEARCH_IN_PROGRESS the active run is adopted (polled, `onFinished`) and
   * the error is rethrown for its message; any other error is rethrown as is.
   * Never retried.
   */
  const start = useCallback(
    async (options: StartSearchRunRequest = {}): Promise<SearchRun> => {
      setStarting(true);
      try {
        await flush?.();
        const started = await startSearchRun(options);
        trackedRef.current.add(started.id);
        await mutate({ run: started }, { revalidate: false });
        return started;
      } catch (err) {
        if (getJobsErrorCode(err) === "SEARCH_IN_PROGRESS") {
          const runId = getJobsErrorDetails(err)?.runId;
          if (typeof runId === "string") trackedRef.current.add(runId);
          await mutate();
        }
        throw err;
      } finally {
        setStarting(false);
      }
    },
    [flush, mutate]
  );

  return {
    run,
    isActive: isSearchRunActive(run),
    start,
    starting,
    error: error as unknown,
    isLoading,
    refresh: () => mutate(),
  };
}
