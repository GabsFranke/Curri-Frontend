import { useMemo } from "react";
import { toFeedFilterQuery, toFeedQuery, type FeedUrlState } from "@/lib/jobs/feedUrlState";
import { describeFiltersInView } from "@/lib/jobs/jobFilters";
import type { FeedQuery } from "@/types/jobs.types";
import { useFeedStacks } from "./useFeedStacks";
import { useJobsFeed, type JobsFeedOptions } from "./useJobsFeed";

export interface JobsResultsOptions extends JobsFeedOptions {
  /** Loads the list (false: nothing is asked, e.g. another tab shows). Default true. */
  enabled?: boolean;
  /**
   * Adds to every `GET feed` query the list makes, the page's and its
   * stacks' batches alike (e.g. the board's search). Pass a stable function.
   */
  toQuery?: (query: FeedQuery) => FeedQuery;
}

const SAME_QUERY = (query: FeedQuery) => query;

/**
 * The list the URL state asks for: the feed page (the All view stacked by
 * company), its stacks with the jobs they loaded, the cards on screen, and
 * whether filters narrow it.
 */
export function useJobsResults(
  state: FeedUrlState,
  { enabled = true, toQuery = SAME_QUERY, ...feedOptions }: JobsResultsOptions = {}
) {
  // The All view comes stacked by company: a page of stacks, each where its best job falls under the sort.
  const feedQuery = useMemo(() => {
    const query = toQuery(toFeedQuery(state));
    return state.view === "all" ? { ...query, stack: true } : query;
  }, [state, toQuery]);
  // The page's own options (not its stacks' batches').
  const feed = useJobsFeed(enabled ? feedQuery : null, feedOptions);
  /** The All view's list, which a stack loads the rest of its jobs from. */
  const stackList = useMemo(
    () => toQuery({ view: "all" as const, sort: state.sort, ...toFeedFilterQuery(state.filters) }),
    [state.sort, state.filters, toQuery]
  );
  /** Names the list in each stack's `shownKey`: a › press made in another list never moves this one. */
  const stackListId = useMemo(() => JSON.stringify(stackList), [stackList]);
  // A page kept on screen while the next list or page loads is not current: it pins no stack.
  const feedStacks = useFeedStacks(feed.data, stackList, feed.dataIsCurrent);
  const { stacks, showInstead } = feedStacks;
  /** Every job loaded: the page's, and the batches its stacks loaded. */
  const items = feedStacks.items;
  /** The jobs whose cards are on screen: the job each stack shows, or the whole page. */
  const cardItems = useMemo(() => (stacks ? stacks.map((stack) => stack.items[stack.index]) : items), [stacks, items]);
  // Only All is filtered: the other views are never a "filtered" list.
  const hasFilters = describeFiltersInView(state.filters, state.view).length > 0;

  return { feedQuery, feed, stackListId, feedStacks, stacks, showInstead, items, cardItems, hasFilters };
}

export type JobsResults = ReturnType<typeof useJobsResults>;
