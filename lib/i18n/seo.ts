import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** Production origin; matches `metadataBase` in the root layout. */
export const SITE_URL = "https://curri-ai.com";

type Locale = (typeof routing.locales)[number];

/** The Open Graph locale of each site locale. */
const OG_LOCALES: Record<string, string> = {
  en: "en_US",
  es: "es_ES",
  pt: "pt_BR",
  fr: "fr_FR",
  de: "de_DE",
  it: "it_IT",
};

/** The Open Graph locale of a site locale. */
export const ogLocale = (locale: string): string => OG_LOCALES[locale] ?? OG_LOCALES.en;

/**
 * `openGraph.locale` for a page whose own `openGraph` replaces the root layout's: none for the default
 * locale, where the Open Graph default (en_US) already says it.
 */
export const pageOgLocale = (locale: string): { locale?: string } =>
  locale === routing.defaultLocale ? {} : { locale: ogLocale(locale) };

/** `inLanguage` for a schema.org page of `locale`; none for the default locale, as before locales. */
export const inLanguage = (locale: string): { inLanguage?: string } =>
  locale === routing.defaultLocale ? {} : { inLanguage: locale };

/** Paths that are never under a locale: Auth0 and API routes, static folders, and anything with a file extension. */
const UNLOCALIZED_PATH =
  /^\/(auth|api|images|videos|landing-sample|blog\/images|features\/professional-templates\/images)(\/|$)|\.[A-Za-z0-9]+$/;

/** Whether a site path (query string allowed) belongs under the visitor's locale. */
export const isLocalizablePath = (path: string): boolean => !UNLOCALIZED_PATH.test(path.split(/[?#]/)[0]);

/** A site path (query string allowed) in `locale`: prefixed unless `locale` is the default. */
export const localePath = (locale: string, path: string): string => getPathname({ locale: locale as Locale, href: path });

/** The absolute URL of a site path in `locale`. The default locale's home has no trailing slash. */
export function localizedUrl(locale: string, path: string): string {
  const localized = localePath(locale, path);
  return localized === "/" ? SITE_URL : `${SITE_URL}${localized}`;
}

/** The URL of `path` in each of `available`, and `x-default` (the default locale's URL); none for fewer than two locales. */
export function languageAlternates(
  path: string,
  available: readonly string[] = routing.locales,
): Record<string, string> | undefined {
  if (available.length < 2) return undefined;
  return {
    ...Object.fromEntries(available.map((locale) => [locale, localizedUrl(locale, path)])),
    "x-default": localizedUrl(routing.defaultLocale, path),
  };
}

type Alternates = NonNullable<Metadata["alternates"]>;

/** The locale a page's canonical names: its own while the page exists in it, else the default (the page read with another locale's menus). */
export const canonicalLocale = (locale: string, available: readonly string[] = routing.locales): string =>
  available.includes(locale) ? locale : routing.defaultLocale;

/** `metadata.alternates` of a page in `locale`: its canonical, and hreflang `languages` while more than one locale has it. */
export function pageAlternates(path: string, locale: string, available: readonly string[] = routing.locales): Alternates {
  const languages = languageAlternates(path, available);
  return { canonical: localizedUrl(canonicalLocale(locale, available), path), ...(languages && { languages }) };
}

/** `metadata.alternates` of a page that has one URL, the default locale's (a job posting, a legal page): a path, which Next resolves on `metadataBase`. */
export const defaultLocaleAlternates = (path: string): Alternates => ({
  canonical: localePath(routing.defaultLocale, path),
});
