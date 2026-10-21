import { useCallback, useEffect, useMemo, useState } from "react";
import { useSWRConfig } from "swr";
import { MAX_FEED_PAGE } from "@/lib/jobs/feedUrlState";
import type { FeedItem, FeedQuery } from "@/types/jobs.types";
import { feedKey, type FeedPage } from "./useJobsFeed";

/** Jobs a stack asks for at a time, once it shows the second-to-last of its loaded jobs. */
export const STACK_BATCH_SIZE = 20;

/** What a mounted `StackBatchLoader` reports: its page once loaded, or that it failed. */
export interface StackBatchSnapshot {
  data?: FeedPage;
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
  /**
   * The jobs loaded, in the stack's order: the ones the page holds, then the loaded batches (for a pinned
   * stack the page no longer holds, its batches only, the first one seeded with the jobs it had).
   */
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

/** A stack a job left from the list (`showInstead`): it keeps its place on the page it was on. */
interface StackPin {
  /** That page (`FeedPage.page`). */
  page: number;
  /** Its place there: the keys of the stacks shown before it then, in order. */
  after: string[];
  company: string;
  /** Its loaded jobs and count then, but the job that left: off the page, its first batch starts as them. */
  items: FeedItem[];
  total: number;
}

interface StacksState {
  /** The list (filters and sort) the positions, batches and pins belong to. */
  list: string;
  positions: ReadonlyMap<string, StackPosition>;
  /** Batches asked for per stack key: feed pages 1 to n of `STACK_BATCH_SIZE` jobs with `stackKey`. */
  pages: ReadonlyMap<string, number>;
  /** The stacks kept in their place, per stack key. */
  pins: ReadonlyMap<string, StackPin>;
}

interface StackEntry {
  view: FeedStackView;
  pages: number;
  /** The batch to ask again for (it failed). */
  failed: FeedQuery | null;
  /** More jobs can be asked for now: none on their way, none failed, and the server has more. */
  canAsk: boolean;
  /** A pinned stack the page no longer holds: its jobs come from its batches. */
  offPage: boolean;
}

const NO_POSITIONS: ReadonlyMap<string, StackPosition> = new Map();
const NO_PAGES: ReadonlyMap<string, number> = new Map();
const NO_PINS: ReadonlyMap<string, StackPin> = new Map();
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
 *
 * The server puts a stack where its best job ranks, so once a job leaves a
 * stack from the list (`showInstead`: hidden, applied) a refetched page may
 * rank the stack further down, or on a later page. That stack is pinned: it
 * keeps its place on the page, right after the closest of the stacks shown
 * before it then that is still there (first when none is), showing the job
 * that took the left one's place, while the other stacks keep the server's
 * order around it. Off the page, its jobs come from its batches: the first
 * one is asked at once, and starts in the cache as the jobs the stack shows
 * until the server answers, so the patches and the revalidations reach them
 * from the start. A pinned stack with no job left goes, as any stack; one
 * whose job comes back (Undo) shows in its place. Pins end for good with
 * another `list` or another page (back on it, the server's order shows) and
 * on a reload; a page that is not current (`pageIsCurrent` false: the
 * previous list's or page's, kept on screen while the next one loads) pins
 * nothing.
 *
 * Accepted: a page can show more cards than its limit (one per pinned stack
 * the server moved off it) while its range still reads "Showing 1 to 20";
 * and while a scoring run goes on, an off-page pinned stack's jobs refresh
 * only when the run ends, as every batch (`revalidateFeeds` leaves the
 * batches out of the run's progress refreshes).
 */
export function useFeedStacks(feed: FeedPage | undefined, list: FeedQuery, pageIsCurrent = true) {
  const { mutate } = useSWRConfig();
  const listId = JSON.stringify(list);
  const pageShown = feed?.page;
  const [stored, setStored] = useState<StacksState>(() => ({
    list: listId,
    positions: NO_POSITIONS,
    pages: NO_PAGES,
    pins: NO_PINS,
  }));
  // Another filter or sort is another list: its stacks start at their first job.
  const positions = stored.list === listId ? stored.positions : NO_POSITIONS;
  const pages = stored.list === listId ? stored.pages : NO_PAGES;
  const pins = stored.list === listId ? stored.pins : NO_PINS;
  const [batches, setBatches] = useState<ReadonlyMap<string, StackBatchSnapshot>>(() => new Map());

  const update = useCallback(
    (change: (state: StacksState) => StacksState) =>
      setStored((current) =>
        change(
          current.list === listId
            ? current
            : { list: listId, positions: NO_POSITIONS, pages: NO_PAGES, pins: NO_PINS }
        )
      ),
    [listId]
  );

  // Another list or page ends the pins for good: back on it, the stacks come in the server's order.
  const pinsEnded =
    stored.pins.size > 0 &&
    (stored.list !== listId || Array.from(stored.pins.values()).some((pin) => pin.page !== pageShown));
  useEffect(() => {
    if (pinsEnded) setStored((current) => ({ ...current, pins: NO_PINS }));
  }, [pinsEnded]);

  /** The pins of the page shown, in their order on it when pinned. */
  const pinned = useMemo(
    () =>
      Array.from(pins)
        .filter(([, pin]) => pin.page === pageShown)
        .sort(([, a], [, b]) => a.after.length - b.after.length),
    [pins, pageShown]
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
    /** A stack's entry from its own jobs (the page's, or a pin's) and its loaded batches; null with no job. */
    const entryOf = (
      key: string,
      company: string,
      own: readonly (FeedItem | undefined)[],
      ownTotal: number,
      offPage: boolean
    ): StackEntry | null => {
      const items: FeedItem[] = [];
      const listed = new Set<string>();
      const add = (item: FeedItem | undefined) => {
        if (!item || listed.has(item.postingId)) return;
        listed.add(item.postingId);
        items.push(item);
      };
      own.forEach(add);
      const asked = pages.get(key) ?? 0;
      let total = ownTotal;
      let hasMore = true;
      let pending = false;
      let failed: FeedQuery | null = null;
      for (let page = 1; page <= asked; page += 1) {
        const query = stackBatchQuery(list, key, page);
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
      if (items.length === 0) return null;
      // The last batch said there is no more: every job of the stack is loaded.
      total = hasMore ? Math.max(total, items.length) : items.length;
      const position = positions.get(key);
      let index = 0;
      if (position) {
        const at = items.findIndex((item) => item.postingId === position.postingId);
        index = at >= 0 ? at : Math.min(position.index, items.length - 1);
      }
      return {
        view: {
          key,
          company,
          total,
          items,
          index,
          loadingMore: pending,
          loadMoreFailed: failed !== null && !pending,
        },
        pages: asked,
        failed,
        canAsk: !pending && failed === null && hasMore && items.length < total && asked < MAX_FEED_PAGE,
        offPage,
      };
    };
    const pinnedKeys = new Set(pinned.map(([key]) => key));
    const result: StackEntry[] = [];
    /** The pinned stacks the page holds, built from it. */
    const pinnedOnPage = new Map<string, StackEntry | null>();
    for (const stack of feed.stacks) {
      const own = stack.postingIds.map((postingId) => held.get(postingId));
      const entry = entryOf(stack.key, stack.company, own, stack.total, false);
      if (pinnedKeys.has(stack.key)) pinnedOnPage.set(stack.key, entry);
      else if (entry) result.push(entry);
    }
    for (const [key, pin] of pinned) {
      // Off the page: its batches; its jobs as pinned only for the moment before its first batch (seeded with
      // them below) is reported, so it never drops out.
      const first = batches.get(feedKey(stackBatchQuery(list, key, 1))[1])?.data;
      const entry = pinnedOnPage.has(key)
        ? pinnedOnPage.get(key)
        : entryOf(key, pin.company, first ? NO_ITEMS : pin.items, first?.total ?? pin.total, true);
      if (!entry) continue;
      let at = 0;
      for (let before = pin.after.length - 1; before >= 0; before -= 1) {
        const cell = result.findIndex((candidate) => candidate.view.key === pin.after[before]);
        if (cell !== -1) {
          at = cell + 1;
          break;
        }
      }
      result.splice(at, 0, entry);
    }
    return result;
  }, [feed, list, positions, pages, batches, pinned]);

  // A pinned stack off the page has its first batch start in the cache as the jobs it shows (a batch already
  // cached is kept), so the patches reach them before the server answers; its loader, mounted next, asks.
  useEffect(() => {
    for (const entry of entries ?? []) {
      if (!entry.offPage || entry.pages > 0) continue;
      const { key, items, total } = entry.view;
      const seed: FeedPage = { items, total, page: 1, limit: STACK_BATCH_SIZE, hasMore: items.length < total };
      void mutate<FeedPage>(feedKey(stackBatchQuery(list, key, 1)), (cached) => cached ?? seed, {
        revalidate: false,
      });
    }
  }, [entries, list, mutate]);

  // A stack showing the second-to-last of its loaded jobs asks for the next batch (once per batch), and a
  // pinned stack off the page for its first one at once.
  const wanted = JSON.stringify(
    (entries ?? [])
      .filter(
        (entry) =>
          (entry.offPage && entry.pages === 0) ||
          (entry.canAsk && entry.view.index >= entry.view.items.length - 2)
      )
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
   * the job comes back. On a current page it is pinned to its place there
   * (see above). Returns that stack's key and its place on the page, and
   * whether it keeps a job; null when no stack shows the job.
   */
  const showInstead = useCallback(
    (postingId: string): { key: string; cell: number; keepsJobs: boolean } | null => {
      const cell = entries?.findIndex((entry) => entry.view.items[entry.view.index]?.postingId === postingId) ?? -1;
      if (!feed || !entries || cell === -1) return null;
      const { key, company, total, items, index } = entries[cell].view;
      const nextIndex = index + 1 < items.length ? index : index - 1;
      const other = items[index + 1] ?? items[index - 1];
      const pin: StackPin = {
        page: feed.page,
        after: entries.slice(0, cell).map((entry) => entry.view.key),
        company,
        items: items.filter((item) => item.postingId !== postingId),
        total: total - 1,
      };
      update((state) => ({
        ...state,
        positions: other
          ? new Map(state.positions).set(key, { postingId: other.postingId, index: nextIndex })
          : state.positions,
        pins: pageIsCurrent ? new Map(state.pins).set(key, pin) : state.pins,
      }));
      return { key, cell, keepsJobs: Boolean(other) };
    },
    [feed, pageIsCurrent, entries, update]
  );

  const stacks = useMemo(() => entries?.map((entry) => entry.view) ?? null, [entries]);
  /** Every job loaded: the page's, then the batches'. */
  const items = useMemo(
    () => (stacks ? stacks.flatMap((stack) => stack.items) : (feed?.items ?? NO_ITEMS)),
    [stacks, feed]
  );
  const batchQueries = useMemo(() => {
    if (!entries) return [];
    // A pinned stack keeps its batches loaded while it has no job too: without them it would show its jobs as
    // pinned again, and a job that comes back (Undo) shows in its place.
    const keys = new Set([...entries.map((entry) => entry.view.key), ...pinned.map(([key]) => key)]);
    return Array.from(keys).flatMap((key) =>
      Array.from({ length: pages.get(key) ?? 0 }, (_, page) => stackBatchQuery(list, key, page + 1))
    );
  }, [entries, pinned, pages, list]);

  return { stacks, items, batches: batchQueries, onBatchChange, show, loadMore, showInstead };
}
