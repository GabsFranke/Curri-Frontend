/**
 * Centralized formatting utilities for consistent display across the application. Each takes the
 * site locale last (default English), so a page passes `useLocale()` or `getLocale()`.
 */
import { intlLocale } from "@/lib/i18n/format";

/** Dollars in the locale's currency format: "$4.82" in English. */
const usd = (dollars: number, locale: string) =>
  dollars.toLocaleString(intlLocale(locale), { style: "currency", currency: "USD" });

/**
 * An amount in dollars and cents, like `$4.82` or `$1,234.56`: rounded to the
 * nearest cent, and "<$0.01" when it is above zero but under a cent. The one
 * way a charge, a cost or a price is written; balances use `formatCredit`,
 * which rounds down.
 * @param amountCents - Amount in cents (may carry fractional cents up to 4 decimal places)
 */
export const formatCurrency = (amountCents: number, locale = "en"): string => {
  // To the backend's four decimals first, so float noise does not tip a cent.
  const exact = Math.round(amountCents * 10000) / 10000;
  if (exact > 0 && exact < 1) return `<${usd(0.01, locale)}`;
  return usd(Math.round(exact) / 100, locale);
};

/**
 * A balance in dollars and cents, like `$4.82`: rounded down to the cent,
 * never up, and "<$0.01" when it is above zero but under a cent.
 * @param cents - Balance in cents (may include fractional cents up to 4 decimal places)
 */
export const formatCredit = (cents: number, locale = "en"): string => {
  // To the backend's four decimals first, so float noise (482.99999) never drops a whole cent.
  const exact = Math.round(cents * 10000) / 10000;
  if (exact > 0 && exact < 1) return `<${usd(0.01, locale)}`;
  return usd(Math.floor(exact) / 100, locale);
};

/**
 * The credit balance in at most five characters, for the nav's icon rail
 * (its tooltip has the full `formatCredit`): with cents under $10 ("$4.82"),
 * whole dollars under $1,000 ("$45"), then thousands ("$1.2k", "$12k").
 * Rounded down like `formatCredit`, so it never shows more than there is.
 */
export const formatCreditCompact = (cents: number, locale = "en"): string => {
  const exact = Math.round(cents * 10000) / 10000;
  if (exact > 0 && exact < 1) return "<1¢";
  if (exact < 1000) return formatCredit(cents, locale);
  const dollars = Math.floor(exact / 100);
  if (dollars < 1000) return `$${dollars}`;
  if (dollars < 10000) return `$${Math.floor(dollars / 100) / 10}k`;
  return `$${Math.floor(dollars / 1000)}k`;
};

/**
 * Formats date string to readable format
 * @param dateString - ISO date string
 * @returns Formatted date string (e.g., "Jan 15, 2024, 10:30 AM")
 */
export const formatDate = (dateString: string, locale = "en"): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat(intlLocale(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

/**
 * Formats date string to short date format (no time)
 * @param dateString - ISO date string
 * @returns Formatted date string (e.g., "Jan 15, 2024")
 */
export const formatShortDate = (dateString: string, locale = "en"): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat(intlLocale(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
};

/**
 * Formats elapsed time in seconds to a human-readable format
 * @param seconds - Time in seconds
 * @returns Formatted time string (e.g., "1m 23s", "45s", "2m 0s" in English)
 */
export const formatElapsedTime = (seconds: number, locale = "en"): string => {
  const unit = (value: number, name: "minute" | "second") =>
    new Intl.NumberFormat(intlLocale(locale), { style: "unit", unit: name, unitDisplay: "narrow" }).format(value);
  // Round once, then split: rounding the parts apart printed "1m 60s".
  const total = Math.round(seconds);
  if (total < 60) {
    return unit(total, "second");
  }

  return `${unit(Math.floor(total / 60), "minute")} ${unit(total % 60, "second")}`;
};
