import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { getPathname, usePathname, useRouter } from "@/i18n/navigation";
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
export const JOBS_URL_KEYS = ["tab", "view", "sort", "page", ...FILTER_URL_KEYS, "job", "sources", "tier", "age"];

type NavigationMode = "push" | "replace";

export interface JobsUrlStateOptions {
  /**
   * Writes the URL with `window.history.pushState|replaceState` instead of
   * the router, so no write re-runs the server page (Next keeps
   * `useSearchParams` in step with them). A full page load still does.
   */
  shallow?: boolean;
  /**
   * More query keys this view owns (the public board's `q` and `where`): read
   * into `extra`, written by `setExtra`, and kept by every other write. Pass
   * a constant array.
   */
  extraKeys?: readonly string[];
  /**
   * Query keys every write drops, though the view does not read them (the
   * dashboard's `from`, `q` and `where` from the job board): Next discards
   * the carry-over's own replace when a write starts before it lands, and
   * the write would keep them. Pass a constant array.
   */
  dropKeys?: readonly string[];
}

/** Values of the extra keys: every value of each key, in URL order (empty when the URL has none). */
export type ExtraUrlValues = Readonly<Record<string, readonly string[]>>;

const NO_KEYS: readonly string[] = [];

/** The extra keys' pairs in `keys` order, encoded as `serializeFeedUrlState` does (commas stay readable). */
function serializeExtra(values: ExtraUrlValues, keys: readonly string[]): string {
  return keys
    .flatMap((key) =>
      (values[key] ?? []).filter(Boolean).map((value) => `${key}=${encodeURIComponent(value).replace(/%2C/g, ",")}`)
    )
    .join("&");
}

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
 * `isOwnFiltersChange` tells filters and sort these writes set from those a
 * navigation brought.
 *
 * Options (`JobsUrlStateOptions`): `shallow` writes through `window.history`;
 * `extraKeys` adds keys the view owns, which `setExtra` writes (a push, page
 * reset to 1, filters and sort kept); `dropKeys` names keys every write
 * leaves out. Call the hook once per view and pass its functions down:
 * `closeJob` and `replaceJobIfShowing` rely on this instance's own record
 * of what it wrote.
 */
export function useJobsUrlState({
  shallow = false,
  extraKeys = NO_KEYS,
  dropKeys = NO_KEYS,
}: JobsUrlStateOptions = {}) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();

  const search = searchParams.toString();
  const state = useMemo(() => parseFeedUrlState(new URLSearchParams(search)), [search]);
  const extra = useMemo((): ExtraUrlValues => {
    const params = new URLSearchParams(search);
    return Object.fromEntries(extraKeys.map((key) => [key, params.getAll(key)]));
  }, [search, extraKeys]);

  /** Last state written by this hook that the URL does not show yet. */
  const pendingRef = useRef<FeedUrlState | null>(null);
  /** The extra keys' values of that write. */
  const pendingExtraRef = useRef<ExtraUrlValues | null>(null);
  /** True while the open drawer was opened by `openJob` in this mount. */
  const openedHereRef = useRef(false);
  /**
   * Every state this hook wrote that the URL has not shown yet and still can,
   * oldest first (serialized): two quick writes may show one at a time.
   */
  const writtenRef = useRef<string[]>([]);
  /** The filters and sort the URL shows were set by one of those writes, not by a navigation. */
  const ownFiltersRef = useRef(false);
  /** The filters and sort the URL showed before its latest change (serialized). */
  const shownFiltersRef = useRef<string | null>(null);

  // `state` is memoized on the query string: this runs only when the URL changes.
  useEffect(() => {
    pendingRef.current = null;
    pendingExtraRef.current = null;
    const shown = writtenRef.current.lastIndexOf(serializeFeedUrlState(state));
    const filters = serializeFeedUrlState({ ...state, tab: "jobs", view: "all", page: 1, job: null });
    // Only a change of the filters or sort says who set them: a write or a
    // navigation (Back out of a job opened after a Clear all) that keeps them
    // keeps whoever set them.
    if (filters !== shownFiltersRef.current) ownFiltersRef.current = shown !== -1;
    shownFiltersRef.current = filters;
    // The URL shows none of them (a navigation from outside): Next discards a
    // pending navigation when another one starts, so no earlier write still
    // pending in its action queue can show any more.
    writtenRef.current = shown === -1 ? [] : writtenRef.current.slice(shown + 1);
  }, [state]);

  /**
   * Whether the filters and sort the URL shows were set by a write of this
   * hook, not by a navigation from outside (a link, Back or Forward, a
   * reload): true from the write that changed them until a navigation
   * changes them, through any write or navigation of the job, tab, page or
   * view alone (`closeJob`'s Back included). False on mount. Read it in an effect of
   * `state` in the calling component: this hook's own effect has run by then.
   */
  const isOwnFiltersChange = useCallback(() => ownFiltersRef.current, []);

  useEffect(() => {
    if (!state.job) openedHereRef.current = false;
  }, [state.job]);

  const navigate = useCallback(
    (next: FeedUrlState, mode: NavigationMode, nextExtra: ExtraUrlValues = pendingExtraRef.current ?? extra) => {
      pendingRef.current = next;
      pendingExtraRef.current = nextExtra;
      writtenRef.current.push(serializeFeedUrlState(next));
      const others = new URLSearchParams(search);
      for (const key of [...JOBS_URL_KEYS, ...extraKeys, ...dropKeys]) others.delete(key);
      const query = [serializeFeedUrlState(next), serializeExtra(nextExtra, extraKeys), others.toString()]
        .filter(Boolean)
        .join("&");
      const href = query ? `${pathname}?${query}` : pathname;
      if (shallow) {
        // The browser address keeps the locale prefix that `pathname` leaves out.
        const shown = getPathname({ href, locale });
        if (mode === "push") window.history.pushState(null, "", shown);
        else window.history.replaceState(null, "", shown);
      } else if (mode === "push") router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
    [pathname, router, locale, search, shallow, extra, extraKeys, dropKeys]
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

  /**
   * Sets the extra keys in `patch` (the others keep their values), back on
   * page 1 with an entry of its own; a no-op when the URL would not change.
   */
  const setExtra = useCallback(
    (patch: ExtraUrlValues) => {
      const base = pendingRef.current ?? state;
      const baseExtra = pendingExtraRef.current ?? extra;
      const next = { ...base, page: 1 };
      const nextExtra = { ...baseExtra, ...patch };
      const unchanged =
        serializeFeedUrlState(next) === serializeFeedUrlState(base) &&
        serializeExtra(nextExtra, extraKeys) === serializeExtra(baseExtra, extraKeys);
      if (unchanged) return;
      navigate(next, "push", nextExtra);
    },
    [state, extra, extraKeys, navigate]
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
      writtenRef.current.push(serializeFeedUrlState(next));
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
    extra,
    setExtra,
    setFilters,
    setSort,
    setView,
    setTab,
    setPage,
    openJob,
    closeJob,
    closeJobIfShowing,
    replaceJobIfShowing,
    isOwnFiltersChange,
  };
}
