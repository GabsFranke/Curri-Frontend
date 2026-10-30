import type { ThemeVariant } from "./themes/types";

/**
 * Routes of the app itself: they use the theme the user picked. Every other
 * route is the public site, which always uses `PUBLIC_THEME_VARIANT`.
 */
export const APP_ROUTE_PREFIXES = ["/dashboard", "/dev"] as const;

/** The one theme of the public site (Curri dark), with no selector. */
export const PUBLIC_THEME_VARIANT: ThemeVariant = "dark";

/** True when `pathname` is an app route: one of `APP_ROUTE_PREFIXES` or a path under it. */
export function isAppRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return APP_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
