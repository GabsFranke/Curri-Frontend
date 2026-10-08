import { useCallback } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  JOBS_DASHBOARD_API,
  applySavedSearch,
  createSavedSearch,
  deleteSavedSearch,
  listSavedSearches,
} from "@/lib/api/jobs";
import type { SavedJobSearch, SearchDraft } from "@/types/jobs.types";
import { SEARCH_DRAFT_KEY } from "./useSearchDraft";

/** SWR key of `GET /dashboard/jobs/saved-searches`. */
export const SAVED_SEARCHES_KEY = `${JOBS_DASHBOARD_API}/saved-searches`;

const EMPTY: SavedJobSearch[] = [];

export interface UseSavedSearchesOptions {
  /** Saves pending draft edits first (`useSearchDraft().flush`): both actions use the server draft. */
  flush?: () => Promise<void>;
}

/** Named snapshots of the search draft: list, save (upsert by name), apply and delete. */
export function useSavedSearches({ flush }: UseSavedSearchesOptions = {}) {
  const { mutate: mutateCache } = useSWRConfig();
  const { data, error, isLoading, mutate } = useSWR<SavedJobSearch[]>(
    SAVED_SEARCHES_KEY,
    () => listSavedSearches(),
    { revalidateOnFocus: false }
  );

  /** Saves the server draft under `name`; a search with the same name is overwritten. */
  const save = useCallback(
    async (name: string): Promise<SavedJobSearch> => {
      await flush?.();
      const saved = await createSavedSearch({ name });
      await mutate(
        (current = []) => [saved, ...current.filter((item) => item.id !== saved.id)],
        { revalidate: false }
      );
      return saved;
    },
    [flush, mutate]
  );

  /**
   * Copies a saved search into the draft and shows it (`useSearchDraft`
   * picks it up). Running it is a separate `useSearchRun().start()`.
   */
  const apply = useCallback(
    async (id: string): Promise<SearchDraft> => {
      await flush?.();
      const draft = await applySavedSearch(id);
      await mutateCache(SEARCH_DRAFT_KEY, draft, { revalidate: false });
      return draft;
    },
    [flush, mutateCache]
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
    apply,
    remove,
    refresh: () => mutate(),
  };
}
