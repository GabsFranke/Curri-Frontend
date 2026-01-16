import dayjs from "dayjs";

/**
 * Formats a date string or Dayjs object into a more readable format.
 * @param date - The date to format (string, Dayjs object, or null/undefined).
 * @param formatString - The desired output format (defaults to 'MMM D, YYYY').
 * @returns The formatted date string, or an empty string if the date is invalid.
 */
export const formatDate = (
  date: string | dayjs.Dayjs | null | undefined,
  formatString: string = "MMM D, YYYY"
): string => {
  if (!date || !dayjs(date).isValid()) {
    return ""; // Or handle as per specific requirements, e.g., 'N/A'
  }
  return dayjs(date).format(formatString);
};

/**
 * Normalizes a potentially partial date string into a full YYYY-MM-DD format for API submission.
 * The backend Prisma schema expects a full ISO-8601 date.
 * - "2024" becomes "2024-01-01"
 * - "2024-05" becomes "2024-05-01"
 * - "2024-05-15" remains "2024-05-15"
 * - Handles "Present" or other non-date strings by returning them as-is.
 * - Null or undefined values are returned as is.
 *
 * @param dateString The date string to normalize.
 * @returns A normalized YYYY-MM-DD date string, the original string if not a date, or null/undefined.
 */
export const normalizeDateForApi = (
  dateString: string | null | undefined
): string | null | undefined => {
  if (!dateString || !/^\d{4}(-\d{2})?(-\d{2})?$/.test(dateString)) {
    // Return non-date strings (like "Present") or invalid formats as is.
    return dateString;
  }

  // Dayjs can parse "YYYY" and "YYYY-MM" and will correctly format them.
  const date = dayjs(dateString);
  if (!date.isValid()) {
    return dateString; // Return original if dayjs can't parse it
  }

  // Return the date in ISO 8601 format (e.g., "2023-11-01T00:00:00.000Z")
  // .startOf('day') ensures consistency, setting the time to the beginning of the day in UTC.
  return date.startOf("day").toISOString();
};

// Add other utility functions here as needed.
