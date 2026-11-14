import { differenceInCalendarDays } from "date-fns";
import type { Application } from "@/lib/api/applications";
import { ApplicationStatuses } from "../../cv-management/types";
import { isOpenStatus } from "../applicationStatus";
import { calendarDay } from "../applicationDates";
import type { ApplicationsT } from "../applicationsT";

/** Days in Applied without an answer after which an application needs attention. */
export const NO_REPLY_DAYS = 21;

/**
 * Days an application must go unchanged before it needs attention for no
 * reply: a follow-up done, or any change, puts it off for a week.
 */
export const NO_REPLY_QUIET_DAYS = 7;

export type AttentionReason = "follow-up-late" | "follow-up-today" | "no-reply";

export interface AttentionItem {
  application: Application;
  reason: AttentionReason;
  /** Days late (a late follow-up), days since applied (no reply), 0 for a follow-up due today. */
  days: number;
}

/** Late follow-ups first, then those due today, then no reply. */
const RANK: Record<AttentionReason, number> = { "follow-up-late": 0, "follow-up-today": 1, "no-reply": 2 };

/** Why an application needs attention today, or null (a board card's flag). */
export function attentionOf(application: Application, today: Date): AttentionItem | null {
  if (!isOpenStatus(application.status)) return null;
  const followUpIn = application.follow_up_date
    ? differenceInCalendarDays(calendarDay(application.follow_up_date), today)
    : null;
  if (followUpIn !== null && followUpIn < 0) return { application, reason: "follow-up-late", days: -followUpIn };
  if (followUpIn === 0) return { application, reason: "follow-up-today", days: 0 };
  // A follow-up still to come is the user's plan for it.
  if (application.status !== ApplicationStatuses.APPLIED || followUpIn !== null) return null;
  const waiting = differenceInCalendarDays(today, calendarDay(application.application_date));
  const quiet = differenceInCalendarDays(today, calendarDay(application.updated_at));
  return waiting >= NO_REPLY_DAYS && quiet >= NO_REPLY_QUIET_DAYS
    ? { application, reason: "no-reply", days: waiting }
    : null;
}

/**
 * The open applications that need attention on `today`, most urgent first:
 * a follow-up late (the latest first) or due today; then, in Applied, no
 * reply for `NO_REPLY_DAYS` days or more without a follow-up to come and
 * not changed for `NO_REPLY_QUIET_DAYS` days (the oldest first). Each
 * application at most once.
 */
export function needsAttention(applications: readonly Application[], today: Date): AttentionItem[] {
  return applications
    .map((application) => attentionOf(application, today))
    .filter((item): item is AttentionItem => item !== null)
    .sort(
      (a, b) =>
        RANK[a.reason] - RANK[b.reason] ||
        b.days - a.days ||
        a.application.company_name.localeCompare(b.application.company_name)
    );
}

/** A flag's colour: a late follow-up in the error colour, one due today in the warning colour, no reply muted. */
export const FLAG_COLORS: Record<AttentionReason, string> = {
  "follow-up-late": "error.text",
  "follow-up-today": "warning.text",
  "no-reply": "text.secondary",
};

/** "Follow-up 3 days late", "Follow-up due today", "No reply in 24 days". */
export function attentionText({ reason, days }: AttentionItem, t: ApplicationsT): string {
  if (reason === "follow-up-late") return t("attention.followUpLate", { days });
  if (reason === "follow-up-today") return t("attention.followUpToday");
  return t("attention.noReply", { days });
}
