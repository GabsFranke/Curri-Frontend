/**
 * URL helpers for the public job board, shared by the server pages, the
 * JSON-LD slot and the client components (no server-only imports here).
 * The board's own URL state is `lib/jobs/boardUrlState.ts`.
 */

import { authUiLocalesQuery } from "@/lib/i18n/authLocale";
import { localePath } from "@/lib/i18n/seo";

/** Where a job page's sign-up link sends the visitor afterwards. */
export const JOBS_DASHBOARD_PATH = "/dashboard/jobs-for-you";
export const jobSignUpHref = (locale: string) =>
  `/auth/login?screen_hint=signup&returnTo=${localePath(locale, JOBS_DASHBOARD_PATH)}${authUiLocalesQuery(locale)}`;

export type RawSearchParams = Record<string, string | string[] | undefined>;
