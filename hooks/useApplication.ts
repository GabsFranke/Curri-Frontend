import useSWR from "swr";
import { getApplication, type ApplicationDetail } from "@/lib/api/applications";
import { ApiError } from "@/lib/api/client";
import { applicationKey } from "@/hooks/useApplications";

/** A 404 (deleted, or a stale `?application=` link) stays one: no retries. */
const retriesUnlessGone = (error: Error) => !(error instanceof ApiError && error.statusCode === 404);

/**
 * One application with its status history (oldest event first), on
 * `applicationKey(id)`; nothing is asked without an id. `useApplications`
 * updates it at once on a move and reloads it after any change. A 404 is not
 * retried.
 */
export function useApplication(id: string | null) {
  const { data, error, isLoading, mutate } = useSWR<ApplicationDetail>(
    id ? applicationKey(id) : null,
    () => getApplication(id as string),
    { shouldRetryOnError: retriesUnlessGone }
  );

  return {
    application: data,
    error: error as unknown,
    isLoading,
    refresh: () => mutate(),
  };
}
