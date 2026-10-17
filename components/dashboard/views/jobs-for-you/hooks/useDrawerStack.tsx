import React, { useEffect, useMemo, useState } from "react";
import { JobStackBar } from "@/components/jobs";
import type { FeedItem } from "@/types/jobs.types";
import type { FeedStackView, useFeedStacks } from "./useFeedStacks";

/**
 * Moves made in the drawer's stack bar that the URL may not show yet (the
 * router commits a navigation later): the jobs asked for, in order, and how
 * many of them the URL has shown since.
 */
interface DrawerMoves {
  asked: string[];
  shown: number;
}

/** The stack the drawer's bar shows, kept while the drawer is open (see `drawerStack`). */
interface DrawerStack {
  key: string;
  company: string;
  items: FeedItem[];
}

/** Adds to or removes from a set held in state; the same set when nothing changes. */
export const toggled = (current: ReadonlySet<string>, id: string, on: boolean): ReadonlySet<string> => {
  if (current.has(id) === on) return current;
  const next = new Set(current);
  if (on) next.add(id);
  else next.delete(id);
  return next;
};

/**
 * The jobs of `kept` in their order (each as `live` has it now, or as kept
 * when it left `live` and `stays`), then the jobs of `live` it did not have.
 */
function withKeptJobs(kept: readonly FeedItem[], live: readonly FeedItem[], stays: (postingId: string) => boolean) {
  const liveById = new Map(live.map((item) => [item.postingId, item]));
  const placed = new Set<string>();
  const items: FeedItem[] = [];
  for (const item of kept) {
    const now = liveById.get(item.postingId);
    if (!now && !stays(item.postingId)) continue;
    items.push(now ?? item);
    placed.add(item.postingId);
  }
  for (const item of live) if (!placed.has(item.postingId)) items.push(item);
  return items;
}

/**
 * What keeps a job in the drawer's stack after it left the list (the
 * signed-in inbox only): "Hide viewed" and "Hide applied" as the list
 * applies them, and the jobs seen in the drawer, hidden and marked applied
 * in this visit.
 */
export interface DrawerKeep {
  hideViewed: boolean;
  hideApplied: boolean;
  seen: ReadonlySet<string>;
  hidden: ReadonlySet<string>;
  applied: ReadonlySet<string>;
}

/** The list's parts the drawer's stack reads (`useJobsResults`). */
export interface DrawerStackResults {
  stacks: FeedStackView[] | null;
  items: FeedItem[];
  feedStacks: Pick<ReturnType<typeof useFeedStacks>, "show" | "loadMore">;
  stackListId: string;
}

export interface DrawerStackInput {
  /** The URL's open job (`useJobsUrlState().state.job`). */
  job: string | null;
  /** `useJobsUrlState().replaceJobIfShowing`, of the view's one instance. */
  replaceJobIfShowing: (from: string, to: string) => boolean;
  results: DrawerStackResults;
  /** Without it the bar shows the list's stack as it is (a guest has no seen state). */
  keep?: DrawerKeep;
}

const NO_IDS: ReadonlySet<string> = new Set();

/**
 * The drawer's job and its stack bar: the job shown, the item that stands in
 * until its detail loads, and the bar of the stack it is in.
 */
export function useDrawerStack({ job, replaceJobIfShowing, results, keep }: DrawerStackInput) {
  const { stacks, items, feedStacks, stackListId } = results;
  const [drawerMoves, setDrawerMoves] = useState<DrawerMoves | null>(null);
  /**
   * The job the drawer shows: the last one its stack bar asked for until the
   * URL has shown every move (so a quick second press builds on the first,
   * and nothing opened meanwhile closes when the URL catches up), else the
   * URL's.
   */
  const drawerJob = drawerMoves && job !== null ? drawerMoves.asked[drawerMoves.asked.length - 1] : job;
  useEffect(() => {
    setDrawerMoves((moves) => {
      if (!moves) return moves;
      // The URL shows one of the moves still on their way: those up to it are done.
      const at = job === null ? -1 : moves.asked.indexOf(job, moves.shown);
      if (at === -1) return null; // Closed, or another job opened some other way.
      return at + 1 === moves.asked.length ? null : { ...moves, shown: at + 1 };
    });
  }, [job]);

  /** With "Hide viewed" a job shown in the drawer, so seen, leaves the list with the next read. */
  const hideViewed = keep?.hideViewed ?? false;
  const hideApplied = keep?.hideApplied ?? false;
  const seenInDrawer = keep?.seen ?? NO_IDS;
  const hiddenHere = keep?.hidden ?? NO_IDS;
  const appliedHere = keep?.applied ?? NO_IDS;
  /** The drawer's stack as it was, while the drawer is open. */
  const [keptDrawerStack, setKeptDrawerStack] = useState<DrawerStack | null>(null);

  /**
   * The stack of 2 or more jobs the drawer's job is loaded in, and its place
   * there: the drawer shows its bar. With "Hide viewed" the stack is kept as
   * it was while the drawer is open: a job that left the list only because
   * the drawer showed it (seen) stays in it, at its place, so the bar does
   * not go away and the jobs seen meanwhile stay reachable; when the whole
   * stack left the page (its best job seen, it now sorts on a later page),
   * all its jobs stay. A job hidden, or applied to with "Hide applied", leaves
   * it all the same. `live` is the list's stack, when it is on the page.
   */
  const drawerStack = useMemo(() => {
    if (!stacks || !drawerJob) return null;
    const kept = hideViewed ? keptDrawerStack : null;
    const live =
      stacks.find((stack) => stack.items.some((item) => item.postingId === drawerJob)) ??
      (kept ? stacks.find((stack) => stack.key === kept.key) : undefined);
    if (!live && !kept) return null;
    let stackItems = live?.items ?? [];
    let total = live?.total ?? 0;
    if (kept && (!live || live.key === kept.key)) {
      const stays = (item: FeedItem) =>
        !hiddenHere.has(item.postingId) &&
        !(hideApplied && (item.state.appliedAt !== null || appliedHere.has(item.postingId))) &&
        // Off the page, the stack's jobs are still in the list; on it, only a job seen here left for that.
        (!live || seenInDrawer.has(item.postingId));
      const withKept = withKeptJobs(kept.items, stackItems, (postingId) => {
        const item = kept.items.find((candidate) => candidate.postingId === postingId);
        return item !== undefined && stays(item);
      });
      // The list no longer counts the jobs that stay only here; off the page it counts none, and loads none.
      total += withKept.length - stackItems.length;
      stackItems = withKept;
    }
    const index = stackItems.findIndex((item) => item.postingId === drawerJob);
    total = Math.max(total, stackItems.length);
    if (index === -1 || total < 2) return null;
    return {
      key: live?.key ?? (kept as DrawerStack).key,
      company: live?.company ?? (kept as DrawerStack).company,
      total,
      items: stackItems,
      index,
      live,
    };
  }, [stacks, drawerJob, hideViewed, keptDrawerStack, seenInDrawer, hiddenHere, appliedHere, hideApplied]);

  useEffect(() => {
    if (!drawerJob) {
      setKeptDrawerStack(null);
      return;
    }
    if (!drawerStack) return;
    const { key, company, items: stackItems } = drawerStack;
    setKeptDrawerStack((kept) =>
      kept &&
      kept.key === key &&
      kept.items.length === stackItems.length &&
      kept.items.every((item, at) => item === stackItems[at])
        ? kept
        : { key, company, items: stackItems }
    );
  }, [drawerJob, drawerStack]);

  const drawerFallback =
    items.find((item) => item.postingId === drawerJob) ??
    drawerStack?.items.find((item) => item.postingId === drawerJob);

  /**
   * The drawer's stack bar: a move opens the neighbour in the drawer (the
   * history entry is replaced, so Back still closes it; never once the
   * drawer closed) and makes it the job the card shows, so the card shows
   * the last one when the drawer closes. Keyed by the stack, so it stays
   * mounted from job to job. `lockedReason`: the arrows wait (see
   * `JobStackBar`).
   */
  const renderStackBar = (lockedReason?: string) => {
    if (!drawerStack || !drawerJob) return null;
    const { key, company, total, items: stackItems, index, live } = drawerStack;
    return (
      <JobStackBar
        key={key}
        total={total}
        index={index}
        loaded={stackItems.length}
        company={company}
        title={stackItems[index].job.title}
        shownKey={`${stackListId}|${drawerJob}`}
        onIndexChange={(next) => {
          const target = stackItems[next];
          if (!target || !replaceJobIfShowing(drawerJob, target.postingId)) return;
          setDrawerMoves((moves) => ({
            asked: [...(moves?.asked ?? []), target.postingId],
            shown: moves?.shown ?? 0,
          }));
          // The card shows it too, when the list still has it.
          const shownOnCard = live?.items.findIndex((item) => item.postingId === target.postingId) ?? -1;
          if (live && shownOnCard !== -1) feedStacks.show(live.key, shownOnCard);
        }}
        onLoadMore={() => feedStacks.loadMore(key)}
        loadingMore={live?.loadingMore ?? false}
        loadMoreFailed={live?.loadMoreFailed ?? false}
        lockedReason={lockedReason}
      />
    );
  };

  return { drawerJob, drawerFallback, renderStackBar };
}
