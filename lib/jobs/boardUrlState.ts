/**
 * The public job board's URL (`/jobs`): the dashboard's feed keys
 * (`feedUrlState`) plus the search words `q` (repeated) and the Location
 * `where` (comma-separated ISO country codes, at most 3).
 *
 * Pure (no React, no Next), so the server page and the client read the URL
 * the same way: both build the board's first feed page, and so its SWR key,
 * with `toBoardFeedQuery`. A visitor has only the All view, no "Best match"
 * sort and no filter that needs an account (`toBoardFeedState`). A locked
 * feature's sign-up carries the board's search into Jobs For You
 * (`carryOverPath`).
 */
import type { FeedQuery } from "@/types/jobs.types";
import { authUiLocalesQuery } from "@/lib/i18n/authLocale";
import { normalizeCountryCodes } from "./countries";
import {
  parseFeedUrlState,
  serializeFeedUrlState,
  toFeedQuery,
  type FeedSearchParams,
  type FeedUrlState,
} from "./feedUrlState";
import { TERM_LIST_KEYS } from "./jobFilters";
import { MAX_LOCATIONS, normalizeQueries } from "./jobUtils";

/** The board's page. */
export const BOARD_PATH = "/jobs";

/** Where a visitor's sign-up lands: the signed-in inbox. */
export const JOBS_FOR_YOU_PATH = "/dashboard/jobs-for-you";

/** The board's own query keys, written after the dashboard's (`useJobsUrlState`'s `extraKeys`). */
export const BOARD_SEARCH_KEYS = ["q", "where"] as const;

/** `from=board` on the carry-over path: Jobs For You fills its search from the rest of the URL. */
export const CARRY_OVER_FROM = "board";

/** Longest carry-over path: it rides in Auth0's transaction cookie, which must stay under 4 KB. */
export const MAX_CARRY_OVER_LENGTH = 1500;

/** The board's search: its words and its Location (ISO country codes), both possibly empty. */
export interface BoardSearch {
  q: string[];
  where: string[];
}

/** Everything `/jobs` holds: the feed state a visitor can have, and the search. */
export interface BoardUrlState extends BoardSearch {
  feed: FeedUrlState;
}

/**
 * What a visitor can have of a dashboard feed state: the All view, the Jobs
 * tab, no "Best match" sort (it falls back to "Recently found"), and no
 * "Hide viewed" or match score filter.
 */
export function toBoardFeedState(state: FeedUrlState): FeedUrlState {
  const { hideViewed: _hideViewed, matchTiers: _matchTiers, ...filters } = state.filters;
  return { ...state, tab: "jobs", view: "all", sort: state.sort === "match" ? "found" : state.sort, filters };
}

/** Reads `q` (repeated: the draft's word rules) and `where` (comma lists, valid codes, at most 3). */
export function parseBoardSearch(params: Pick<URLSearchParams, "getAll">): BoardSearch {
  return {
    q: normalizeQueries(params.getAll("q")),
    where: normalizeCountryCodes(params.getAll("where").join(",").split(","), MAX_LOCATIONS),
  };
}

export function parseBoardUrlState(params: FeedSearchParams): BoardUrlState {
  return { feed: toBoardFeedState(parseFeedUrlState(params)), ...parseBoardSearch(params) };
}

/** A value as `useJobsUrlState` writes it: encoded, commas readable. */
const encodeValue = (value: string) => encodeURIComponent(value).replace(/%2C/g, ",");

/** The `q` and `where` pairs, as `useJobsUrlState` writes its extra keys. */
function searchPairs({ q, where }: BoardSearch): string[] {
  const pairs = q.map((word) => `q=${encodeValue(word)}`);
  if (where.length > 0) pairs.push(`where=${encodeValue(where.join(","))}`);
  return pairs;
}

/** The `/jobs` URL of a state: the feed keys, then `q` and `where`, in the order the page writes them. */
export function boardHref(state: BoardUrlState): string {
  const query = [serializeFeedUrlState(state.feed), ...searchPairs(state)].filter(Boolean).join("&");
  return query ? `${BOARD_PATH}?${query}` : BOARD_PATH;
}

/**
 * Only the bare board is indexed: no words, Location, filter, sort, page,
 * view, tab or open job. Unknown or invalid values do not count.
 */
export function isBareBoard(params: FeedSearchParams): boolean {
  const { q, where } = parseBoardSearch(params);
  return serializeFeedUrlState(parseFeedUrlState(params)) === "" && q.length === 0 && where.length === 0;
}

/** The search as the jobs data context and the feed query carry it: absent parts left out. */
export function toJobsSearch({ q, where }: BoardSearch): { q?: string[]; where?: string } {
  return { ...(q.length > 0 ? { q } : {}), ...(where.length > 0 ? { where: where.join(",") } : {}) };
}

/** A feed query of the board: its scope (SWR keys) and its search added (the list's `toQuery`). */
export function withBoardSearch(query: FeedQuery, search: BoardSearch): FeedQuery {
  return { ...query, scope: "board", ...toJobsSearch(search) };
}

/**
 * The feed page `/jobs` shows: the All view stacked by company, as
 * `useJobsResults` asks for it with `withBoardSearch`. The server page
 * fetches it and seeds SWR with it under the same key.
 */
export function toBoardFeedQuery(state: BoardUrlState): FeedQuery {
  return { ...withBoardSearch(toFeedQuery(state.feed), state), stack: true };
}

/**
 * Keys `GET job-board/feed` takes: the dashboard feed's, less `view`,
 * `hideViewed`, `matchTiers` and `sources`, which it refuses
 * (400). `scope` is the client's own.
 */
const BOARD_FEED_KEYS = [
  "sort",
  "page",
  "limit",
  "remote",
  "employmentTypes",
  "seniorities",
  "maxYearsExperience",
  "salaryMin",
  "salaryCurrency",
  "salaryPeriod",
  "salaryRequired",
  "datePosted",
  "hideStale",
  "titleIncludes",
  "titleExcludes",
  "keywordIncludes",
  "keywordExcludes",
  "companies",
  "excludeCompanies",
  "locations",
  "eligibleCountries",
  "excludeWorldwide",
  "includeUnknownReach",
  "stack",
  "stackKey",
  "q",
  "where",
] as const satisfies ReadonlyArray<keyof FeedQuery>;

/**
 * Query string of a board feed request (browser and server alike): only the
 * keys the board takes, no undefined or empty values, lists as repeated keys
 * (`q=react&q=vue`), never comma-joined.
 */
export function boardFeedSearchParams(query: FeedQuery): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of BOARD_FEED_KEYS) {
    const value = query[key];
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else if (value !== undefined && value !== "") {
      params.append(key, String(value));
    }
  }
  return params;
}

/**
 * Jobs For You with the board's search filled in, not run:
 * `/dashboard/jobs-for-you?from=board&q=..&q=..&where=AR,BR&sort=..&<filters>`,
 * with the dashboard's own filter and sort keys. At most
 * `MAX_CARRY_OVER_LENGTH` characters: when longer, the free-text filter
 * terms go first, from the end, then the last words; never the Location.
 */
export function carryOverPath(state: BoardUrlState): string {
  let { q } = state;
  let { filters } = state.feed;
  const build = () => {
    const feed = serializeFeedUrlState({
      tab: "jobs",
      view: "all",
      sort: state.feed.sort,
      page: 1,
      filters,
      job: null,
    });
    const query = [`from=${CARRY_OVER_FROM}`, ...searchPairs({ q, where: state.where }), feed].filter(Boolean);
    return `${JOBS_FOR_YOU_PATH}?${query.join("&")}`;
  };
  let path = build();
  while (path.length > MAX_CARRY_OVER_LENGTH) {
    const termKey = [...TERM_LIST_KEYS].reverse().find((key) => (filters[key]?.length ?? 0) > 0);
    if (termKey) filters = { ...filters, [termKey]: filters[termKey]?.slice(0, -1) };
    else if (q.length > 0) q = q.slice(0, -1);
    else break;
    path = build();
  }
  return path;
}

/** Auth0's sign-up, coming back to `returnTo` (a same-origin path). */
export const signUpHref = (returnTo: string, locale = "en") =>
  `/auth/login?screen_hint=signup&returnTo=${encodeURIComponent(returnTo)}${authUiLocalesQuery(locale)}`;

/** Auth0's log-in, coming back to `returnTo`. */
export const logInHref = (returnTo: string, locale = "en") =>
  `/auth/login?returnTo=${encodeURIComponent(returnTo)}${authUiLocalesQuery(locale)}`;
