import useSWR from "swr";
import { JOBS_DASHBOARD_API, getSearchStatus } from "@/lib/api/jobs";
import type { SearchStatus } from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/search-status`. */
export const SEARCH_STATUS_KEY = `${JOBS_DASHBOARD_API}/search-status`;

/**
 * Free match eligibility, the last completed search run ("Last searched ...") and
 * counters for Jobs For You. Callers refresh it when a run starts or finishes
 * here, or a start finds the free scores or the cost changed. It is also read
 * again when the tab regains focus (SWR's focus throttle; a cheap read, no
 * provider or model call): free scores used in another tab or on another
 * device would otherwise still show as left, and a card's Score said to be
 * free would be charged.
 */
export function useSearchStatus() {
  const { data, error, isLoading, mutate } = useSWR<SearchStatus>(
    SEARCH_STATUS_KEY,
    () => getSearchStatus(),
    { revalidateOnFocus: true }
  );

  return {
    status: data,
    error: error as unknown,
    isLoading,
    refresh: () => mutate(),
  };
}
