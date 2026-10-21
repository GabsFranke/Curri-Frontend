import type { Application } from "@/lib/api/applications";
import { APPLICATION_STATUS_ORDER, isOpenStatus } from "../applicationStatus";
import { calendarDay } from "../applicationDates";

/**
 * The applications list: its sorts, pure, so the table and the selection's
 * ranges agree on the order of the rows.
 */

export type ListSortKey = "company" | "status" | "applied" | "followUp";
export type SortDirection = "asc" | "desc";

export interface ListSort {
  key: ListSortKey;
  direction: SortDirection;
}

/** Newest applied first, as on the board. */
export const DEFAULT_LIST_SORT: ListSort = { key: "applied", direction: "desc" };

/** Where a column starts when it is chosen: A to Z, statuses in order, newest applied, soonest follow-up. */
const FIRST_DIRECTION: Record<ListSortKey, SortDirection> = {
  company: "asc",
  status: "asc",
  applied: "desc",
  followUp: "asc",
};

/** The sort after a click on a column's header: its first direction, or the other one when it already sorts. */
export function nextListSort(sort: ListSort, key: ListSortKey): ListSort {
  if (sort.key !== key) return { key, direction: FIRST_DIRECTION[key] };
  return { key, direction: sort.direction === "asc" ? "desc" : "asc" };
}

/** The follow-up date the list shows: open applications only. */
export const shownFollowUpDate = (application: Application): string | null =>
  application.follow_up_date && isOpenStatus(application.status) ? application.follow_up_date : null;

const dayOf = (value: string) => calendarDay(value).getTime();

/** Oldest day applied first, then the first added. */
const byApplied = (a: Application, b: Application) =>
  dayOf(a.application_date) - dayOf(b.application_date) || a.created_at.localeCompare(b.created_at);

const COMPARE: Record<ListSortKey, (a: Application, b: Application) => number> = {
  company: (a, b) => a.company_name.localeCompare(b.company_name, undefined, { sensitivity: "base" }),
  status: (a, b) => APPLICATION_STATUS_ORDER.indexOf(a.status) - APPLICATION_STATUS_ORDER.indexOf(b.status),
  applied: byApplied,
  followUp: (a, b) => {
    const first = shownFollowUpDate(a);
    const second = shownFollowUpDate(b);
    return first && second ? dayOf(first) - dayOf(second) : 0;
  },
};

/**
 * The rows in the sort's order; equal ones newest applied first. Rows
 * without a follow-up shown come last whichever the direction.
 */
export function sortApplications(applications: readonly Application[], sort: ListSort): Application[] {
  const sign = sort.direction === "asc" ? 1 : -1;
  const compare = COMPARE[sort.key];
  return [...applications].sort((a, b) => {
    if (sort.key === "followUp") {
      const missing = Number(!shownFollowUpDate(a)) - Number(!shownFollowUpDate(b));
      if (missing !== 0) return missing;
    }
    return sign * compare(a, b) || byApplied(b, a);
  });
}
