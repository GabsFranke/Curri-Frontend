import { routing } from "../i18n/routing";
import { APP_ROUTE_PREFIXES } from "./appRoutes";
import { getDefaultTheme, themeRegistry } from "./themes/registry";

/** localStorage key of the persisted UI store (`store/uiStore.ts`). */
export const UI_STORAGE_KEY = "ui-storage";

/** The theme of the server HTML and of the first client render. */
export const DEFAULT_THEME_VARIANT = getDefaultTheme().id;

/** Longest time the page stays hidden while a stored theme loads. */
export const THEME_REVEAL_TIMEOUT_MS = 1500;

/** Each theme's page background, shown while the page is hidden. */
const backgrounds: Record<string, string> = Object.fromEntries(
  themeRegistry.map((theme) => [theme.id, theme.palette.background.default])
);

/** The URL prefixes of the locales that have one (every live locale but the default). */
const LOCALE_PREFIXES = routing.locales.filter((locale) => locale !== routing.defaultLocale);

/**
 * Inline script for the root layout's <head>. The server and the first
 * client render use the default theme; ThemeRegistry applies the stored one
 * after mount. When a different theme is stored, this hides the page (in
 * that theme's background) so the default theme never shows in its place.
 * ThemeRegistry shows the page again, or the timeout does. Public pages
 * (not an app route, see `isAppRoute`) always use the default theme, so the
 * script leaves them alone. A locale's prefix is dropped before the path is read.
 */
export const themeInitScript = `(function(){try{var a=${JSON.stringify(
  APP_ROUTE_PREFIXES
)},p=location.pathname,l=${JSON.stringify(
  LOCALE_PREFIXES
)};l.forEach(function(x){if(p==="/"+x||p.indexOf("/"+x+"/")===0)p=p.slice(x.length+1)||"/"});if(!a.some(function(r){return p===r||p.indexOf(r+"/")===0}))return;var b=${JSON.stringify(
  backgrounds
)};var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  UI_STORAGE_KEY
)})||"null");var t=s&&s.state&&s.state.theme;if(t===${JSON.stringify(
  DEFAULT_THEME_VARIANT
)}||!Object.prototype.hasOwnProperty.call(b,t))return;var h=document.documentElement.style;h.visibility="hidden";h.backgroundColor=b[t];setTimeout(function(){h.visibility="";h.backgroundColor=""},${THEME_REVEAL_TIMEOUT_MS})}catch(e){}})();`;

/** Shows the page that the theme script hid. */
export function revealThemedPage(): void {
  const style = document.documentElement.style;
  style.visibility = "";
  style.backgroundColor = "";
}
