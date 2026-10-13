import { useCallback } from "react";
import { useSWRConfig } from "swr";
import { deletePostingDescription, putPostingDescription } from "@/lib/api/jobs";
import { cleanPastedDescription, isOutcomeUnknown } from "@/lib/jobs/jobUtils";
import type { FeedItem, FeedResponse, JobState } from "@/types/jobs.types";
import { isFeedKey, revalidateFeeds } from "./useJobsFeed";
import { isPostingKey, postingDetailKey } from "./usePostingDetail";

/**
 * Save or remove the full description the user pasted for a posting
 * (scoring and CV tailoring use it). The cached detail and every cached feed
 * page show the change at once: a pasted description makes the job
 * scorable (a card that offered "Add description" offers Score); removing
 * it from a job that only has the source's short description makes it
 * unscorable again and drops its score (the server clears it). Then the
 * detail and every feed page are revalidated (a score may become
 * outdated). Both reject with the API error; when the outcome is unknown
 * (network error, 5xx) the detail and the feed are reloaded first.
 */
export function usePostingDescription() {
  const { mutate } = useSWRConfig();

  const revalidate = useCallback(
    (postingId: string) => {
      void mutate((key) => isPostingKey(key, postingId));
      void revalidateFeeds(mutate);
    },
    [mutate]
  );

  const refresh = useCallback(
    async (postingId: string, customDescription: string | null, state?: JobState) => {
      const patch = (item: FeedItem): FeedItem => {
        const next = { ...item, state: state ?? { ...item.state, hasCustomDescription: customDescription !== null } };
        if (customDescription !== null) return { ...next, scorable: true };
        // Only the short description is left: not scorable, and its score came from the text that is gone.
        if (item.job.descriptionComplete === false) return { ...next, scorable: false, match: null, scoreOutdated: false, outdatedReason: null };
        return next;
      };
      await Promise.all([
        mutate(
          postingDetailKey(postingId),
          (current: FeedItem | undefined) => (current ? { ...patch(current), customDescription } : current),
          { revalidate: false }
        ),
        mutate<FeedResponse>(
          (key) => isFeedKey(key),
          (current) =>
            current && {
              ...current,
              items: current.items.map((entry) => (entry.postingId === postingId ? patch(entry) : entry)),
            },
          { revalidate: false }
        ),
      ]);
      revalidate(postingId);
    },
    [mutate, revalidate]
  );

  /** Runs a request; when its outcome is unknown, the server state is reloaded before rethrowing. */
  const settle = useCallback(
    async <T,>(postingId: string, request: () => Promise<T>): Promise<T> => {
      try {
        return await request();
      } catch (err) {
        if (isOutcomeUnknown(err)) revalidate(postingId);
        throw err;
      }
    },
    [revalidate]
  );

  /** Saves `text` (cleaned like the backend does; 200..12000 characters) as the posting's full description. */
  const save = useCallback(
    async (postingId: string, text: string): Promise<void> => {
      const cleaned = cleanPastedDescription(text);
      const response = await settle(postingId, () => putPostingDescription(postingId, cleaned));
      await refresh(postingId, cleaned, response.state);
    },
    [refresh, settle]
  );

  /** Removes the pasted description; the posting's own description shows again. */
  const remove = useCallback(
    async (postingId: string): Promise<void> => {
      await settle(postingId, () => deletePostingDescription(postingId));
      await refresh(postingId, null);
    },
    [refresh, settle]
  );

  return { save, remove };
}
