import useSWR from "swr";
import { JOBS_DASHBOARD_API, getSearchStatus } from "@/lib/api/jobs";
import type { SearchStatus } from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/search-status`. */
export const SEARCH_STATUS_KEY = `${JOBS_DASHBOARD_API}/search-status`;

/**
 * Free match eligibility, the last completed search run ("Last searched ...") and
 * counters for Jobs For You. Not revalidated on focus: callers refresh it
 * explicitly when a search or match run finishes, the only events that change it.
 */
export function useSearchStatus() {
  const { data, error, isLoading, mutate } = useSWR<SearchStatus>(
    SEARCH_STATUS_KEY,
    () => getSearchStatus(),
    { revalidateOnFocus: false }
  );

  return {
    status: data,
    error: error as unknown,
    isLoading,
    refresh: () => mutate(),
  };
}
