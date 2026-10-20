import { useCallback, useRef } from "react";
import { useSWRConfig } from "swr";
import {
  hidePosting,
  markApplied as markAppliedRequest,
  markSeen as markSeenRequest,
  savePosting,
  unhidePosting,
  unmarkApplied as unmarkAppliedRequest,
  unsavePosting,
} from "@/lib/api/jobs";
import type {
  FeedItem,
  FeedResponse,
  FeedView,
  JobState,
  JobStateResponse,
} from "@/types/jobs.types";
import { SAVED_JOBS_KEY } from "@/hooks/useSavedJobs";
import { feedKeyView, isFeedKey, revalidateFeeds } from "./useJobsFeed";
import { isPostingKey } from "./usePostingDetail";

type StateField = "seenAt" | "savedAt" | "hiddenAt" | "appliedAt";

const VIEWS: readonly FeedView[] = ["all", "saved", "applied", "hidden"];

/** Whether an item with this state is listed in a status view (contract 3.4 feed rules). */
function isInView(view: FeedView, state: JobState): boolean {
  switch (view) {
    case "saved":
      return state.savedAt !== null;
    case "applied":
      return state.appliedAt !== null;
    case "hidden":
      return state.hiddenAt !== null;
    default:
      // All: the jobs not acted on yet; hidden and applied ones have their own views.
      return state.hiddenAt === null && state.appliedAt === null;
  }
}

/** Sets a timestamp (keeping the first time, as the backend does) or clears it. */
function patchItem(item: FeedItem, field: StateField, set: boolean, now: string): FeedItem {
  const state: JobState = { ...item.state, [field]: set ? (item.state[field] ?? now) : null };
  // "New" ends once the posting is opened, hidden or applied to.
  const isNew = item.isNew && state.seenAt === null && state.hiddenAt === null && state.appliedAt === null;
  return { ...item, state, isNew };
}

/**
 * The page with the item patched, or without it (`total` - 1) once it leaves
 * the view. On a stacked page it also leaves its stack (the stack's `total`
 * - 1), and a stack left with no job at all goes (`stackTotal` - 1). A stack
 * whose held jobs are all gone stays while it has others (loaded in batches
 * as the user flips, or still on the server).
 */
function patchFeed(
  feed: FeedResponse,
  view: FeedView,
  postingId: string,
  patch: (item: FeedItem) => FeedItem
): FeedResponse {
  const index = feed.items.findIndex((item) => item.postingId === postingId);
  if (index === -1) return feed;
  const item = patch(feed.items[index]);
  if (!isInView(view, item.state)) {
    const left: FeedResponse = {
      ...feed,
      items: feed.items.filter((_, position) => position !== index),
      total: Math.max(0, feed.total - 1),
    };
    if (!feed.stacks) return left;
    const stacks = feed.stacks
      .map((stack) =>
        stack.postingIds.includes(postingId)
          ? {
              ...stack,
              postingIds: stack.postingIds.filter((id) => id !== postingId),
              total: Math.max(0, stack.total - 1),
            }
          : stack
      )
      .filter((stack) => stack.postingIds.length > 0 || stack.total > 0);
    const gone = feed.stacks.length - stacks.length;
    return { ...left, stacks, stackTotal: Math.max(0, (feed.stackTotal ?? feed.stacks.length) - gone) };
  }
  const items = [...feed.items];
  items[index] = item;
  return { ...feed, items };
}

type StateRequest = (postingId: string) => Promise<JobStateResponse>;

/**
 * Seen, save, hide and applied for feed postings. Each action patches the
 * item in every cached feed page and the cached detail at once (an item that
 * leaves a status view is removed from that view's pages, e.g. a hidden or
 * applied item leaves `all`), rolls the patch back and rejects when the
 * request fails, then revalidates the feeds so `counts` and the server
 * timestamps catch up (and, but for seen, the saved jobs of the
 * Applications board). An item that comes back to a view (unhidden, marked
 * not applied) shows there once the feeds have refetched.
 */
export function useJobStateActions() {
  const { mutate } = useSWRConfig();
  const seenRef = useRef(new Set<string>());

  const run = useCallback(
    async (
      postingId: string,
      field: StateField,
      set: boolean,
      request: StateRequest
    ): Promise<void> => {
      const now = new Date().toISOString();
      const patch = (item: FeedItem) => patchItem(item, field, set, now);
      // Optimistic value -> the value it replaced, for the rollback.
      const replaced = new Map<unknown, unknown>();
      const remember = <T>(current: T | undefined, next: T | undefined) => {
        if (current !== undefined && next !== current) replaced.set(next, current);
        return next;
      };

      await Promise.all([
        ...VIEWS.map((view) =>
          mutate<FeedResponse>(
            (key) => isFeedKey(key) && feedKeyView(key) === view,
            (current) => remember(current, current && patchFeed(current, view, postingId, patch)),
            { revalidate: false }
          )
        ),
        mutate<FeedItem>(
          (key) => isPostingKey(key, postingId),
          (current) => remember(current, current && patch(current)),
          { revalidate: false }
        ),
      ]);

      try {
        await request(postingId);
      } catch (err) {
        // Only values still showing this patch go back; newer writes are kept.
        await mutate<unknown>(
          (key) => isFeedKey(key) || isPostingKey(key, postingId),
          (current?: unknown) => (replaced.has(current) ? replaced.get(current) : current),
          { revalidate: false }
        );
        throw err;
      } finally {
        void revalidateFeeds(mutate);
        if (field !== "seenAt") void mutate(SAVED_JOBS_KEY);
      }
    },
    [mutate]
  );

  /** Fire-and-forget; one request per posting per mount. Failures only undo the patch. */
  const markSeen = useCallback(
    (postingId: string): void => {
      if (seenRef.current.has(postingId)) return;
      seenRef.current.add(postingId);
      run(postingId, "seenAt", true, markSeenRequest).catch(() => undefined);
    },
    [run]
  );

  const save = useCallback(
    (postingId: string) => run(postingId, "savedAt", true, savePosting),
    [run]
  );
  const unsave = useCallback(
    (postingId: string) => run(postingId, "savedAt", false, unsavePosting),
    [run]
  );
  const hide = useCallback(
    (postingId: string) => run(postingId, "hiddenAt", true, hidePosting),
    [run]
  );
  const unhide = useCallback(
    (postingId: string) => run(postingId, "hiddenAt", false, unhidePosting),
    [run]
  );
  const markApplied = useCallback(
    (postingId: string) => run(postingId, "appliedAt", true, markAppliedRequest),
    [run]
  );
  const unmarkApplied = useCallback(
    (postingId: string) => run(postingId, "appliedAt", false, unmarkAppliedRequest),
    [run]
  );

  /**
   * Writes the `appliedAt` the server already returned (from the "Did you
   * apply?" panel) into every cached feed page and the detail at once, then
   * revalidates the feeds and the saved jobs. Only `appliedAt` is taken from the answer, so a
   * save or hide made meanwhile is kept.
   */
  const applyState = useCallback(
    async (postingId: string, state: JobState): Promise<void> => {
      const patch = (item: FeedItem): FeedItem => ({
        ...item,
        state: { ...item.state, appliedAt: state.appliedAt },
        isNew: item.isNew && state.appliedAt === null,
      });
      await Promise.all([
        ...VIEWS.map((view) =>
          mutate<FeedResponse>(
            (key) => isFeedKey(key) && feedKeyView(key) === view,
            (current) => current && patchFeed(current, view, postingId, patch),
            { revalidate: false }
          )
        ),
        mutate<FeedItem>((key) => isPostingKey(key, postingId), (current) => current && patch(current), {
          revalidate: false,
        }),
      ]);
      void revalidateFeeds(mutate);
      void mutate(SAVED_JOBS_KEY);
    },
    [mutate]
  );

  /** Signature of `JobCardActions`' `onToggleSave(item, next)`. */
  const toggleSave = useCallback(
    (item: Pick<FeedItem, "postingId">, next: boolean): Promise<void> =>
      next ? save(item.postingId) : unsave(item.postingId),
    [save, unsave]
  );

  return { markSeen, save, unsave, hide, unhide, markApplied, unmarkApplied, applyState, toggleSave };
}
