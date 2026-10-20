import type { ApplicationStage, ApplicationStatus } from "../../cv-management/types";
import { closedOutcome, columnOf, dropTargetLabel, nextDropTarget } from "../board/boardColumns";
import { followUpOf, formatDay } from "../applicationDates";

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
    expect(dropTargetLabel("OFFER")).toBe("Offer");
    expect(dropTargetLabel("WITHDRAWN")).toBe("Withdrawn");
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
    expect(closedOutcome({ status, stage })).toBe(outcome);
  });

  it("says nothing about an open application's outcome", () => {
    expect(closedOutcome({ status: "INTERVIEWING", stage: "INTERVIEWING" })).toBeNull();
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
});

describe("applicationDates", () => {
  const today = new Date(2026, 9, 20, 15, 30);

  it("shows the calendar day an application date names, the year only when it is not this year", () => {
    expect(formatDay("2026-10-15T00:00:00.000Z", today)).toBe("Oct 15");
    expect(formatDay("2025-12-31T00:00:00.000Z", today)).toBe("Dec 31, 2025");
  });

  it("says how a follow-up stands", () => {
    expect(followUpOf("2026-10-20T00:00:00.000Z", today)).toEqual({ text: "Follow up today", overdue: false });
    expect(followUpOf("2026-10-21T00:00:00.000Z", today)).toEqual({ text: "Follow up tomorrow", overdue: false });
    expect(followUpOf("2026-10-25T00:00:00.000Z", today)).toEqual({ text: "Follow up in 5 days", overdue: false });
    expect(followUpOf("2026-10-19T00:00:00.000Z", today)).toEqual({ text: "Follow-up 1 day late", overdue: true });
    expect(followUpOf("2026-10-12T00:00:00.000Z", today)).toEqual({ text: "Follow-up 8 days late", overdue: true });
  });
});
