import type { Theme } from "@mui/material/styles";

/** The public site's one layout breakpoint (phones), as an sx media key. */
export const NARROW = "@media (max-width: 760px)";

/** Wider than `NARROW`. */
export const WIDE = "@media (min-width: 761px)";

/** The public navbar's height in px (without its 1px bottom border): sticky content sits below it. */
export const NAV_HEIGHT = 64;

/** Auth0 sign-up, back to the dashboard: every "Start free" button. */
export const START_FREE_HREF = "/auth/login?screen_hint=signup&returnTo=/dashboard";

/** Auth0 log-in, back to the dashboard. */
export const LOG_IN_HREF = "/auth/login?returnTo=/dashboard";

/** The focus ring of custom links and summaries (`"&:focus-visible": focusRing(theme)`). */
export const focusRing = (theme: Theme) => ({
  outline: `2px solid ${theme.palette.primary.main}`,
  outlineOffset: 3,
});
