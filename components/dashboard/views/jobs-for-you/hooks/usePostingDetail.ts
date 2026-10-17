import useSWR from "swr";
import { getApiErrorStatus } from "@/lib/jobs/jobUtils";
import type { FeedItem } from "@/types/jobs.types";
import { useJobsData } from "../context/JobsDataContext";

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

/** 404 JOB_NOT_FOUND, or 400 for an id that is not a UUID (e.g. an edited `job` URL param). */
const isNotInFeed = (err: unknown) => {
  const status = getApiErrorStatus(err);
  return status === 404 || status === 400;
};

/**
 * One posting of the user's feed with its full description, for the detail
 * drawer (null `postingId`: closed). The card's feed item (snippet
 * description) is shown until the detail arrives. `notFound` is true when
 * the posting is not in the user's feed (404 JOB_NOT_FOUND, or 400 for a
 * malformed id); neither is retried.
 */
export function usePostingDetail(postingId: string | null, fallback?: FeedItem) {
  const { getPosting } = useJobsData();
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    FeedItem,
    unknown,
    PostingKey | null
  >(postingId ? postingDetailKey(postingId) : null, ([, id]: PostingKey) => getPosting(id), {
    fallbackData: fallback && fallback.postingId === postingId ? fallback : undefined,
    // Never show the previous posting while switching to another one.
    keepPreviousData: false,
    shouldRetryOnError: (err) => !isNotInFeed(err),
  });

  return {
    item: postingId ? (data ?? null) : null,
    error,
    notFound: isNotInFeed(error),
    isLoading,
    isValidating,
    refresh: () => mutate(),
  };
}
