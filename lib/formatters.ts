/**
 * Centralized formatting utilities for consistent display across the application
 */

/**
 * Formats amount in cents to USD currency string with $ symbol
 * @param amountCents - Amount in cents
 * @returns Formatted USD string (e.g., "$10.50")
 */
export const formatCurrency = (amountCents: number): string => {
  const dollars = amountCents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(dollars);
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
 * @param amountCents - Amount in cents (positive or negative)
 * @returns Formatted USD string with sign (e.g., "+$10.50" or "-$5.25")
 */
export const formatTransactionAmount = (amountCents: number): string => {
  const dollars = Math.abs(amountCents) / 100;
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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
