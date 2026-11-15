import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { CARRY_OVER_FROM, parseBoardSearch } from "@/lib/jobs/boardUrlState";
import { parseFeedUrlState, serializeFeedUrlState } from "@/lib/jobs/feedUrlState";
import { filtersEqual, normalizeFilters } from "@/lib/jobs/jobFilters";
import { queryKey } from "@/lib/jobs/jobUtils";
import type { BoardImportRequest, FeedSort, JobSearchFilters, SearchDraft } from "@/types/jobs.types";
import { englishJobsT } from "../jobsT";
import { JOBS_URL_KEYS, type useJobsUrlState } from "./useJobsUrlState";
import type { useSearchDraft } from "./useSearchDraft";

export const BOARD_CARRY_OVER_MESSAGE = englishJobsT("boardCarryOver.message");

/** The keys the board's carry-over path adds to Jobs For You's own; the view's URL writes drop them too. */
export const CARRY_OVER_KEYS: readonly string[] = ["from", "q", "where"];

type CarryOverDraft = Pick<
  ReturnType<typeof useSearchDraft>,
  "draft" | "setQueries" | "setLocations" | "setFiltersAndSort" | "flush"
>;
type CarryOverUrl = Pick<ReturnType<typeof useJobsUrlState>, "setFilters" | "setSort">;

/** What the board sent, read at the first render. */
interface Carried {
  q: string[];
  where: string[];
  filters: JobSearchFilters;
  sort: FeedSort;
}

/** A draft's search: the board's that came in, or the one from before, which Undo puts back. */
interface DraftSearch {
  queries: string[];
  locations: string[];
  filters: JobSearchFilters;
  sort: FeedSort;
}

const sameWords = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((word, index) => queryKey(word) === queryKey(b[index]));

/**
 * Whether the carried search replaces something `previous` held: its words,
 * its Location, its filters or its sort, each only when it had one (an
 * empty draft, a new user's, loses nothing).
 */
function replacesSomething(previous: DraftSearch, next: DraftSearch): boolean {
  return (
    (previous.queries.length > 0 && !sameWords(previous.queries, next.queries)) ||
    (previous.locations.length > 0 && previous.locations.join(",") !== next.locations.join(",")) ||
    (Object.keys(previous.filters).length > 0 && !filtersEqual(previous.filters, next.filters)) ||
    (previous.sort !== "found" && previous.sort !== next.sort)
  );
}

/** Whether the draft holds `search`: the same words, Location, filters (normalized) and sort. */
function holds(draft: SearchDraft, search: DraftSearch): boolean {
  return (
    sameWords(draft.queries, search.queries) &&
    (draft.locations ?? []).join(",") === search.locations.join(",") &&
    filtersEqual(draft.filters, search.filters) &&
    draft.sort === search.sort
  );
}

/**
 * A visitor who signed up (or in) from the public job board lands here with
 * `from=board`, the board's words (`q`), Location (`where`), filters and
 * sort in the URL (`carryOverPath`). Once the draft has loaded, its words
 * become the board's (when it sent any) and its Location too (only when it
 * sent one: an empty Location would refuse the next search). Its filters
 * become the board's, but "Hide viewed" and the match score stay as they
 * were: the board can never carry them (`toBoardFeedState`).
 * The sort becomes the board's. One draft save sends it all, and the URL
 * shows the same filters and sort, without `from`, `q` and `where`. A toast
 * says the search is ready, with Undo when the search replaced anything the
 * draft held (words, Location, filters or sort): Undo puts back the draft as
 * the server had it before in one save. The toast with Undo stays until it
 * is closed or used, or until the draft no longer holds the board's search
 * (a word added, a chip removed): Undo would throw that edit away, so the
 * toast loses it and then closes by itself. Starting a search closes it
 * (`dismiss`). The old words' AI marks do not come back: the server keeps
 * them only for words still in the draft, and a save cannot add one.
 * No search is run: the board's jobs come over through `boardSearch`
 * (`useBoardImport`).
 *
 * `active`: the board sent something to fill in. The view then leaves its
 * first seeding of the filters and sort to this hook. A `from=board` with
 * nothing to fill in only leaves the URL. `applied`: the draft has the
 * board's search (or there was none to apply). `boardSearch`: the board's
 * search as the board import takes it (its words, Location and the filters
 * it carried), null without a carry-over.
 */
export function useBoardCarryOver(draft: CarryOverDraft, url: CarryOverUrl) {
  const t = useTranslations("jobsForYou");
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [carried] = useState((): Carried | "nothing" | null => {
    if (searchParams.get("from") !== CARRY_OVER_FROM) return null;
    const { q, where } = parseBoardSearch(searchParams);
    const { sort, filters } = parseFeedUrlState(searchParams);
    const any = q.length > 0 || where.length > 0 || sort !== "found" || Object.keys(filters).length > 0;
    return any ? { q, where, filters, sort } : "nothing";
  });
  /** The toast is up: the board's search the draft got, and the draft from before, which Undo puts back. */
  const [notice, setNotice] = useState<{ next: DraftSearch; previous: DraftSearch | null } | null>(null);
  /** The draft has shown the board's search: its edits land a render after they are made. */
  const caughtUpRef = useRef(false);
  const doneRef = useRef(false);
  /** The carry-over has run (the draft got the board's search), or there is none. */
  const [applied, setApplied] = useState(carried === null);
  /** The board's search for the board import: read once, like `carried`. */
  const [boardSearch] = useState((): BoardImportRequest | null => {
    if (!carried || carried === "nothing") return null;
    // The filters only the inbox has never came from the board.
    const { hideViewed: _hideViewed, matchTiers: _matchTiers, sources: _sources, ...filters } = carried.filters;
    return {
      ...filters,
      ...(carried.q.length > 0 ? { q: carried.q } : {}),
      ...(carried.where.length > 0 ? { where: carried.where } : {}),
    };
  });
  const { draft: current, setQueries, setLocations, setFiltersAndSort, flush } = draft;
  const { setFilters, setSort } = url;
  const loaded = current !== undefined;

  useEffect(() => {
    if (!carried || doneRef.current || (carried !== "nothing" && !loaded)) return;
    doneRef.current = true;
    const feed = parseFeedUrlState(searchParams);
    let { filters } = feed;
    if (carried !== "nothing" && current) {
      // The server's draft, before any edit of this hook.
      const previous: DraftSearch = {
        queries: current.queries,
        locations: current.locations ?? [],
        filters: normalizeFilters(current.filters),
        sort: current.sort,
      };
      const { hideViewed, matchTiers } = previous.filters;
      filters = normalizeFilters({ hideViewed, matchTiers, ...carried.filters });
      if (carried.q.length > 0) setQueries(carried.q);
      if (carried.where.length > 0) setLocations(carried.where);
      setFiltersAndSort(filters, carried.sort);
      flush().catch(() => undefined);
      const next: DraftSearch = {
        queries: carried.q.length > 0 ? carried.q : previous.queries,
        locations: carried.where.length > 0 ? carried.where : previous.locations,
        filters,
        sort: carried.sort,
      };
      setNotice({ next, previous: replacesSomething(previous, next) ? previous : null });
    }
    // The feed keys written again, with the filters the draft now has; any other key stays (commas readable).
    const others = new URLSearchParams(searchParams.toString());
    for (const key of [...CARRY_OVER_KEYS, ...JOBS_URL_KEYS]) others.delete(key);
    const query = [serializeFeedUrlState({ ...feed, filters }), others.toString().replace(/%2C/g, ",")]
      .filter(Boolean)
      .join("&");
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    setApplied(true);
  }, [carried, loaded, current, setQueries, setLocations, setFiltersAndSort, flush, searchParams, pathname, router]);

  // Undo puts back every part of the old draft: once the draft has caught up
  // with the board's search and then changed, Undo would throw the change away.
  useEffect(() => {
    if (!notice?.previous || !current) return;
    const same = holds(current, notice.next);
    if (!caughtUpRef.current) {
      caughtUpRef.current = same;
      return;
    }
    if (!same) setNotice({ next: notice.next, previous: null });
  }, [notice, current]);

  const undo = useCallback(() => {
    const previous = notice?.previous;
    if (previous) {
      setQueries(previous.queries);
      setLocations(previous.locations);
      setFiltersAndSort(previous.filters, previous.sort);
      flush().catch(() => undefined);
      // The URL follows; the view's mirror then finds the draft already the same.
      setFilters(previous.filters);
      setSort(previous.sort);
    }
    setNotice(null);
  }, [notice, setQueries, setLocations, setFiltersAndSort, flush, setFilters, setSort]);
  const dismiss = useCallback(() => setNotice(null), []);

  return {
    active: carried !== null && carried !== "nothing",
    applied,
    boardSearch,
    /**
     * The toast: shown once the draft has the board's search; `undo` when
     * there is a draft to put back, until the draft changes.
     */
    notice: notice && { message: t("boardCarryOver.message"), undo: notice.previous ? undo : null },
    /** Closes the toast: its close button, and a search the view starts. */
    dismiss,
  };
}
