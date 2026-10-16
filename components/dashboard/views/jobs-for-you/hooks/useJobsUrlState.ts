import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  FILTER_URL_KEYS,
  MAX_FEED_PAGE,
  parseFeedUrlState,
  serializeFeedUrlState,
  type FeedUrlState,
  type JobsTab,
} from "@/lib/jobs/feedUrlState";
import type { FeedSort, FeedView, JobSearchFilters } from "@/types/jobs.types";

/**
 * Query keys owned by the jobs view; any other key in the URL is kept as it
 * is. `sources`, `tier` and `age` are v2 keys that no longer mean anything:
 * owning them drops them from old links on the next write.
 */
const JOBS_URL_KEYS = ["tab", "view", "sort", "page", ...FILTER_URL_KEYS, "job", "sources", "tier", "age"];

type NavigationMode = "push" | "replace";

/**
 * Jobs For You view state in the query string of the current dashboard route
 * (D14), so F5, back/forward and shared links keep the view.
 *
 * - Filter and sort changes `replace` the entry and go back to page 1.
 * - View, tab, page and the job drawer `push` an entry. A view change also
 *   resets the page to 1 (filters are kept).
 * - `closeJob` goes back when `openJob` opened the drawer in this mount,
 *   otherwise it replaces the entry without `job`. `closeJobIfShowing`
 *   does that only while the drawer shows the given job, from the URL as
 *   it is when called: safe for a callback that runs late (after a request).
 *   `replaceJobIfShowing` likewise shows another job in its place (a
 *   replace), and never opens a drawer that was closed meanwhile.
 *
 * Every write keeps the current pathname and any query key the view does not
 * own, and passes `{ scroll: false }`. Calls made before the URL updates
 * build on each other (e.g. `setFilters` then `setSort` in one handler).
 */
export function useJobsUrlState() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const search = searchParams.toString();
  const state = useMemo(() => parseFeedUrlState(new URLSearchParams(search)), [search]);

  /** Last state written by this hook that the URL does not show yet. */
  const pendingRef = useRef<FeedUrlState | null>(null);
  /** True while the open drawer was opened by `openJob` in this mount. */
  const openedHereRef = useRef(false);

  useEffect(() => {
    pendingRef.current = null;
  }, [state]);

  useEffect(() => {
    if (!state.job) openedHereRef.current = false;
  }, [state.job]);

  const navigate = useCallback(
    (next: FeedUrlState, mode: NavigationMode) => {
      pendingRef.current = next;
      const others = new URLSearchParams(search);
      for (const key of JOBS_URL_KEYS) others.delete(key);
      const query = [serializeFeedUrlState(next), others.toString()].filter(Boolean).join("&");
      const href = query ? `${pathname}?${query}` : pathname;
      if (mode === "push") router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
    [pathname, router, search]
  );

  /** Writes `patch` over the current state; a no-op when the URL would not change. */
  const update = useCallback(
    (patch: Partial<FeedUrlState>, mode: NavigationMode, resetPage: boolean) => {
      const base = pendingRef.current ?? state;
      const next: FeedUrlState = { ...base, ...patch };
      if (serializeFeedUrlState(next) === serializeFeedUrlState(base)) return;
      navigate(resetPage ? { ...next, page: 1 } : next, mode);
    },
    [state, navigate]
  );

  /**
   * Sets the filters, or derives them from the latest ones with an updater, so
   * removals made before the URL updates (two quick clicks) build on each other.
   */
  const setFilters = useCallback(
    (filters: JobSearchFilters | ((current: JobSearchFilters) => JobSearchFilters)) => {
      const current = (pendingRef.current ?? state).filters;
      update({ filters: typeof filters === "function" ? filters(current) : filters }, "replace", true);
    },
    [state, update]
  );
  const setSort = useCallback((sort: FeedSort) => update({ sort }, "replace", true), [update]);

  const setView = useCallback(
    (view: FeedView) => {
      const base = pendingRef.current ?? state;
      if (view === base.view) return;
      update({ view }, "push", true);
    },
    [state, update]
  );

  const setTab = useCallback((tab: JobsTab) => update({ tab }, "push", false), [update]);

  const setPage = useCallback(
    (page: number) => {
      const clamped = Math.min(MAX_FEED_PAGE, Math.max(1, Math.floor(page) || 1));
      update({ page: clamped }, "push", false);
    },
    [update]
  );

  /** Opens the detail drawer; switching from another open job replaces the entry. */
  const openJob = useCallback(
    (postingId: string) => {
      const base = pendingRef.current ?? state;
      if (base.job === postingId) return;
      if (!base.job) openedHereRef.current = true;
      navigate({ ...base, job: postingId }, base.job ? "replace" : "push");
    },
    [state, navigate]
  );

  const closeJob = useCallback(() => {
    const base = pendingRef.current ?? state;
    if (!base.job) return;
    const next = { ...base, job: null };
    if (openedHereRef.current) {
      openedHereRef.current = false;
      pendingRef.current = next;
      router.back();
      return;
    }
    navigate(next, "replace");
  }, [state, navigate, router]);

  /**
   * The latest state and `closeJob`, for `closeJobIfShowing`. Updated in a
   * layout effect: a request that settles between a commit that is not
   * synchronous (a router transition, browser Back) and its passive effects
   * would otherwise see the old `job` and call the old `closeJob` (a second
   * `router.back()`, or a replace with stale state).
   */
  const latestRef = useRef({ state, closeJob });
  useLayoutEffect(() => {
    latestRef.current = { state, closeJob };
  }, [state, closeJob]);

  const closeJobIfShowing = useCallback((postingId: string) => {
    const latest = latestRef.current;
    if ((pendingRef.current ?? latest.state).job !== postingId) return;
    latest.closeJob();
  }, []);

  /**
   * Shows `to` in the drawer in place of `from` (the entry is replaced, so
   * Back still closes the drawer), only while the drawer shows `from`, from
   * the URL as it is or a write still on its way. True when it moved.
   */
  const replaceJobIfShowing = useCallback(
    (from: string, to: string): boolean => {
      const base = pendingRef.current ?? latestRef.current.state;
      if (base.job !== from || from === to) return false;
      navigate({ ...base, job: to }, "replace");
      return true;
    },
    [navigate]
  );

  return {
    state,
    setFilters,
    setSort,
    setView,
    setTab,
    setPage,
    openJob,
    closeJob,
    closeJobIfShowing,
    replaceJobIfShowing,
  };
}
