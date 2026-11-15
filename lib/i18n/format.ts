/**
 * The Intl locale for a site locale: English formats as en-US, as the app always has, and Portuguese as
 * pt-BR (its wording is Brazilian). Pass the result to Intl and toLocale*String, never a hardcoded "en-US".
 */
export function intlLocale(locale: string): string {
  if (locale === "en") return "en-US";
  if (locale === "pt") return "pt-BR";
  return locale;
}
