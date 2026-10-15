import { useCallback, useEffect, useMemo, useState } from "react";
import { useSWRConfig } from "swr";
import { MAX_FEED_PAGE } from "@/lib/jobs/feedUrlState";
import type { FeedItem, FeedQuery, FeedResponse } from "@/types/jobs.types";
import { feedKey } from "./useJobsFeed";

/** Jobs a stack asks for at a time, once it shows the second-to-last of its loaded jobs. */
export const STACK_BATCH_SIZE = 20;

/** What a mounted `StackBatchLoader` reports: its page once loaded, or that it failed. */
export interface StackBatchSnapshot {
  data?: FeedResponse;
  /** No page, and the last request failed (it is not retried by itself). */
  failed: boolean;
}

/** One stack of the page, as the list shows it. */
export interface FeedStackView {
  key: string;
  /** The company as the stack's first job posts it. */
  company: string;
  /** Every job of the stack under the filters: the server's count, less the jobs that left the list since. */
  total: number;
  /** The jobs loaded, in the stack's order: the ones the page holds, then the loaded batches. */
  items: FeedItem[];
  /** Position of the shown job in `items`. */
  index: number;
  /** The next batch is on its way. */
  loadingMore: boolean;
  /** The next batch failed: `loadMore` asks again. */
  loadMoreFailed: boolean;
}

/** The job a stack shows, and its position then (shown instead when the job is no longer in the stack). */
interface StackPosition {
  postingId: string;
  index: number;
}

interface StacksState {
  /** The list (filters and sort) the positions and batches belong to. */
  list: string;
  positions: ReadonlyMap<string, StackPosition>;
  /** Batches asked for per stack key: feed pages 1 to n of `STACK_BATCH_SIZE` jobs with `stackKey`. */
  pages: ReadonlyMap<string, number>;
}

interface StackEntry {
  view: FeedStackView;
  pages: number;
  /** The batch to ask again for (it failed). */
  failed: FeedQuery | null;
  /** More jobs can be asked for now: none on their way, none failed, and the server has more. */
  canAsk: boolean;
}

const NO_POSITIONS: ReadonlyMap<string, StackPosition> = new Map();
const NO_PAGES: ReadonlyMap<string, number> = new Map();
const NO_ITEMS: FeedItem[] = [];

/**
 * The `GET feed` query of one batch of a stack's jobs: the list's view,
 * filters and sort (`list`), flat (no `stack`), `STACK_BATCH_SIZE` per page.
 */
export function stackBatchQuery(list: FeedQuery, stackKey: string, page: number): FeedQuery {
  return { ...list, page, limit: STACK_BATCH_SIZE, stackKey };
}

/**
 * The stacks of a stacked feed page (`FeedResponse.stacks`, null for a flat
 * page) with the job each one shows, kept per stack key as the shown job and
 * its position, so a revalidation or a new order keeps it. When that job is
 * no longer in the stack, the job now at its position shows (or the last
 * one), and the kept entry stays until the user moves again. New stacks
 * start at their first job; another `list` (filters, sort) starts over.
 *
 * The page holds the first jobs of each stack. Once a stack shows the
 * second-to-last of its loaded jobs and the server has more, the next batch
 * of `STACK_BATCH_SIZE` is asked for with `stackKey`: a feed page under the
 * feed SWR keys, loaded by a mounted `StackBatchLoader` per entry of
 * `batches`, so the hide, save and seen patches and the revalidations reach
 * it. Batches are merged by `postingId` after the held jobs. A failed batch
 * waits for `loadMore`.
 */
export function useFeedStacks(feed: FeedResponse | undefined, list: FeedQuery) {
  const { mutate } = useSWRConfig();
  const listId = JSON.stringify(list);
  const [stored, setStored] = useState<StacksState>(() => ({ list: listId, positions: NO_POSITIONS, pages: NO_PAGES }));
  // Another filter or sort is another list: its stacks start at their first job.
  const positions = stored.list === listId ? stored.positions : NO_POSITIONS;
  const pages = stored.list === listId ? stored.pages : NO_PAGES;
  const [batches, setBatches] = useState<ReadonlyMap<string, StackBatchSnapshot>>(() => new Map());

  const update = useCallback(
    (change: (state: StacksState) => StacksState) =>
      setStored((current) =>
        change(current.list === listId ? current : { list: listId, positions: NO_POSITIONS, pages: NO_PAGES })
      ),
    [listId]
  );

  const onBatchChange = useCallback((id: string, batch: StackBatchSnapshot | null) => {
    setBatches((current) => {
      const next = new Map(current);
      if (batch) next.set(id, batch);
      else next.delete(id);
      return next;
    });
  }, []);

  const entries = useMemo((): StackEntry[] | null => {
    if (!feed?.stacks) return null;
    const held = new Map(feed.items.map((item) => [item.postingId, item]));
    const result: StackEntry[] = [];
    for (const stack of feed.stacks) {
      const items: FeedItem[] = [];
      const listed = new Set<string>();
      const add = (item: FeedItem | undefined) => {
        if (!item || listed.has(item.postingId)) return;
        listed.add(item.postingId);
        items.push(item);
      };
      stack.postingIds.forEach((postingId) => add(held.get(postingId)));
      const asked = pages.get(stack.key) ?? 0;
      let total = stack.total;
      let hasMore = true;
      let pending = false;
      let failed: FeedQuery | null = null;
      for (let page = 1; page <= asked; page += 1) {
        const query = stackBatchQuery(list, stack.key, page);
        const batch = batches.get(feedKey(query)[1]);
        if (batch?.data) {
          batch.data.items.forEach(add);
          // A job that left the list since leaves the count of the batch that held it.
          total = Math.min(total, batch.data.total);
          hasMore = batch.data.hasMore;
        } else if (batch?.failed) {
          failed = query;
        } else {
          pending = true;
        }
      }
      if (items.length === 0) continue;
      // The last batch said there is no more: every job of the stack is loaded.
      total = hasMore ? Math.max(total, items.length) : items.length;
      const position = positions.get(stack.key);
      let index = 0;
      if (position) {
        const at = items.findIndex((item) => item.postingId === position.postingId);
        index = at >= 0 ? at : Math.min(position.index, items.length - 1);
      }
      result.push({
        view: {
          key: stack.key,
          company: stack.company,
          total,
          items,
          index,
          loadingMore: pending,
          loadMoreFailed: failed !== null && !pending,
        },
        pages: asked,
        failed,
        canAsk: !pending && failed === null && hasMore && items.length < total && asked < MAX_FEED_PAGE,
      });
    }
    return result;
  }, [feed, list, positions, pages, batches]);

  // A stack showing the second-to-last of its loaded jobs asks for the next batch (once per batch).
  const wanted = JSON.stringify(
    (entries ?? [])
      .filter((entry) => entry.canAsk && entry.view.index >= entry.view.items.length - 2)
      .map((entry) => [entry.view.key, entry.pages])
  );
  useEffect(() => {
    const asks = JSON.parse(wanted) as Array<[string, number]>;
    if (asks.length === 0) return;
    update((state) => {
      const next = new Map(state.pages);
      for (const [key, asked] of asks) next.set(key, Math.max(next.get(key) ?? 0, asked + 1));
      return { ...state, pages: next };
    });
  }, [wanted, update]);

  /** Shows the stack's job at `index` of its loaded jobs. */
  const show = useCallback(
    (key: string, index: number) => {
      const item = entries?.find((entry) => entry.view.key === key)?.view.items[index];
      if (!item) return;
      update((state) => ({
        ...state,
        positions: new Map(state.positions).set(key, { postingId: item.postingId, index }),
      }));
    },
    [entries, update]
  );

  /** Asks again for a failed batch, or for the next one. */
  const loadMore = useCallback(
    (key: string) => {
      const entry = entries?.find((candidate) => candidate.view.key === key);
      if (!entry) return;
      if (entry.failed) {
        void mutate(feedKey(entry.failed));
        return;
      }
      if (!entry.canAsk) return;
      update((state) => ({
        ...state,
        pages: new Map(state.pages).set(key, Math.max(state.pages.get(key) ?? 0, entry.pages + 1)),
      }));
    },
    [entries, mutate, update]
  );

  /**
   * The stack that shows this job (it is leaving, e.g. hidden) shows the next
   * one instead, or the previous one at the end, and keeps showing it when
   * the job comes back. Returns that stack's key and its place on the page,
   * and whether it keeps a job; null when no stack shows the job.
   */
  const showInstead = useCallback(
    (postingId: string): { key: string; cell: number; keepsJobs: boolean } | null => {
      const cell = entries?.findIndex((entry) => entry.view.items[entry.view.index]?.postingId === postingId) ?? -1;
      if (!entries || cell === -1) return null;
      const { key, items, index } = entries[cell].view;
      const nextIndex = index + 1 < items.length ? index : index - 1;
      const other = items[index + 1] ?? items[index - 1];
      if (other) {
        update((state) => ({
          ...state,
          positions: new Map(state.positions).set(key, { postingId: other.postingId, index: nextIndex }),
        }));
      }
      return { key, cell, keepsJobs: Boolean(other) };
    },
    [entries, update]
  );

  const stacks = useMemo(() => entries?.map((entry) => entry.view) ?? null, [entries]);
  /** Every job loaded: the page's, then the batches'. */
  const items = useMemo(
    () => (stacks ? stacks.flatMap((stack) => stack.items) : (feed?.items ?? NO_ITEMS)),
    [stacks, feed]
  );
  const batchQueries = useMemo(
    () =>
      (entries ?? []).flatMap((entry) =>
        Array.from({ length: entry.pages }, (_, page) => stackBatchQuery(list, entry.view.key, page + 1))
      ),
    [entries, list]
  );

  return { stacks, items, batches: batchQueries, onBatchChange, show, loadMore, showInstead };
}
