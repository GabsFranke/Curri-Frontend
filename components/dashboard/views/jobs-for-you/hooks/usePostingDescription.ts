import { useCallback } from "react";
import { useSWRConfig } from "swr";
import { deletePostingDescription, putPostingDescription } from "@/lib/api/jobs";
import { cleanPastedDescription, isOutcomeUnknown } from "@/lib/jobs/jobUtils";
import type { FeedItem, JobState } from "@/types/jobs.types";
import { revalidateFeeds } from "./useJobsFeed";
import { isPostingKey, postingDetailKey } from "./usePostingDetail";

/**
 * Save or remove the full description the user pasted for a posting
 * (scoring and CV tailoring use it). The cached detail shows the change at
 * once; then the detail and every feed page are revalidated (the score may
 * become outdated). Both reject with the API error; when the outcome is
 * unknown (network error, 5xx) the detail and the feed are reloaded first.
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
      await mutate(
        postingDetailKey(postingId),
        (current: FeedItem | undefined) =>
          current
            ? {
                ...current,
                customDescription,
                state: state ?? { ...current.state, hasCustomDescription: customDescription !== null },
              }
            : current,
        { revalidate: false }
      );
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
