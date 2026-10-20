import { differenceInCalendarDays, format, isSameYear } from "date-fns";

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
export function formatDay(value: string, today: Date = new Date()): string {
  const day = calendarDay(value);
  return format(day, isSameYear(day, today) ? "MMM d" : "MMM d, yyyy");
}

export interface FollowUp {
  /** "Follow up today", "Follow up in 3 days", "Follow-up 2 days late" (short enough for a card's line). */
  text: string;
  overdue: boolean;
}

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** How a follow-up date stands today. */
export function followUpOf(value: string, today: Date = new Date()): FollowUp {
  const inDays = differenceInCalendarDays(calendarDay(value), today);
  if (inDays < 0) return { text: `Follow-up ${days(-inDays)} late`, overdue: true };
  if (inDays === 0) return { text: "Follow up today", overdue: false };
  if (inDays === 1) return { text: "Follow up tomorrow", overdue: false };
  return { text: `Follow up in ${days(inDays)}`, overdue: false };
}
