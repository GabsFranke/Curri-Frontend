/**
 * Pieces shared by the All CVs gallery's card and its bulk bar: the date
 * format and what deleting CVs does to their applications.
 */

/**
 * Format date for display
 */
export const formatDate = (date: Date | string): string => {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

/**
 * What deleting CVs does to their applications, for a delete confirmation:
 * they stay on the Applications page, without the CV. Empty without any.
 */
export const applicationsStayNote = (applicationCount: number, cvCount = 1): string => {
  if (applicationCount <= 0) return "";
  const what = applicationCount === 1 ? "application stays" : `${applicationCount} applications stay`;
  return cvCount === 1
    ? `Its ${what} on the Applications page, without the CV.`
    : `Their ${what} on the Applications page, without a CV.`;
};
