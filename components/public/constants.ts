import type { Theme } from "@mui/material/styles";
import { englishCommon, type CommonTranslator } from "@/lib/englishCommon";
import { MODEL_PRICES, SIGNUP_CREDIT, formatMoney, formatWholeMoney } from "@/lib/pricing";
import { authUiLocalesQuery } from "@/lib/i18n/authLocale";
import { localePath } from "@/lib/i18n/seo";

/** The public site's one layout breakpoint (phones), as an sx media key. */
export const NARROW = "@media (max-width: 760px)";

/** Wider than `NARROW`. */
export const WIDE = "@media (min-width: 761px)";

/** The public navbar's height in px (without its 1px bottom border): sticky content sits below it. */
export const NAV_HEIGHT = 64;

/** Auth0 sign-up, back to the visitor's dashboard: every "Start free" button. */
export const startFreeHref = (locale: string) =>
  `/auth/login?screen_hint=signup&returnTo=${localePath(locale, "/dashboard")}${authUiLocalesQuery(locale)}`;

/** The "Start free" button's label on the feature and template pages. A plain module, so server pages read the text. */
export const startFreeLabel = (t: CommonTranslator, locale: string) =>
  t("publicCta.startFree", { credit: formatWholeMoney(SIGNUP_CREDIT, locale) });

/** The price line under those buttons. */
export const priceLine = (t: CommonTranslator, locale: string) =>
  t("publicCta.priceLine", { price: formatMoney(MODEL_PRICES.glm.cv, locale), model: MODEL_PRICES.glm.label });

/** The English `startFreeLabel`, for code not yet reading the translated one. */
export const START_FREE_LABEL = startFreeLabel(englishCommon, "en");

/** The English `priceLine`, for code not yet reading the translated one. */
export const PRICE_LINE = priceLine(englishCommon, "en");

/** Auth0 log-in, back to the visitor's dashboard. */
export const logInToDashboardHref = (locale: string) =>
  `/auth/login?returnTo=${localePath(locale, "/dashboard")}${authUiLocalesQuery(locale)}`;

/** The focus ring of custom links and summaries (`"&:focus-visible": focusRing(theme)`). */
export const focusRing = (theme: Theme) => ({
  outline: `2px solid ${theme.palette.primary.main}`,
  outlineOffset: 3,
});
