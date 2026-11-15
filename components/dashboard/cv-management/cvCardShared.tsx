/**
 * Pieces shared by the All CVs gallery's card and its bulk bar: the date
 * format and what deleting CVs does to their applications.
 */
import { englishCv, type CvText } from "./cvText";
import { intlLocale } from "@/lib/i18n/format";

/** A date as the card shows it ("Oct 5"), in the site locale. */
export const formatDate = (date: Date | string, locale = "en"): string => {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString(intlLocale(locale), { month: "short", day: "numeric" });
};

/**
 * What deleting CVs does to their applications, for a delete confirmation, and that it can't be undone:
 * the applications stay on the Applications page, without the CV.
 */
export const deleteNote = (applicationCount: number, cvCount = 1, { t }: CvText = englishCv): string =>
  t(cvCount === 1 ? "deleteNote.one" : "deleteNote.many", { applications: Math.max(applicationCount, 0) });
