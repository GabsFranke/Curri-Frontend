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
const SOURCE_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;

export interface JobsSearchState {
  /** Trimmed keyword, '' when absent. */
  q: string;
  /** 1-based page, clamped to 1..50. */
  page: number;
  remote?: boolean;
  source?: string;
}

export type RawSearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/** Reads `q`, `page`, `remote` and `source` from the `/jobs` search params. */
export function parseJobsSearchParams(searchParams: RawSearchParams): JobsSearchState {
  const q = (first(searchParams.q) ?? "").trim().slice(0, MAX_QUERY_LENGTH);

  const rawPage = Number.parseInt(first(searchParams.page) ?? "", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, MAX_PAGE) : 1;

  const rawRemote = first(searchParams.remote);
  const remote = rawRemote === "true" ? true : rawRemote === "false" ? false : undefined;

  const rawSource = first(searchParams.source);
  const source = rawSource && SOURCE_PATTERN.test(rawSource) ? rawSource : undefined;

  return { q, page, remote, source };
}

/** `/jobs` URL for a search; page 1 and unset filters are left out. */
export function buildJobsHref({ q, page, remote, source }: Partial<JobsSearchState>): string {
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (remote !== undefined) query.set("remote", String(remote));
  if (source) query.set("source", source);
  if (page && page > 1) query.set("page", String(page));
  const search = query.toString();
  return search ? `/jobs?${search}` : "/jobs";
}
