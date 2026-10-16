/**
 * URL helpers for the public job board, shared by the server pages, the
 * JSON-LD slot and the client components (no server-only imports here).
 * The board's own URL state is `lib/jobs/boardUrlState.ts`.
 */

/** Production origin; matches `metadataBase` in the root layout. */
export const SITE_URL = "https://curri-ai.com";

/** Where the sign-up and log-in links send the visitor afterwards. */
export const JOBS_DASHBOARD_PATH = "/dashboard/jobs-for-you";
export const SIGN_UP_HREF = `/auth/login?screen_hint=signup&returnTo=${JOBS_DASHBOARD_PATH}`;
export const LOG_IN_HREF = `/auth/login?returnTo=${JOBS_DASHBOARD_PATH}`;

export type RawSearchParams = Record<string, string | string[] | undefined>;
