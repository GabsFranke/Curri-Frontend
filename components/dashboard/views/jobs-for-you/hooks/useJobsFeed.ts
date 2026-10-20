import useSWR, { unstable_serialize, useSWRConfig, type ScopedMutator } from "swr";
import type { BoardFeedResponse, FeedFacets, FeedItem, FeedQuery, FeedResponse, FeedView } from "@/types/jobs.types";
import { useJobsData, type JobsScope, type JobsSearch } from "../context/JobsDataContext";
import { isPostingKey } from "./usePostingDetail";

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

export type FeedFacetsKey =
  | readonly [typeof FEED_KEY_PREFIX, "facets", FeedView]
  | readonly [typeof FEED_KEY_PREFIX, "facets", FeedView, "board", string];

/**
 * SWR key of the facets of one view. Under the feed prefix (so
 * `revalidateFeeds` refreshes it) but never a `FeedKey`, so the optimistic
 * feed page patches leave it alone. The public board's key also names the
 * board and its search (`q`, `where`, and the list's `remote` filter).
 */
export function feedFacetsKey(view: FeedView, scope: JobsScope = "member", search: JobsSearch = {}): FeedFacetsKey {
  if (scope === "member") return [FEED_KEY_PREFIX, "facets", view];
  return [
    FEED_KEY_PREFIX,
    "facets",
    view,
    scope,
    JSON.stringify({ q: search.q, where: search.where, remote: search.remote }),
  ];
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

/**
 * Reloads what Jobs For You shows of jobs whose marks (saved, applied)
 * changed outside it, e.g. on the Applications board: every feed page
 * (`revalidateFeeds`) and the details of `postingIds`, or of every posting
 * without them. Only mounted ones refetch.
 */
export function revalidateJobMarks(mutate: ScopedMutator, postingIds?: readonly string[]): void {
  void revalidateFeeds(mutate);
  void mutate((key) => isPostingKey(key) && (!postingIds || postingIds.includes(key[1])));
}

/** A page as the data context answers it: the inbox's, or the public board's (no `counts`). */
export type FeedPage = FeedResponse | BoardFeedResponse;

const NO_ITEMS: FeedItem[] = [];

/** How often `useJobsFeed` asks for its page again, and whether a cached page is asked for again when it shows. */
export interface JobsFeedOptions {
  /** Ms between two requests of the page (0: never), e.g. while the board's search is still looking. */
  refreshInterval?: number;
  /** False: a page already in the cache (the server's first page) shows as it is, with no request. Default true. */
  revalidateIfStale?: boolean;
}

/**
 * One page of the Jobs For You inbox (`GET feed`, a DB read that never calls
 * a provider), or of the source the jobs data context names, or nothing
 * while `query` is null. The previous page stays visible while the next one
 * loads, and after its first request failed: `dataIsCurrent` tells them apart.
 */
export function useJobsFeed(
  query: FeedQuery | null,
  { refreshInterval = 0, revalidateIfStale = true }: JobsFeedOptions = {}
) {
  const { getFeed } = useJobsData();
  const { cache } = useSWRConfig();
  const key = query ? feedKey(query) : null;
  const { data, error, isLoading, isValidating, mutate } = useSWR<FeedPage, unknown, FeedKey | null>(
    key,
    ([, json]: FeedKey) => getFeed(JSON.parse(json) as FeedQuery),
    { keepPreviousData: true, refreshInterval, revalidateIfStale }
  );

  return {
    data,
    /** `data` is this query's own page (false: none yet, or the previous query's kept on screen). */
    dataIsCurrent: key !== null && cache.get(unstable_serialize(key))?.data !== undefined,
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
  const { getFeed } = useJobsData();
  return useSWR<FeedPage, unknown, FeedKey>(
    feedKey(query),
    ([, json]: FeedKey) => getFeed(JSON.parse(json) as FeedQuery),
    { shouldRetryOnError: false }
  );
}

/**
 * Value counts of one status view (`GET feed/facets`) for the filters
 * dialog, or nothing while `view` is null (the dialog is closed). The
 * public board's also carry its search.
 */
export function useFeedFacets(view: FeedView | null, search?: JobsSearch) {
  const { scope, getFeedFacets } = useJobsData();
  const { data, error, isLoading } = useSWR<FeedFacets, unknown, FeedFacetsKey | null>(
    view ? feedFacetsKey(view, scope, search) : null,
    (key: FeedFacetsKey) =>
      key.length === 3 ? getFeedFacets(key[2]) : getFeedFacets(key[2], JSON.parse(key[4]) as JobsSearch)
  );
  return { facets: data, error, isLoading };
}
