import type { ApplicationStage, ApplicationStatus } from "../../cv-management/types";
import type { Application } from "@/lib/api/applications";
import {
  SAVED_TARGET,
  boardTargetLabel,
  closedOutcome,
  columnOf,
  dropTargetLabel,
  groupByColumn,
  nextDropTarget,
  type BoardTarget,
} from "../board/boardColumns";
import { calendarDay, followUpOf, formatDay } from "../applicationDates";
import { t } from "./applicationsT.harness";

describe("boardColumns", () => {
  it("puts each status in its column, the closed ones together", () => {
    expect((["APPLIED", "INTERVIEWING", "OFFER", "ACCEPTED", "REJECTED", "WITHDRAWN"] as ApplicationStatus[]).map(columnOf)).toEqual([
      "APPLIED",
      "INTERVIEWING",
      "OFFER",
      "CLOSED",
      "CLOSED",
      "CLOSED",
    ]);
    expect(dropTargetLabel("OFFER", t)).toBe("Offer");
    expect(dropTargetLabel("WITHDRAWN", t)).toBe("Withdrawn");
  });

  it.each([
    ["ACCEPTED", "OFFER", "Accepted"],
    ["REJECTED", "APPLIED", "Rejected after applying"],
    ["REJECTED", "INTERVIEWING", "Rejected after interviews"],
    ["REJECTED", "OFFER", "Offer rescinded"],
    ["WITHDRAWN", "APPLIED", "Withdrawn after applying"],
    ["WITHDRAWN", "INTERVIEWING", "Withdrawn after interviews"],
    ["WITHDRAWN", "OFFER", "Declined an offer"],
  ] as [ApplicationStatus, ApplicationStage, string][])("says how a %s application at %s ended", (status, stage, outcome) => {
    expect(closedOutcome({ status, stage }, t)).toBe(outcome);
  });

  it("orders a column by the day each card shows, then by the latest added", () => {
    const card = (id: string, application_date: string, created_at: string) =>
      ({ id, status: "APPLIED", stage: "APPLIED", application_date, created_at }) as Application;
    const columns = groupByColumn([
      // 01:30 UTC on Oct 20 shows Oct 19 here, the same day as "late", which was added after it.
      card("early", "2026-10-20T01:30:00.000Z", "2026-10-18T09:00:00.000Z"),
      card("late", "2026-10-19T00:00:00.000Z", "2026-10-19T09:00:00.000Z"),
      card("newest", "2026-10-20T00:00:00.000Z", "2026-10-01T09:00:00.000Z"),
    ]);

    expect(columns.APPLIED.map((application) => application.id)).toEqual(["newest", "late", "early"]);
  });

  it("says nothing about an open application's outcome", () => {
    expect(closedOutcome({ status: "INTERVIEWING", stage: "INTERVIEWING" }, t)).toBeNull();
  });

  it.each([
    ["APPLIED", "ArrowRight", "INTERVIEWING"],
    ["APPLIED", "ArrowLeft", null],
    ["OFFER", "ArrowRight", "ACCEPTED"],
    ["REJECTED", "ArrowLeft", "OFFER"],
    ["ACCEPTED", "ArrowDown", "REJECTED"],
    ["WITHDRAWN", "ArrowDown", null],
    ["REJECTED", "ArrowUp", "ACCEPTED"],
    ["INTERVIEWING", "ArrowDown", null],
    ["WITHDRAWN", "ArrowRight", null],
    ["APPLIED", "KeyA", null],
  ] as [ApplicationStatus, string, ApplicationStatus | null][])("moves a card carried by keyboard from %s with %s to %s", (from, key, to) => {
    expect(nextDropTarget(from, key)).toBe(to);
  });

  it.each([
    [SAVED_TARGET, "ArrowRight", "APPLIED"],
    [SAVED_TARGET, "ArrowLeft", null],
    [SAVED_TARGET, "ArrowDown", null],
    ["APPLIED", "ArrowLeft", SAVED_TARGET],
    ["INTERVIEWING", "ArrowLeft", "APPLIED"],
    ["REJECTED", "ArrowRight", null],
  ] as [BoardTarget, string, BoardTarget | null][])("moves a saved job's card from %s with %s to %s", (from, key, to) => {
    expect(nextDropTarget(from, key, { saved: true })).toBe(to);
  });

  it("names Saved and the drop targets", () => {
    expect(boardTargetLabel(SAVED_TARGET, t)).toBe("Saved");
    expect(boardTargetLabel("APPLIED", t)).toBe("Applied");
    expect(boardTargetLabel("REJECTED", t)).toBe("Rejected");
  });
});

describe("applicationDates", () => {
  const today = new Date(2026, 9, 20, 15, 30);
  // Tests run three hours behind UTC, as Sao Paulo (jest.globalSetup.ts).
  it("runs where the time zone is three hours behind UTC", () => {
    expect(new Date(2026, 9, 20).getTimezoneOffset()).toBe(180);
  });

  it("reads a day the user chose as that day, wherever they are", () => {
    // Oct 15 at 00:00 UTC is Oct 14 at 21:00 in Sao Paulo, but the day chosen is the 15th.
    expect(calendarDay("2026-10-15T00:00:00.000Z")).toEqual(new Date(2026, 9, 15));
    expect(calendarDay("2026-10-15")).toEqual(new Date(2026, 9, 15));
  });

  it("reads a moment (an older Jobs For You record) as the local day it fell on", () => {
    // 01:30 UTC on Oct 20 is 22:30 on Oct 19 in Sao Paulo.
    expect(calendarDay("2026-10-20T01:30:00.000Z")).toEqual(new Date(2026, 9, 19));
    expect(formatDay("2026-10-20T01:30:00.000Z", today)).toBe("Oct 19");
  });

  it("shows the calendar day an application date names, the year only when it is not this year", () => {
    expect(formatDay("2026-10-15T00:00:00.000Z", today)).toBe("Oct 15");
    expect(formatDay("2025-12-31T00:00:00.000Z", today)).toBe("Dec 31, 2025");
  });

  it("says how a follow-up stands", () => {
    expect(followUpOf("2026-10-20T00:00:00.000Z", t, today)).toEqual({ text: "Follow up today", overdue: false });
    expect(followUpOf("2026-10-21T00:00:00.000Z", t, today)).toEqual({ text: "Follow up tomorrow", overdue: false });
    expect(followUpOf("2026-10-25T00:00:00.000Z", t, today)).toEqual({ text: "Follow up in 5 days", overdue: false });
    expect(followUpOf("2026-10-19T00:00:00.000Z", t, today)).toEqual({ text: "Follow-up 1 day late", overdue: true });
    expect(followUpOf("2026-10-12T00:00:00.000Z", t, today)).toEqual({ text: "Follow-up 8 days late", overdue: true });
  });
});
