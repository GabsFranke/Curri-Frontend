import useSWR, { type ScopedMutator } from "swr";
import { getFeed } from "@/lib/api/jobs";
import type { FeedItem, FeedQuery, FeedResponse, FeedView } from "@/types/jobs.types";

/** First element of every feed SWR key. */
export const FEED_KEY_PREFIX = "jobs-feed";

export type FeedKey = readonly [typeof FEED_KEY_PREFIX, string];

/**
 * SWR key of one feed page: the prefix plus the serialized `FeedQuery`. A
 * tuple, so the hook brings its own fetcher (`SwrProvider`'s global fetcher
 * only accepts string keys). Build the query with `toFeedQuery` so the key
 * order is stable.
 */
export function feedKey(query: FeedQuery): FeedKey {
  return [FEED_KEY_PREFIX, JSON.stringify(query)];
}

export function isFeedKey(key: unknown): key is FeedKey {
  return (
    Array.isArray(key) &&
    key.length === 2 &&
    key[0] === FEED_KEY_PREFIX &&
    typeof key[1] === "string"
  );
}

/** Status view of a feed key (`all` when the query has none, as on the backend). */
export function feedKeyView(key: FeedKey): FeedView {
  try {
    const query = JSON.parse(key[1]) as FeedQuery | null;
    return query?.view ?? "all";
  } catch {
    return "all";
  }
}

/**
 * Revalidates every cached feed page. Only mounted pages refetch; the others
 * refetch when they mount again (stale on mount).
 */
export function revalidateFeeds(mutate: ScopedMutator): Promise<unknown[]> {
  return mutate((key) => isFeedKey(key));
}

const fetchFeed = ([, query]: FeedKey) => getFeed(JSON.parse(query) as FeedQuery);

const NO_ITEMS: FeedItem[] = [];

/**
 * One page of the Jobs For You inbox (`GET feed`, a DB read that never calls
 * a provider), or nothing while `query` is null. The previous page stays
 * visible while the next one loads.
 */
export function useJobsFeed(query: FeedQuery | null) {
  const key = query ? feedKey(query) : null;
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    FeedResponse,
    unknown,
    FeedKey | null
  >(key, fetchFeed, { keepPreviousData: true });

  return {
    data,
    items: data?.items ?? NO_ITEMS,
    total: data?.total ?? 0,
    counts: data?.counts,
    hasMore: data?.hasMore ?? false,
    error,
    isLoading,
    isValidating,
    key,
    refresh: () => mutate(),
  };
}
