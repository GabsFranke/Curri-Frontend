import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { unstable_rethrow } from "next/navigation";
import type {
  BoardFeedResponse,
  BoardStats,
  FeedItem,
  FeedQuery,
  JobDetailResponse,
  JobListing,
  JobsErrorCode,
  PublicJobSearchParams,
  PublicJobSearchResponse,
} from "@/types/jobs.types";
import { toBoardStats } from "./boardStats";
import { logError } from "@/lib/logger";
import { boardFeedSearchParams, parseBoardUrlState, toBoardFeedQuery } from "./boardUrlState";
import { getJobsErrorCode } from "./jobUtils";

/**
 * Server-side fetchers for the public job board (`app/jobs`, JSON-LD slot).
 *
 * Every request is made from the Next server, so the backend would otherwise
 * rate limit all visitors as one IP. These calls send the visitor's IP in
 * `x-curri-client-ip` (the rightmost `x-forwarded-for` entry, the hop the
 * platform appended; earlier entries are client-controlled), the visitor's
 * User-Agent in `x-curri-client-ua` (cut to 512 characters; a job site that
 * needs the end user gets it) and, when `JOBS_SSR_SHARED_KEY` is set, the
 * `x-curri-ssr-key` header that tells the backend to trust them.
 * `x-forwarded-for` itself is not forwarded. The key is a server-only
 * variable and must never be exposed as `NEXT_PUBLIC_*`.
 */

const PUBLIC_JOBS_PATH = "/api/v1/jobs";
/** The public job board's routes (the dashboard feed's, for visitors). */
const JOB_BOARD_PATH = "/api/v1/job-board";
const MAX_USER_AGENT_LENGTH = 512;
/** How long the board page waits for its first feed page; it then renders, and the browser loads the list. */
export const BOARD_FEED_TIMEOUT_MS = 8000;
/** How long a job page waits for its job; it then shows its error page (and a generic title). */
export const JOB_DETAIL_TIMEOUT_MS = 8000;
/** How long a page waits for the board's stats; it then renders without them. */
export const BOARD_STATS_TIMEOUT_MS = 3000;
/** How long the Next server keeps the board's stats (the backend recomputes them every 30 minutes). */
export const BOARD_STATS_REVALIDATE_S = 300;
/** How long the home page waits for the board's newest jobs; it then renders without them. */
export const NEWEST_JOBS_TIMEOUT_MS = 3000;
/** How long the Next server keeps the job sitemap's reads (the sitemaps and robots.txt are rebuilt hourly). */
export const JOB_SITEMAP_REVALIDATE_S = 3600;
/** How long a job sitemap read may take; it then counts as failed. */
export const JOB_SITEMAP_TIMEOUT_MS = 15000;
/** At most this many job sitemaps (45 million jobs), whatever the backend says. */
export const MAX_JOB_SITEMAPS = 1000;
const SOURCE_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;
const MAX_QUERY_LENGTH = 200;
const MAX_PAGE = 50;
const MAX_LIMIT = 50;
const MAX_JOB_ID_LENGTH = 512;

/** Non-OK response from the public jobs API (other than the detail not-found cases). */
export class PublicJobsRequestError extends Error {
  readonly status: number;
  readonly code: JobsErrorCode | null;

  constructor(status: number, code: JobsErrorCode | null, path: string) {
    super(
      `Public jobs request failed with ${status}${code ? ` ${code}` : ""}: ${path}`
    );
    this.name = "PublicJobsRequestError";
    this.status = status;
    this.code = code;
  }
}

function apiUrl(path: string, prefix = PUBLIC_JOBS_PATH): string {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    throw new Error("NEXT_PUBLIC_API_URL is not set");
  }
  return `${base.replace(/\/+$/, "")}${prefix}${path}`;
}

async function forwardHeaders(): Promise<Record<string, string>> {
  const result: Record<string, string> = { Accept: "application/json" };
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for") ?? "";
  const clientIp = forwardedFor.split(",").pop()?.trim();
  if (clientIp) result["x-curri-client-ip"] = clientIp;
  const userAgent = requestHeaders.get("user-agent")?.slice(0, MAX_USER_AGENT_LENGTH);
  if (userAgent) result["x-curri-client-ua"] = userAgent;
  const ssrKey = process.env.JOBS_SSR_SHARED_KEY;
  if (ssrKey) result["x-curri-ssr-key"] = ssrKey;
  return result;
}

async function getPublic(path: string, signal?: AbortSignal): Promise<Response> {
  return fetch(apiUrl(path), {
    cache: "no-store",
    headers: await forwardHeaders(),
    signal,
  });
}

async function toRequestError(
  response: Response,
  path: string
): Promise<PublicJobsRequestError> {
  // Error bodies are JSON from AllExceptionsFilter, but a proxy may send HTML.
  const body: unknown = await response.json().catch(() => null);
  const code = getJobsErrorCode({ statusCode: response.status, errorData: body });
  return new PublicJobsRequestError(response.status, code, path);
}

const clampInt = (
  value: number | undefined,
  min: number,
  max: number
): number | undefined =>
  value === undefined || !Number.isFinite(value)
    ? undefined
    : Math.min(max, Math.max(min, Math.trunc(value)));

/**
 * Builds the search query string within the backend's validation limits, so
 * hand-edited URLs (`?page=999`) do not turn into 400 error pages.
 */
function toSearchQuery(params: PublicJobSearchParams): string {
  const query = new URLSearchParams();
  const q = params.q?.trim().slice(0, MAX_QUERY_LENGTH);
  if (q) query.set("q", q);
  const page = clampInt(params.page, 1, MAX_PAGE);
  if (page !== undefined) query.set("page", String(page));
  const limit = clampInt(params.limit, 1, MAX_LIMIT);
  if (limit !== undefined) query.set("limit", String(limit));
  if (params.remote !== undefined) query.set("remote", String(params.remote));
  if (params.source && SOURCE_PATTERN.test(params.source)) {
    query.set("source", params.source);
  }
  return query.toString();
}

function isValidJobId(jobId: string): boolean {
  if (jobId.length < 1 || jobId.length > MAX_JOB_ID_LENGTH) return false;
  for (let i = 0; i < jobId.length; i += 1) {
    const code = jobId.charCodeAt(i);
    if (code < 32 || code === 127) return false;
  }
  return true;
}

/**
 * GET /api/v1/jobs/search. Throws `PublicJobsRequestError` on any non-OK
 * status (400 UNKNOWN_SOURCE, 429, 5xx).
 */
export async function fetchPublicJobs(
  params: PublicJobSearchParams = {}
): Promise<PublicJobSearchResponse> {
  const query = toSearchQuery(params);
  const path = `/search${query ? `?${query}` : ""}`;
  const response = await getPublic(path);
  if (!response.ok) throw await toRequestError(response, path);
  return (await response.json()) as PublicJobSearchResponse;
}

/**
 * GET /api/v1/job-board/feed: a page of the public board (the latest jobs,
 * or a visitor's search with `q` and `where`), as `toBoardFeedQuery` asks
 * for it. Gives up after `BOARD_FEED_TIMEOUT_MS`. Throws
 * `PublicJobsRequestError` on any non-OK status (400, 429, 5xx).
 */
export async function fetchBoardFeed(query: FeedQuery): Promise<BoardFeedResponse> {
  const search = boardFeedSearchParams(query).toString();
  const path = `/feed${search ? `?${search}` : ""}`;
  const response = await fetch(apiUrl(path, JOB_BOARD_PATH), {
    cache: "no-store",
    headers: await forwardHeaders(),
    signal: AbortSignal.timeout(BOARD_FEED_TIMEOUT_MS),
  });
  if (!response.ok) throw await toRequestError(response, path);
  return (await response.json()) as BoardFeedResponse;
}

/**
 * GET /api/v1/job-board/stats: how many open jobs and companies the board
 * has. The same for every visitor, so no visitor headers are sent and the
 * Next server keeps the answer `BOARD_STATS_REVALIDATE_S`. Never throws
 * (Next.js control flow aside): null when the stats are not computed yet
 * (503), the request fails, it takes over `BOARD_STATS_TIMEOUT_MS`, or the
 * answer is not the stats or is an empty board (`toBoardStats`); the page
 * then renders without them.
 *
 * Wrapped in React `cache` so `generateMetadata` and the page share one
 * call per request.
 */
export const fetchBoardStats = cache(async (): Promise<BoardStats | null> => {
  try {
    const response = await fetch(apiUrl("/stats", JOB_BOARD_PATH), {
      headers: { Accept: "application/json" },
      next: { revalidate: BOARD_STATS_REVALIDATE_S },
      signal: AbortSignal.timeout(BOARD_STATS_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return toBoardStats(await response.json());
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
});

/**
 * The board's newest jobs for the home page strip: GET
 * /api/v1/job-board/feed with the bare board's query (`/jobs` with no
 * search, company stacks) and `limit` stacks, one job per company (each
 * stack's first). The same for every visitor, so no visitor headers are
 * sent and the Next server keeps the answer `BOARD_STATS_REVALIDATE_S`,
 * which keeps the home page cacheable. Never throws (Next.js control flow
 * aside): an empty list when the request fails (logged), it takes over
 * `NEWEST_JOBS_TIMEOUT_MS`, or the answer has no items.
 */
export async function fetchNewestBoardJobs(limit = 12): Promise<FeedItem[]> {
  try {
    const query = { ...toBoardFeedQuery(parseBoardUrlState(new URLSearchParams())), limit };
    const path = `/feed?${boardFeedSearchParams(query).toString()}`;
    const response = await fetch(apiUrl(path, JOB_BOARD_PATH), {
      headers: { Accept: "application/json" },
      next: { revalidate: BOARD_STATS_REVALIDATE_S },
      signal: AbortSignal.timeout(NEWEST_JOBS_TIMEOUT_MS),
    });
    if (!response.ok) throw await toRequestError(response, path);
    const data = (await response.json()) as Partial<BoardFeedResponse> | null;
    const items = Array.isArray(data?.items) ? data.items : [];
    if (!Array.isArray(data?.stacks)) return items.slice(0, limit);
    // A stacked page holds up to five jobs per company: keep each company's first.
    const leaders = new Set(data.stacks.map((stack) => stack.postingIds[0]));
    return items.filter((item) => leaders.has(item.postingId)).slice(0, limit);
  } catch (error) {
    unstable_rethrow(error);
    logError("Newest board jobs failed", error);
    return [];
  }
}

/**
 * GET /api/v1/jobs/:source/:jobId, unwrapped to the listing (full description).
 * Returns null when the page should render not-found: 404, 400 (unknown
 * source, invalid id), or a source/jobId the backend would reject (no request
 * is made). Throws `PublicJobsRequestError` on other non-OK statuses. Gives
 * up after `JOB_DETAIL_TIMEOUT_MS` (rejects with the abort's `TimeoutError`).
 *
 * Wrapped in React `cache` so `generateMetadata`, the page and the JSON-LD
 * slot share one backend call per request.
 */
export const fetchPublicJob = cache(
  async (source: string, jobId: string): Promise<JobListing | null> => {
    if (!SOURCE_PATTERN.test(source) || !isValidJobId(jobId)) return null;

    const path = `/${encodeURIComponent(source)}/${encodeURIComponent(jobId)}`;
    const response = await getPublic(path, AbortSignal.timeout(JOB_DETAIL_TIMEOUT_MS));
    if (response.status === 400 || response.status === 404) return null;
    if (!response.ok) throw await toRequestError(response, path);
    const data = (await response.json()) as JobDetailResponse;
    return data.job;
  }
);

/** One job page of a job sitemap: `GET /api/v1/job-board/sitemap/:page`'s `urls` item. */
export interface JobSitemapUrl {
  source: string;
  externalId: string;
  /** ISO date-time of the posting's last write. */
  lastModified: string;
}

/**
 * GET /api/v1/job-board/sitemap* for the job sitemaps and robots.txt. The
 * same for every visitor, so no visitor headers are sent (a read outside a
 * request keeps the routes static); `x-curri-ssr-key`, when set, keeps the
 * backend from rate limiting the Next server. Kept `JOB_SITEMAP_REVALIDATE_S`.
 */
async function getJobSitemap(path: string): Promise<unknown> {
  const requestHeaders: Record<string, string> = { Accept: "application/json" };
  const ssrKey = process.env.JOBS_SSR_SHARED_KEY;
  if (ssrKey) requestHeaders["x-curri-ssr-key"] = ssrKey;
  const response = await fetch(apiUrl(path, JOB_BOARD_PATH), {
    headers: requestHeaders,
    next: { revalidate: JOB_SITEMAP_REVALIDATE_S },
    signal: AbortSignal.timeout(JOB_SITEMAP_TIMEOUT_MS),
  });
  if (!response.ok) throw await toRequestError(response, path);
  return response.json();
}

/**
 * Whether this runs in `next build`: a job sitemap read that fails there
 * gives no jobs, so the build goes on without the backend; at run time it
 * throws, so Next.js keeps serving the sitemap it last built rather than
 * caching an empty one for an hour.
 */
function isBuildPhase(): boolean {
  return process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;
}

/**
 * How many job sitemaps there are (`/jobs/sitemap/0.xml` onwards): GET
 * /api/v1/job-board/sitemap's `count` over its `pageSize`, at most
 * `MAX_JOB_SITEMAPS`. When the request fails (logged), takes over
 * `JOB_SITEMAP_TIMEOUT_MS`, or the answer is not a count: 0 by default, so
 * robots.txt goes on without job sitemaps (a failing robots.txt would stop
 * crawling); with `failOutsideBuild`, the error at run time (see
 * `isBuildPhase`) and 0 in the build. Next.js control flow is rethrown.
 */
export async function fetchJobSitemapCount(
  { failOutsideBuild = false }: { failOutsideBuild?: boolean } = {}
): Promise<number> {
  try {
    const data = (await getJobSitemap("/sitemap")) as { count?: unknown; pageSize?: unknown } | null;
    const count = data?.count;
    const pageSize = data?.pageSize;
    if (
      typeof count !== "number" ||
      !Number.isInteger(count) ||
      count < 0 ||
      typeof pageSize !== "number" ||
      !Number.isInteger(pageSize) ||
      pageSize < 1
    ) {
      throw new Error(`Not a job sitemap count: ${JSON.stringify(data)}`);
    }
    return Math.min(MAX_JOB_SITEMAPS, Math.ceil(count / pageSize));
  } catch (error) {
    unstable_rethrow(error);
    logError("Job sitemap count failed", error);
    if (failOutsideBuild && !isBuildPhase()) throw error;
    return 0;
  }
}

/**
 * The job pages of one job sitemap: GET /api/v1/job-board/sitemap/:page,
 * leaving out any the job page would not serve (a source or id
 * `fetchPublicJob` rejects). [] when the page is not a whole number of 0 or
 * more (no request is made). When the request fails (logged) or takes over
 * `JOB_SITEMAP_TIMEOUT_MS`: the error at run time, so Next.js keeps the
 * sitemap it last built, and [] in the build (see `isBuildPhase`).
 */
export async function fetchJobSitemapUrls(page: number): Promise<JobSitemapUrl[]> {
  if (!Number.isInteger(page) || page < 0) return [];
  try {
    const data = (await getJobSitemap(`/sitemap/${page}`)) as { urls?: unknown } | null;
    if (!Array.isArray(data?.urls)) {
      throw new Error("A job sitemap page without urls");
    }
    return (data.urls as Array<Partial<Record<keyof JobSitemapUrl, unknown>> | null>).filter(
      (url): url is JobSitemapUrl =>
        typeof url?.source === "string" &&
        SOURCE_PATTERN.test(url.source) &&
        typeof url.externalId === "string" &&
        isValidJobId(url.externalId) &&
        typeof url.lastModified === "string" &&
        Number.isFinite(Date.parse(url.lastModified))
    );
  } catch (error) {
    unstable_rethrow(error);
    logError(`Job sitemap page ${page} failed`, error);
    if (!isBuildPhase()) throw error;
    return [];
  }
}
