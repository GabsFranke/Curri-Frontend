import { intlLocale } from "@/lib/i18n/format";

/** A time of day in the site locale: "10:05 AM" in English. */
export function timeOfDay(date: Date, locale: string): string {
  return date.toLocaleTimeString(intlLocale(locale), { hour: "numeric", minute: "2-digit" }).replace(/ /g, " ");
}

/** A day without its year in the site locale: "Nov 14" in English. */
export function monthDay(date: Date, locale: string): string {
  return date.toLocaleDateString(intlLocale(locale), { month: "short", day: "numeric" });
}
