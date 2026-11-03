/**
 * Jobs For You dashboard URL state (D14): tab, status view, sort, page,
 * filters and the open job drawer live in the query string, so F5,
 * back/forward and shared links keep the view.
 *
 * Pure (no React, no Next): `useJobsUrlState` feeds `useSearchParams()` to
 * `parseFeedUrlState` and writes `serializeFeedUrlState` back with
 * `router.push|replace`. URL keys: `tab`, `view`, `sort`, `page`, `job` and
 * the filters (`FILTER_URL_KEYS`): `remote` (true|false), `type`, `level` and
 * `match` (comma lists), `maxYears`, `salaryMin` with `salaryCur` (ISO 4217,
 * default USD) and `salaryPer` (month, default year), `salary=1`, `posted`,
 * `hideStale=1`, `hideViewed=1`, `open` (comma ISO country
 * codes), `noWorldwide=1`, `unknownReach=1`, and the repeated free-text keys `title`,
 * `notTitle`, `kw`, `notKw`, `company`, `notCompany`, `loc`.
 * `sources` is API only and has no URL key.
 */
import type { FeedQuery, FeedSort, FeedView, JobSearchFilters } from "@/types/jobs.types";
import { TERM_LIST_KEYS, filtersInView, normalizeFilters, type TermListKey } from "./jobFilters";

export type JobsTab = "jobs" | "searches";

export interface FeedUrlState {
  tab: JobsTab;
  view: FeedView;
  sort: FeedSort;
  page: number;               // 1..MAX_FEED_PAGE
  filters: JobSearchFilters;  // normalized, never `sources`
  job: string | null;         // postingId of the open detail drawer
}

/** What `parseFeedUrlState` reads: `URLSearchParams` or Next's `ReadonlyURLSearchParams`. */
export type FeedSearchParams = Pick<URLSearchParams, "get" | "getAll">;

/** Same cap as the backend feed (`page` int 1..50) and `components/jobs/Pagination`. */
export const MAX_FEED_PAGE = 50;

/** URL key of each free-text filter list (repeated keys). */
const TERM_URL_KEYS: Record<TermListKey, string> = {
  titleIncludes: "title",
  titleExcludes: "notTitle",
  keywordIncludes: "kw",
  keywordExcludes: "notKw",
  companies: "company",
  excludeCompanies: "notCompany",
  locations: "loc",
};

/** Every filter key of the URL, in serialization order. */
export const FILTER_URL_KEYS = [
  "remote",
  "type",
  "level",
  "maxYears",
  "salaryMin",
  "salaryCur",
  "salaryPer",
  "salary",
  "posted",
  "hideStale",
  "hideViewed",
  "match",
  "open",
  "noWorldwide",
  "unknownReach",
  ...TERM_LIST_KEYS.map((key) => TERM_URL_KEYS[key]),
] as const;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DIGITS_PATTERN = /^\d+$/;

const TABS: Record<JobsTab, true> = { jobs: true, searches: true };
const VIEWS: Record<FeedView, true> = { all: true, saved: true, applied: true, hidden: true };
const SORTS: Record<FeedSort, true> = { found: true, posted: true, match: true, relevance: true };

function oneOf<T extends string>(allowed: Record<T, true>, value: string | null): T | null {
  return value !== null && Object.prototype.hasOwnProperty.call(allowed, value)
    ? (value as T)
    : null;
}

function parsePage(value: string | null): number {
  if (value === null || !DIGITS_PATTERN.test(value)) return 1;
  return Math.min(MAX_FEED_PAGE, Math.max(1, Number(value)));
}

/** A non-negative safe integer written as plain digits, or undefined. */
function parseWholeNumber(value: string | null): number | undefined {
  if (value === null || !DIGITS_PATTERN.test(value)) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

const commaList = (value: string | null): string[] => (value === null ? [] : value.split(",").map((item) => item.trim()));

const flag = (value: string | null): true | undefined => (value === "1" ? true : undefined);

/**
 * Reads the filters; invalid values are dropped and lists normalized by
 * `normalizeFilters` (enum lists deduplicated in canonical order, free-text
 * lists trimmed, deduplicated and capped).
 */
function parseFilters(params: FeedSearchParams): JobSearchFilters {
  const remote = params.get("remote");
  const raw: Record<string, unknown> = {
    remote: remote === "true" ? true : remote === "false" ? false : undefined,
    employmentTypes: commaList(params.get("type")),
    seniorities: commaList(params.get("level")),
    maxYearsExperience: parseWholeNumber(params.get("maxYears")),
    salaryMin: parseWholeNumber(params.get("salaryMin")),
    salaryCurrency: params.get("salaryCur"),
    salaryPeriod: params.get("salaryPer"),
    salaryRequired: flag(params.get("salary")),
    datePosted: params.get("posted"),
    hideStale: flag(params.get("hideStale")),
    hideViewed: flag(params.get("hideViewed")),
    matchTiers: commaList(params.get("match")),
    eligibleCountries: commaList(params.get("open")),
    excludeWorldwide: flag(params.get("noWorldwide")),
    includeUnknownReach: flag(params.get("unknownReach")),
  };
  for (const key of TERM_LIST_KEYS) raw[key] = params.getAll(TERM_URL_KEYS[key]);
  // The URL never carries the API-only `sources`.
  const { sources: _sources, ...filters } = normalizeFilters(raw);
  return filters;
}

/**
 * Reads the jobs view state from the query string. Missing or invalid values
 * fall back to the defaults (`jobs`, `all`, `found`, page 1, no filters, no
 * drawer); `page` is clamped to 1..50.
 */
export function parseFeedUrlState(params: FeedSearchParams): FeedUrlState {
  const job = params.get("job");
  return {
    tab: oneOf(TABS, params.get("tab")) ?? "jobs",
    view: oneOf(VIEWS, params.get("view")) ?? "all",
    sort: oneOf(SORTS, params.get("sort")) ?? "found",
    page: parsePage(params.get("page")),
    filters: parseFilters(params),
    job: job !== null && UUID_PATTERN.test(job) ? job : null,
  };
}

/** URL pairs of the filters, in `FILTER_URL_KEYS` order. */
function filterPairs(raw: JobSearchFilters): Array<[string, string]> {
  const filters = normalizeFilters(raw);
  const pairs: Array<[string, string]> = [];
  if (filters.remote !== undefined) pairs.push(["remote", String(filters.remote)]);
  if (filters.employmentTypes) pairs.push(["type", filters.employmentTypes.join(",")]);
  if (filters.seniorities) pairs.push(["level", filters.seniorities.join(",")]);
  if (filters.maxYearsExperience !== undefined) pairs.push(["maxYears", String(filters.maxYearsExperience)]);
  if (filters.salaryMin !== undefined) pairs.push(["salaryMin", String(filters.salaryMin)]);
  if (filters.salaryCurrency) pairs.push(["salaryCur", filters.salaryCurrency]);
  if (filters.salaryPeriod) pairs.push(["salaryPer", filters.salaryPeriod]);
  if (filters.salaryRequired) pairs.push(["salary", "1"]);
  if (filters.datePosted) pairs.push(["posted", filters.datePosted]);
  if (filters.hideStale) pairs.push(["hideStale", "1"]);
  if (filters.hideViewed) pairs.push(["hideViewed", "1"]);
  if (filters.matchTiers) pairs.push(["match", filters.matchTiers.join(",")]);
  if (filters.eligibleCountries) pairs.push(["open", filters.eligibleCountries.join(",")]);
  if (filters.excludeWorldwide) pairs.push(["noWorldwide", "1"]);
  if (filters.includeUnknownReach) pairs.push(["unknownReach", "1"]);
  for (const key of TERM_LIST_KEYS) {
    for (const term of filters[key] ?? []) pairs.push([TERM_URL_KEYS[key], term]);
  }
  return pairs;
}

/**
 * Query string (without `?`) for a state, in a stable key order, omitting
 * every default; the default state serializes to `""`. Commas stay readable
 * (free-text keys repeat, so a comma inside a term is never split).
 */
export function serializeFeedUrlState(state: FeedUrlState): string {
  const pairs: Array<[string, string]> = [];

  if (state.tab !== "jobs") pairs.push(["tab", state.tab]);
  if (state.view !== "all") pairs.push(["view", state.view]);
  if (state.sort !== "found") pairs.push(["sort", state.sort]);
  if (state.page > 1) pairs.push(["page", String(state.page)]);
  pairs.push(...filterPairs(state.filters));
  if (state.job) pairs.push(["job", state.job]);

  return pairs
    .map(([key, value]) => `${key}=${encodeURIComponent(value).replace(/%2C/g, ",")}`)
    .join("&");
}

const wireFlag = (value: boolean | undefined): "true" | undefined => (value ? "true" : undefined);

/**
 * The flattened filters of the `GET feed` query (wire form): `remote` as
 * `'true' | 'false'`, flags as `'true'`, enum lists, `sources` and
 * `eligibleCountries` comma-joined, free-text lists as arrays (sent as
 * repeated keys by `getFeed`). Unset filters are left out, in a stable key
 * order (SWR keys).
 */
export function toFeedFilterQuery(raw: JobSearchFilters): FeedQuery {
  const filters = normalizeFilters(raw);
  const query: FeedQuery = {
    remote: filters.remote === undefined ? undefined : filters.remote ? "true" : "false",
    employmentTypes: filters.employmentTypes?.join(","),
    seniorities: filters.seniorities?.join(","),
    maxYearsExperience: filters.maxYearsExperience,
    salaryMin: filters.salaryMin,
    salaryCurrency: filters.salaryCurrency,
    salaryPeriod: filters.salaryPeriod,
    salaryRequired: wireFlag(filters.salaryRequired),
    datePosted: filters.datePosted,
    hideStale: wireFlag(filters.hideStale),
    hideViewed: wireFlag(filters.hideViewed),
    matchTiers: filters.matchTiers?.join(","),
    sources: filters.sources?.join(","),
    eligibleCountries: filters.eligibleCountries?.join(","),
    excludeWorldwide: wireFlag(filters.excludeWorldwide),
    includeUnknownReach: wireFlag(filters.includeUnknownReach),
  };
  for (const key of TERM_LIST_KEYS) query[key] = filters[key];
  for (const key of Object.keys(query) as Array<keyof FeedQuery>) {
    if (query[key] === undefined) delete query[key];
  }
  return query;
}

/**
 * The `GET feed` query for a state. Always sends view, sort and page so the
 * request does not depend on backend defaults; `tab` and `job` are UI only.
 * Only the All view is filtered (`filtersInView`): Saved, Applied and Hidden
 * list every job they hold, and the URL keeps the filters for All.
 */
export function toFeedQuery(state: FeedUrlState): FeedQuery {
  return {
    view: state.view,
    sort: state.sort,
    page: state.page,
    ...toFeedFilterQuery(filtersInView(state.filters, state.view)),
  };
}
