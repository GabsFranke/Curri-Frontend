import { differenceInCalendarDays, format, isSameYear } from "date-fns";

/**
 * An application's dates (`application_date`, `follow_up_date`) are days on
 * a calendar: the form sends "YYYY-MM-DD", which the server keeps as that
 * day at 00:00 UTC. They are read from their date part, so the day shown is
 * the day chosen, in every time zone.
 */

/** The calendar day of an application date, as a local date at midnight. */
export function calendarDay(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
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
