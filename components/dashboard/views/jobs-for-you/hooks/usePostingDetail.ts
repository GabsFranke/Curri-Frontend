import useSWR from "swr";
import { getPosting } from "@/lib/api/jobs";
import { getApiErrorStatus } from "@/lib/jobs/jobUtils";
import type { FeedItem } from "@/types/jobs.types";

/** First element of every posting detail SWR key. */
export const POSTING_KEY_PREFIX = "jobs-posting";

export type PostingKey = readonly [typeof POSTING_KEY_PREFIX, string];

/** SWR key of `GET postings/:postingId` (tuple, so the hook brings its own fetcher). */
export function postingDetailKey(postingId: string): PostingKey {
  return [POSTING_KEY_PREFIX, postingId];
}

/** True for a posting detail key, or for that posting's key when `postingId` is given. */
export function isPostingKey(key: unknown, postingId?: string): key is PostingKey {
  return (
    Array.isArray(key) &&
    key.length === 2 &&
    key[0] === POSTING_KEY_PREFIX &&
    typeof key[1] === "string" &&
    (postingId === undefined || key[1] === postingId)
  );
}

const fetchPosting = ([, postingId]: PostingKey) => getPosting(postingId);

/**
 * One posting of the user's feed with its full description, for the detail
 * drawer (null `postingId`: closed). The card's feed item (snippet
 * description) is shown until the detail arrives. `notFound` is true when
 * the posting is not in the user's feed (404 JOB_NOT_FOUND); a 404 is not
 * retried.
 */
export function usePostingDetail(postingId: string | null, fallback?: FeedItem) {
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    FeedItem,
    unknown,
    PostingKey | null
  >(postingId ? postingDetailKey(postingId) : null, fetchPosting, {
    fallbackData: fallback && fallback.postingId === postingId ? fallback : undefined,
    // Never show the previous posting while switching to another one.
    keepPreviousData: false,
    shouldRetryOnError: (err) => getApiErrorStatus(err) !== 404,
  });

  return {
    item: postingId ? (data ?? null) : null,
    error,
    notFound: getApiErrorStatus(error) === 404,
    isLoading,
    isValidating,
    refresh: () => mutate(),
  };
}
