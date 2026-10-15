import useSWR, { type ScopedMutator } from "swr";
import { getFeed, getFeedFacets } from "@/lib/api/jobs";
import type { FeedFacets, FeedItem, FeedQuery, FeedResponse, FeedView } from "@/types/jobs.types";

/** First element of every feed SWR key (feed pages and facets). */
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

export type FeedFacetsKey = readonly [typeof FEED_KEY_PREFIX, "facets", FeedView];

/**
 * SWR key of the facets of one view. Under the feed prefix (so
 * `revalidateFeeds` refreshes it) but never a `FeedKey`, so the optimistic
 * feed page patches leave it alone.
 */
export function feedFacetsKey(view: FeedView): FeedFacetsKey {
  return [FEED_KEY_PREFIX, "facets", view];
}

/** A feed key of one batch of a stack's jobs (a query with `stackKey`). */
export function isStackBatchKey(key: unknown): boolean {
  if (!isFeedKey(key)) return false;
  try {
    return (JSON.parse(key[1]) as FeedQuery | null)?.stackKey !== undefined;
  } catch {
    return false;
  }
}

/**
 * Revalidates every cached feed page and facets. Only mounted ones refetch;
 * the others refetch when they mount again (stale on mount). With
 * `stackBatches: false` the batches of the stacks' jobs are left out (each
 * one is a full stacked read on the server), for frequent refreshes like a
 * run's progress; the state patches still reach them.
 */
export function revalidateFeeds(
  mutate: ScopedMutator,
  { stackBatches = true }: { stackBatches?: boolean } = {}
): Promise<unknown[]> {
  return mutate(
    (key) => Array.isArray(key) && key[0] === FEED_KEY_PREFIX && (stackBatches || !isStackBatchKey(key))
  );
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

/**
 * One batch of a stack's jobs (a feed page with `stackKey`), under its feed
 * key like any page, so the state patches and `revalidateFeeds` reach it. A
 * failure is not retried by itself: the stack's › asks again.
 */
export function useStackBatch(query: FeedQuery) {
  return useSWR<FeedResponse, unknown, FeedKey>(feedKey(query), fetchFeed, { shouldRetryOnError: false });
}

const fetchFacets = ([, , view]: FeedFacetsKey) => getFeedFacets(view);

/**
 * Value counts of one status view (`GET feed/facets`) for the filters
 * dialog, or nothing while `view` is null (the dialog is closed).
 */
export function useFeedFacets(view: FeedView | null) {
  const { data, error, isLoading } = useSWR<FeedFacets, unknown, FeedFacetsKey | null>(
    view ? feedFacetsKey(view) : null,
    fetchFacets
  );
  return { facets: data, error, isLoading };
}
