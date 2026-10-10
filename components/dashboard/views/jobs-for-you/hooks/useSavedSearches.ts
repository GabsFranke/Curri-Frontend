import { useCallback } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  JOBS_DASHBOARD_API,
  applySavedSearch,
  createSavedSearch,
  deleteSavedSearch,
  listSavedSearches,
} from "@/lib/api/jobs";
import { getJobsErrorCode } from "@/lib/jobs/jobUtils";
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
   * picks it up). Running it is a separate `useSearchRun().start()`. A search
   * deleted meanwhile (404 SAVED_SEARCH_NOT_FOUND) reloads the list; the
   * error is rethrown.
   */
  const apply = useCallback(
    async (id: string): Promise<SearchDraft> => {
      await flush?.();
      let draft: SearchDraft;
      try {
        draft = await applySavedSearch(id);
      } catch (err) {
        if (getJobsErrorCode(err) === "SAVED_SEARCH_NOT_FOUND") void mutate();
        throw err;
      }
      await mutateCache(SEARCH_DRAFT_KEY, draft, { revalidate: false });
      return draft;
    },
    [flush, mutate, mutateCache]
  );

  /**
   * Optimistic delete; the entry comes back if the request fails. A search
   * already gone (404 SAVED_SEARCH_NOT_FOUND) counts as deleted, and the list
   * is loaded again.
   */
  const remove = useCallback(
    async (id: string): Promise<void> => {
      let gone = false;
      await mutate(
        async (current = []) => {
          try {
            await deleteSavedSearch(id);
          } catch (err) {
            if (getJobsErrorCode(err) !== "SAVED_SEARCH_NOT_FOUND") throw err;
            gone = true;
          }
          return current.filter((item) => item.id !== id);
        },
        {
          optimisticData: (current = []) => current.filter((item) => item.id !== id),
          rollbackOnError: true,
          revalidate: false,
        }
      );
      if (gone) void mutate();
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
