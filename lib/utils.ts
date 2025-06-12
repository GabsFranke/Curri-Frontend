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

// Add other utility functions here as needed.
