import { useCallback, useEffect, useMemo, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  MAX_FEED_PAGE,
  defaultFeedAge,
  parseFeedUrlState,
  serializeFeedUrlState,
  type FeedUrlState,
  type JobsTab,
} from "@/lib/jobs/feedUrlState";
import type { FeedAge, FeedSort, FeedView, JobSearchFilters } from "@/types/jobs.types";

/** Query keys owned by the jobs view; any other key in the URL is kept as it is. */
const JOBS_URL_KEYS = [
  "tab",
  "view",
  "sort",
  "page",
  "remote",
  "salaryMin",
  "sources",
  "tier",
  "age",
  "job",
] as const;

type NavigationMode = "push" | "replace";

/**
 * Jobs For You view state in the query string of the current dashboard route
 * (D14), so F5, back/forward and shared links keep the view.
 *
 * - Filter, sort and age changes `replace` the entry and go back to page 1.
 * - View, tab, page and the job drawer `push` an entry. A view change also
 *   resets the age to that view's default and the page to 1.
 * - `closeJob` goes back when `openJob` opened the drawer in this mount,
 *   otherwise it replaces the entry without `job`.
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

  const setFilters = useCallback(
    (filters: JobSearchFilters) => update({ filters }, "replace", true),
    [update]
  );
  const setSort = useCallback((sort: FeedSort) => update({ sort }, "replace", true), [update]);
  const setAge = useCallback((age: FeedAge) => update({ age }, "replace", true), [update]);

  const setView = useCallback(
    (view: FeedView) => {
      const base = pendingRef.current ?? state;
      if (view === base.view) return;
      update({ view, age: defaultFeedAge(view) }, "push", true);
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

  return { state, setFilters, setSort, setAge, setView, setTab, setPage, openJob, closeJob };
}
