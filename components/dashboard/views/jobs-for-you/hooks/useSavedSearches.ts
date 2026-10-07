import { useCallback } from "react";
import useSWR from "swr";
import {
  JOBS_DASHBOARD_API,
  createSavedSearch,
  deleteSavedSearch,
  listSavedSearches,
} from "@/lib/api/jobs";
import type { CreateSavedSearchRequest, SavedJobSearch } from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/saved-searches`. */
export const SAVED_SEARCHES_KEY = `${JOBS_DASHBOARD_API}/saved-searches`;

const EMPTY: SavedJobSearch[] = [];

/** Saved query sets: list, save (upsert by name) and delete. */
export function useSavedSearches() {
  const { data, error, isLoading, mutate } = useSWR<SavedJobSearch[]>(
    SAVED_SEARCHES_KEY,
    () => listSavedSearches(),
    { revalidateOnFocus: false }
  );

  /** Saves the search; a search with the same name is overwritten server side. */
  const save = useCallback(
    async (body: CreateSavedSearchRequest): Promise<SavedJobSearch> => {
      const saved = await createSavedSearch(body);
      await mutate(
        (current = []) => [saved, ...current.filter((item) => item.id !== saved.id)],
        { revalidate: false }
      );
      return saved;
    },
    [mutate]
  );

  /** Optimistic delete; the entry comes back if the request fails. */
  const remove = useCallback(
    async (id: string): Promise<void> => {
      await mutate(
        async (current = []) => {
          await deleteSavedSearch(id);
          return current.filter((item) => item.id !== id);
        },
        {
          optimisticData: (current = []) => current.filter((item) => item.id !== id),
          rollbackOnError: true,
          revalidate: false,
        }
      );
    },
    [mutate]
  );

  return {
    savedSearches: data ?? EMPTY,
    error: error as unknown,
    isLoading,
    save,
    remove,
    refresh: () => mutate(),
  };
}
