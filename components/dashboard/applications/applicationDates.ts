import { differenceInCalendarDays, isSameYear } from "date-fns";
import { intlLocale } from "@/lib/i18n/format";
import type { ApplicationsT } from "./applicationsT";

/**
 * An application's dates (`application_date`, `follow_up_date`) are days on
 * a calendar: the form sends "YYYY-MM-DD", which the server keeps as that
 * day at 00:00 UTC. Such a value is read from its date part, so the day
 * shown is the day chosen, in every time zone. A value with another time
 * (an older Jobs For You record, dated with the moment) is that moment's
 * local day.
 */

/** "2026-10-15", or that day at 00:00 UTC as the server returns it. */
const DAY_VALUE = /^(\d{4})-(\d{2})-(\d{2})(T00:00:00(\.000)?Z)?$/;

/** The calendar day of an application date, as a local date at midnight. */
export function calendarDay(value: string): Date {
  const day = DAY_VALUE.exec(value);
  if (day) return new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
  const moment = new Date(value);
  return new Date(moment.getFullYear(), moment.getMonth(), moment.getDate());
}

/** "Oct 15", with the year when it is not this year ("Oct 15, 2025"). */
export function formatDay(value: string, today: Date = new Date(), locale = "en"): string {
  const day = calendarDay(value);
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: "short",
    day: "numeric",
    ...(isSameYear(day, today) ? {} : { year: "numeric" }),
  }).format(day);
}

export interface FollowUp {
  /** "Follow up today", "Follow up in 3 days", "Follow-up 2 days late" (short enough for a card's line). */
  text: string;
  overdue: boolean;
}

/** How a follow-up date stands today. */
export function followUpOf(value: string, t: ApplicationsT, today: Date = new Date()): FollowUp {
  const inDays = differenceInCalendarDays(calendarDay(value), today);
  if (inDays < 0) return { text: t("followUp.late", { days: -inDays }), overdue: true };
  if (inDays === 0) return { text: t("followUp.today"), overdue: false };
  if (inDays === 1) return { text: t("followUp.tomorrow"), overdue: false };
  return { text: t("followUp.inDays", { days: inDays }), overdue: false };
}
