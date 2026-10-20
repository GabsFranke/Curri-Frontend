import useSWR from "swr";
import { getApplication, type ApplicationDetail } from "@/lib/api/applications";
import { applicationKey } from "@/hooks/useApplications";

/**
 * One application with its status history (oldest event first), on
 * `applicationKey(id)`; nothing is asked without an id. `useApplications`
 * updates it at once on a move and reloads it after any change.
 */
export function useApplication(id: string | null) {
  const { data, error, isLoading, mutate } = useSWR<ApplicationDetail>(
    id ? applicationKey(id) : null,
    () => getApplication(id as string)
  );

  return {
    application: data,
    error: error as unknown,
    isLoading,
    refresh: () => mutate(),
  };
}
