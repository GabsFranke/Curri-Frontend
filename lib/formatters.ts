/**
 * Centralized formatting utilities for consistent display across the application
 */

/**
 * Formats amount in cents to USD currency string with $ symbol
 * Note: Backend stores fractional cents (e.g., 999.8086 cents) for precision
 * @param amountCents - Amount in cents (may include fractional cents up to 4 decimal places)
 * @returns Formatted USD string (e.g., "$10.50" or "$9.9981" with precision)
 */
export const formatCurrency = (
  amountCents: number
): string => {
  // Backend stores values in cents with up to 4 decimal places (e.g., 999.8086 cents = $9.998086)
  // Convert to dollars: cents / 100
  const dollars = amountCents / 100;

  // Always show up to 4 decimal places to display exact fractional cents
  // This ensures transparency: $9.9990 instead of rounding to $10.00
  const maxDecimals = 4;

  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: maxDecimals,
  }).format(dollars);

  return formatted;
};

/**
 * A balance in dollars and cents, like `$4.82`: rounded down to the cent,
 * never up, and "<$0.01" when it is above zero but under a cent.
 * @param cents - Balance in cents (may include fractional cents up to 4 decimal places)
 */
export const formatCredit = (cents: number): string => {
  // To the backend's four decimals first, so float noise (482.99999) never drops a whole cent.
  const exact = Math.round(cents * 10000) / 10000;
  if (exact > 0 && exact < 1) return "<$0.01";
  return (Math.floor(exact) / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
};

/**
 * The credit balance in at most five characters, for the nav's icon rail
 * (its tooltip has the full `formatCredit`): with cents under $10 ("$4.82"),
 * whole dollars under $1,000 ("$45"), then thousands ("$1.2k", "$12k").
 * Rounded down like `formatCredit`, so it never shows more than there is.
 */
export const formatCreditCompact = (cents: number): string => {
  const exact = Math.round(cents * 10000) / 10000;
  if (exact > 0 && exact < 1) return "<1¢";
  if (exact < 1000) return formatCredit(cents);
  const dollars = Math.floor(exact / 100);
  if (dollars < 1000) return `$${dollars}`;
  if (dollars < 10000) return `$${Math.floor(dollars / 100) / 10}k`;
  return `$${Math.floor(dollars / 1000)}k`;
};

/**
 * Formats amount in cents to USD currency string without $ symbol
 * @param amountCents - Amount in cents
 * @returns Formatted number string (e.g., "10.50")
 */
export const formatCurrencyValue = (amountCents: number): string => {
  const dollars = amountCents / 100;
  return dollars.toFixed(2);
};

/**
 * Formats amount in cents to USD currency string with +/- prefix
 * Used for transaction amounts
 * Note: Backend stores fractional cents (e.g., 0.096 cents) for micro-cost precision
 * @param amountCents - Amount in cents (positive or negative, may include fractional cents)
 * @returns Formatted USD string with sign (e.g., "+$10.50" or "-$0.0010")
 */
export const formatTransactionAmount = (amountCents: number): string => {
  // Backend stores values in cents (e.g., 0.096 cents = $0.00096)
  const dollars = Math.abs(amountCents) / 100;

  // For very small amounts (less than 1 cent), show up to 5 decimal places for clarity
  // This ensures users can see micro-costs like $0.00096 instead of rounding to $0.001
  const maxDecimals = Math.abs(amountCents) < 1 ? 5 : 2;

  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: maxDecimals,
  }).format(dollars);

  return amountCents < 0 ? `-${formatted}` : `+${formatted}`;
};

/**
 * Formats date string to readable format
 * @param dateString - ISO date string
 * @returns Formatted date string (e.g., "Jan 15, 2024, 10:30 AM")
 */
export const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat("en-US", {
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
export const formatShortDate = (dateString: string): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
};

/**
 * Formats elapsed time in seconds to a human-readable format
 * @param seconds - Time in seconds
 * @returns Formatted time string (e.g., "1m 23s", "45s", "2m 0s")
 */
export const formatElapsedTime = (seconds: number): string => {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  
  return `${minutes}m ${remainingSeconds}s`;
};
