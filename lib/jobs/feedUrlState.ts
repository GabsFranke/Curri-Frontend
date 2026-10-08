/**
 * Jobs For You dashboard URL state (D14): tab, status view, sort, page,
 * filters, age and the open job drawer live in the query string, so F5,
 * back/forward and shared links keep the view.
 *
 * Pure (no React, no Next): `useJobsUrlState` feeds `useSearchParams()` to
 * `parseFeedUrlState` and writes `serializeFeedUrlState` back with
 * `router.push|replace`. URL keys: `tab`, `view`, `sort`, `page`, `remote`,
 * `salaryMin`, `sources` (comma-separated), `tier`, `age`, `job`.
 */
import type {
  FeedAge,
  FeedQuery,
  FeedSort,
  FeedView,
  JobSearchFilters,
  MatchTier,
} from "@/types/jobs.types";

export type JobsTab = "jobs" | "searches";

export interface FeedUrlState {
  tab: JobsTab;
  view: FeedView;
  sort: FeedSort;
  page: number;               // 1..MAX_FEED_PAGE
  filters: JobSearchFilters;
  age: FeedAge;
  job: string | null;         // postingId of the open detail drawer
}

/** Same cap as the backend feed (`page` int 1..50) and `components/jobs/Pagination`. */
export const MAX_FEED_PAGE = 50;

const MAX_SOURCES = 10;
const SOURCE_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DIGITS_PATTERN = /^\d+$/;

const TABS: Record<JobsTab, true> = { jobs: true, searches: true };
const VIEWS: Record<FeedView, true> = { all: true, saved: true, applied: true, hidden: true };
const SORTS: Record<FeedSort, true> = { found: true, posted: true, match: true, relevance: true };
const AGES: Record<FeedAge, true> = { default: true, fresh: true, all: true };
const TIERS: Record<MatchTier, true> = { strong: true, moderate: true, weak: true };

function oneOf<T extends string>(allowed: Record<T, true>, value: string | null): T | null {
  return value !== null && Object.prototype.hasOwnProperty.call(allowed, value)
    ? (value as T)
    : null;
}

/** The backend's age default: All hides postings older than 60 days, the status views show everything. */
export function defaultFeedAge(view: FeedView): FeedAge {
  return view === "all" ? "default" : "all";
}

function parsePage(value: string | null): number {
  if (value === null || !DIGITS_PATTERN.test(value)) return 1;
  return Math.min(MAX_FEED_PAGE, Math.max(1, Number(value)));
}

function parseSources(value: string | null): string[] {
  if (value === null) return [];
  const sources = value
    .split(",")
    .map((source) => source.trim())
    .filter((source) => SOURCE_PATTERN.test(source));
  return Array.from(new Set(sources)).slice(0, MAX_SOURCES);
}

function parseFilters(params: Pick<URLSearchParams, "get">): JobSearchFilters {
  const filters: JobSearchFilters = {};

  const remote = params.get("remote");
  if (remote === "true") filters.remote = true;
  else if (remote === "false") filters.remote = false;

  const salaryMin = params.get("salaryMin");
  if (salaryMin !== null && DIGITS_PATTERN.test(salaryMin)) {
    const amount = Number(salaryMin);
    if (Number.isSafeInteger(amount)) filters.salaryMin = amount;
  }

  const sources = parseSources(params.get("sources"));
  if (sources.length > 0) filters.sources = sources;

  const matchTier = oneOf(TIERS, params.get("tier"));
  if (matchTier) filters.matchTier = matchTier;

  return filters;
}

/**
 * Reads the jobs view state from the query string. Missing or invalid values
 * fall back to the defaults (`jobs`, `all`, `found`, page 1, no filters, the
 * view's default age, no drawer); `page` is clamped to 1..50.
 */
export function parseFeedUrlState(params: Pick<URLSearchParams, "get">): FeedUrlState {
  const view = oneOf(VIEWS, params.get("view")) ?? "all";
  const job = params.get("job");
  return {
    tab: oneOf(TABS, params.get("tab")) ?? "jobs",
    view,
    sort: oneOf(SORTS, params.get("sort")) ?? "found",
    page: parsePage(params.get("page")),
    filters: parseFilters(params),
    age: oneOf(AGES, params.get("age")) ?? defaultFeedAge(view),
    job: job !== null && UUID_PATTERN.test(job) ? job : null,
  };
}

/**
 * Query string (without `?`) for a state, in a stable key order, omitting
 * every default; the default state serializes to `""`. `sources` keeps
 * readable commas.
 */
export function serializeFeedUrlState(state: FeedUrlState): string {
  const pairs: Array<[string, string]> = [];
  const { remote, salaryMin, sources, matchTier } = state.filters;

  if (state.tab !== "jobs") pairs.push(["tab", state.tab]);
  if (state.view !== "all") pairs.push(["view", state.view]);
  if (state.sort !== "found") pairs.push(["sort", state.sort]);
  if (state.page > 1) pairs.push(["page", String(state.page)]);
  if (remote !== undefined) pairs.push(["remote", String(remote)]);
  if (salaryMin !== undefined) pairs.push(["salaryMin", String(salaryMin)]);
  if (sources && sources.length > 0) pairs.push(["sources", sources.join(",")]);
  if (matchTier) pairs.push(["tier", matchTier]);
  if (state.age !== defaultFeedAge(state.view)) pairs.push(["age", state.age]);
  if (state.job) pairs.push(["job", state.job]);

  return pairs
    .map(([key, value]) => `${key}=${encodeURIComponent(value).replace(/%2C/g, ",")}`)
    .join("&");
}

/**
 * The `GET feed` query for a state (wire form: `remote` as `'true' | 'false'`,
 * `sources` comma-joined). Always sends view, sort, page and age so the
 * request does not depend on backend defaults; `tab` and `job` are UI only.
 */
export function toFeedQuery(state: FeedUrlState): FeedQuery {
  const query: FeedQuery = {
    view: state.view,
    sort: state.sort,
    page: state.page,
    age: state.age,
  };
  const { remote, salaryMin, sources, matchTier } = state.filters;
  if (remote !== undefined) query.remote = remote ? "true" : "false";
  if (salaryMin !== undefined) query.salaryMin = salaryMin;
  if (sources && sources.length > 0) query.sources = sources.join(",");
  if (matchTier) query.matchTier = matchTier;
  return query;
}
