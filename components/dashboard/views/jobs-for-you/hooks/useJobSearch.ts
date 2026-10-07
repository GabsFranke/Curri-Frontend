import { useCallback, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { hideJob as hideJobApi, searchJobs, unhideJob } from "@/lib/api/jobs";
import { jobKey } from "@/lib/jobs/jobUtils";
import type {
  DashboardSearchRequest,
  JobListing,
  JobMatchScore,
  JobSearchResponse,
} from "@/types/jobs.types";

/** Default page size of the dashboard search. */
export const JOBS_PAGE_SIZE = 20;

export type JobSearchKey = readonly ["jobs-search", string];

/**
 * SWR key of a dashboard search. A tuple, so the hook brings its own fetcher
 * (`SwrProvider`'s global fetcher only accepts string keys). `refresh` is
 * never part of the key: a refresh replaces the cached page in place.
 */
export function jobSearchKey(request: DashboardSearchRequest): JobSearchKey {
  const rest: DashboardSearchRequest = { ...request };
  delete rest.refresh;
  return ["jobs-search", JSON.stringify(rest)];
}

const fetchJobSearch = ([, body]: JobSearchKey) =>
  searchJobs(JSON.parse(body) as DashboardSearchRequest);

/** Copy of `response` with `matches` merged into its `matches` map (keyed `${source}:${jobId}`). */
export function mergeMatchesInto(
  response: JobSearchResponse,
  matches: JobMatchScore[]
): JobSearchResponse {
  if (matches.length === 0) return response;
  const merged = { ...response.matches };
  for (const match of matches) merged[jobKey(match)] = match;
  return { ...response, matches: merged };
}

const NO_MATCHES: JobSearchResponse["matches"] = {};

interface HiddenEntry {
  job: JobListing;
  index: number;
  /** Page the job was hidden from; undo restores it there even after a page change. */
  pageKey: JobSearchKey;
}

/**
 * Dashboard job search for `request` (null: no search yet).
 *
 * Never revalidates on its own (focus, reconnect, stale key) and never
 * retries, so each search runs the provider fan-out at most once; `refresh()`
 * is the explicit way to bypass the backend cache.
 *
 * `data` is undefined while the current request has an error, so a failed
 * page never shows the previous page's cards. Cache writes that follow an
 * await (refresh, undo, match results) go to the page they were started on,
 * not to whatever page is current when they land.
 */
export function useJobSearch(request: DashboardSearchRequest | null) {
  const key = request ? jobSearchKey(request) : null;
  const {
    data: swrData,
    error,
    isLoading,
    isValidating,
    mutate,
  } = useSWR<JobSearchResponse, unknown, JobSearchKey | null>(key, fetchJobSearch, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    shouldRetryOnError: false,
    keepPreviousData: true,
  });
  // `keepPreviousData` returns the previous page when this one failed.
  const data = error ? undefined : swrData;
  const { mutate: mutateCache } = useSWRConfig();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const hiddenRef = useRef(new Map<string, HiddenEntry>());

  /** Puts a hidden job back at its previous position (no-op when it is not hidden). */
  const restore = useCallback(
    async (id: string): Promise<void> => {
      const entry = hiddenRef.current.get(id);
      if (!entry) return;
      hiddenRef.current.delete(id);
      await mutateCache(
        entry.pageKey,
        (current?: JobSearchResponse) => {
          if (!current || current.jobs.some((item) => jobKey(item) === id)) return current;
          const jobs = [...current.jobs];
          jobs.splice(Math.min(entry.index, jobs.length), 0, entry.job);
          return { ...current, jobs, total: current.total + 1 };
        },
        { revalidate: false }
      );
    },
    [mutateCache]
  );

  /** Optimistically removes the job, then hides it server side; restores it when that fails. */
  const hideJob = useCallback(
    async (job: JobListing): Promise<void> => {
      if (!request) return;
      const pageKey = jobSearchKey(request);
      const id = jobKey(job);
      await mutateCache(
        pageKey,
        (current?: JobSearchResponse) => {
          if (!current) return current;
          const index = current.jobs.findIndex((item) => jobKey(item) === id);
          if (index === -1) return current;
          hiddenRef.current.set(id, { job: current.jobs[index], index, pageKey });
          return {
            ...current,
            jobs: current.jobs.filter((_, position) => position !== index),
            total: Math.max(0, current.total - 1),
          };
        },
        { revalidate: false }
      );
      try {
        await hideJobApi(job.source, job.id);
      } catch (err) {
        await restore(id);
        throw err;
      }
    },
    [request, mutateCache, restore]
  );

  /** Undo for `hideJob`: unhides server side, then puts the card back where it was. */
  const undoHide = useCallback(
    async (job: Pick<JobListing, "source" | "id">): Promise<void> => {
      await unhideJob(job.source, job.id);
      await restore(jobKey(job));
    },
    [restore]
  );

  /** One search with `refresh: true` (bypasses the 15-minute provider cache); replaces the page. */
  const refresh = useCallback(async (): Promise<void> => {
    if (!request) return;
    const pageKey = jobSearchKey(request);
    setIsRefreshing(true);
    try {
      const fresh = await searchJobs({ ...request, refresh: true });
      await mutateCache(pageKey, fresh, { revalidate: false });
    } finally {
      setIsRefreshing(false);
    }
  }, [request, mutateCache]);

  /**
   * Updates the cards in place with new match results. Writes into the page
   * of the render this callback came from (the page that was scored).
   */
  const mergeMatches = useCallback(
    async (matches: JobMatchScore[]): Promise<void> => {
      if (!request) return;
      await mutateCache(
        jobSearchKey(request),
        (current?: JobSearchResponse) => (current ? mergeMatchesInto(current, matches) : current),
        { revalidate: false }
      );
    },
    [request, mutateCache]
  );

  return {
    data,
    jobs: data?.jobs ?? [],
    matches: data?.matches ?? NO_MATCHES,
    error,
    isLoading,
    isValidating,
    isRefreshing,
    hideJob,
    undoHide,
    refresh,
    mergeMatches,
    retry: () => mutate(),
  };
}
