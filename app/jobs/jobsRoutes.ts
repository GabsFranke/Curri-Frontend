/**
 * URL helpers for the public job board, shared by the server pages, the
 * JSON-LD slot and the client components (no server-only imports here).
 */

/** Production origin; matches `metadataBase` in the root layout. */
export const SITE_URL = "https://curri-ai.com";

/** Where the sign-up and log-in links send the visitor afterwards. */
export const JOBS_DASHBOARD_PATH = "/dashboard/jobs-for-you";
export const SIGN_UP_HREF = `/auth/login?screen_hint=signup&returnTo=${JOBS_DASHBOARD_PATH}`;
export const LOG_IN_HREF = `/auth/login?returnTo=${JOBS_DASHBOARD_PATH}`;

const MAX_QUERY_LENGTH = 200;
const MAX_PAGE = 50;

export interface JobsSearchState {
  /** Trimmed keyword, '' when absent. */
  q: string;
  /** 1-based page, clamped to 1..50. */
  page: number;
  /** "Remote only"; there is no on-site filter on the board. */
  remote?: true;
}

export type RawSearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/**
 * Reads `q`, `page` and `remote` from the `/jobs` search params. Old links
 * may carry `source` (a provider) or `remote=false`: the board has no UI for
 * either, so both are ignored rather than silently narrowing the results.
 */
export function parseJobsSearchParams(searchParams: RawSearchParams): JobsSearchState {
  const q = (first(searchParams.q) ?? "").trim().slice(0, MAX_QUERY_LENGTH);

  const rawPage = Number.parseInt(first(searchParams.page) ?? "", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, MAX_PAGE) : 1;

  const search: JobsSearchState = { q, page };
  if (first(searchParams.remote) === "true") search.remote = true;
  return search;
}

/** `/jobs` URL for a search; page 1 and unset filters are left out. */
export function buildJobsHref({ q, page, remote }: Partial<JobsSearchState>): string {
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (remote) query.set("remote", "true");
  if (page && page > 1) query.set("page", String(page));
  const search = query.toString();
  return search ? `/jobs?${search}` : "/jobs";
}
