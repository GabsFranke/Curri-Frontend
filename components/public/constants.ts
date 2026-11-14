import type { Theme } from "@mui/material/styles";
import { MODEL_PRICES, SIGNUP_CREDIT, formatMoney } from "@/lib/pricing";
import { localePath } from "@/lib/i18n/seo";

/** The public site's one layout breakpoint (phones), as an sx media key. */
export const NARROW = "@media (max-width: 760px)";

/** Wider than `NARROW`. */
export const WIDE = "@media (min-width: 761px)";

/** The public navbar's height in px (without its 1px bottom border): sticky content sits below it. */
export const NAV_HEIGHT = 64;

/** Auth0 sign-up, back to the visitor's dashboard: every "Start free" button. */
export const startFreeHref = (locale: string) =>
  `/auth/login?screen_hint=signup&returnTo=${localePath(locale, "/dashboard")}`;

/** The "Start free" button's label on the feature and template pages. A plain module, so server pages read the text. */
export const START_FREE_LABEL = `Start free with $${SIGNUP_CREDIT} credit`;

/** The price line under those buttons. */
export const PRICE_LINE = `No subscription needed. About ${formatMoney(MODEL_PRICES.glm.cv)} per CV with ${MODEL_PRICES.glm.label}.`;

/** Auth0 log-in, back to the visitor's dashboard. */
export const logInToDashboardHref = (locale: string) => `/auth/login?returnTo=${localePath(locale, "/dashboard")}`;

/** The focus ring of custom links and summaries (`"&:focus-visible": focusRing(theme)`). */
export const focusRing = (theme: Theme) => ({
  outline: `2px solid ${theme.palette.primary.main}`,
  outlineOffset: 3,
});
