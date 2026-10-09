import { useCallback } from "react";
import { useSWRConfig } from "swr";
import { deletePostingDescription, putPostingDescription } from "@/lib/api/jobs";
import type { FeedItem, JobState } from "@/types/jobs.types";
import { revalidateFeeds } from "./useJobsFeed";
import { isPostingKey, postingDetailKey } from "./usePostingDetail";

/**
 * Save or remove the full description the user pasted for a posting
 * (scoring and CV tailoring use it). The cached detail shows the change at
 * once; then the detail and every feed page are revalidated (the score may
 * become outdated). Both reject with the API error.
 */
export function usePostingDescription() {
  const { mutate } = useSWRConfig();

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
      void mutate((key) => isPostingKey(key, postingId));
      void revalidateFeeds(mutate);
    },
    [mutate]
  );

  /** Saves `text` (trimmed; 200..12000 characters) as the posting's full description. */
  const save = useCallback(
    async (postingId: string, text: string): Promise<void> => {
      const trimmed = text.trim();
      const response = await putPostingDescription(postingId, trimmed);
      await refresh(postingId, trimmed, response.state);
    },
    [refresh]
  );

  /** Removes the pasted description; the posting's own description shows again. */
  const remove = useCallback(
    async (postingId: string): Promise<void> => {
      await deletePostingDescription(postingId);
      await refresh(postingId, null);
    },
    [refresh]
  );

  return { save, remove };
}
