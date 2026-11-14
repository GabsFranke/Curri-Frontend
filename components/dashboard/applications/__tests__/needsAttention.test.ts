import type { Application } from "@/lib/api/applications";
import { t } from "./applicationsT.harness";
import { attentionText, needsAttention, NO_REPLY_DAYS, NO_REPLY_QUIET_DAYS } from "../attention/needsAttention";

const TODAY = new Date(2026, 9, 20);

const makeApplication = (overrides: Partial<Application>): Application => ({
  id: "a",
  auth0_user_id: "u",
  cv_metadata_id: null,
  posting_id: null,
  company_name: "Company",
  job_title: null,
  application_date: "2026-10-15T00:00:00.000Z",
  status: "APPLIED",
  stage: "APPLIED",
  notes: null,
  application_url: null,
  contact_person: null,
  follow_up_date: null,
  priority: null,
  source: null,
  // Long unchanged, unless a test says otherwise.
  created_at: "2026-08-01T09:00:00.000Z",
  updated_at: "2026-08-01T09:00:00.000Z",
  cv: null,
  ...overrides,
});

const reasons = (applications: Application[]) =>
  needsAttention(applications, TODAY).map((item) => [item.application.id, item.reason, item.days]);

describe("needsAttention", () => {
  it("lists an open application whose follow-up is today or past, with how late it is", () => {
    expect(
      reasons([
        makeApplication({ id: "today", follow_up_date: "2026-10-20T00:00:00.000Z" }),
        makeApplication({ id: "late", status: "INTERVIEWING", stage: "INTERVIEWING", follow_up_date: "2026-10-17" }),
        makeApplication({ id: "offer", status: "OFFER", stage: "OFFER", follow_up_date: "2026-10-19" }),
        makeApplication({ id: "soon", follow_up_date: "2026-10-21" }),
      ])
    ).toEqual([
      ["late", "follow-up-late", 3],
      ["offer", "follow-up-late", 1],
      ["today", "follow-up-today", 0],
    ]);
  });

  it("leaves out closed applications, whatever their follow-up", () => {
    expect(
      reasons([
        makeApplication({ id: "rejected", status: "REJECTED", follow_up_date: "2026-10-01" }),
        makeApplication({ id: "withdrawn", status: "WITHDRAWN", application_date: "2026-08-01" }),
        makeApplication({ id: "accepted", status: "ACCEPTED", stage: "OFFER", follow_up_date: "2026-10-20" }),
      ])
    ).toEqual([]);
  });

  it(`lists an application in Applied for ${NO_REPLY_DAYS} days or more without a follow-up to come`, () => {
    expect(
      reasons([
        makeApplication({ id: "20 days", application_date: "2026-09-30T00:00:00.000Z" }),
        makeApplication({ id: "21 days", application_date: "2026-09-29T00:00:00.000Z" }),
        makeApplication({ id: "planned", application_date: "2026-08-01", follow_up_date: "2026-10-27" }),
        makeApplication({ id: "interviewing", status: "INTERVIEWING", stage: "INTERVIEWING", application_date: "2026-08-01" }),
        makeApplication({ id: "50 days", application_date: "2026-08-31" }),
      ])
    ).toEqual([
      ["50 days", "no-reply", 50],
      ["21 days", "no-reply", 21],
    ]);
  });

  it(`puts off no reply for ${NO_REPLY_QUIET_DAYS} days after any change, a follow-up done included`, () => {
    expect(
      reasons([
        // Changed 6 days ago (Oct 14 at 09:00 here): put off.
        makeApplication({ id: "6 days", application_date: "2026-08-31", updated_at: "2026-10-14T12:00:00.000Z" }),
        // Changed 7 days ago: back.
        makeApplication({ id: "7 days", application_date: "2026-08-30", updated_at: "2026-10-13T12:00:00.000Z" }),
        // A follow-up is never put off.
        makeApplication({ id: "late", follow_up_date: "2026-10-19", updated_at: "2026-10-20T08:00:00.000Z" }),
      ])
    ).toEqual([
      ["late", "follow-up-late", 1],
      ["7 days", "no-reply", 51],
    ]);
  });

  it("lists an old application with a follow-up due once, for its follow-up", () => {
    expect(reasons([makeApplication({ id: "old", application_date: "2026-08-01", follow_up_date: "2026-10-18" })])).toEqual([
      ["old", "follow-up-late", 2],
    ]);
  });

  it("puts late follow-ups first, then those due today, then no reply", () => {
    expect(
      reasons([
        makeApplication({ id: "no reply", application_date: "2026-09-01" }),
        makeApplication({ id: "today", follow_up_date: "2026-10-20" }),
        makeApplication({ id: "late", follow_up_date: "2026-10-19" }),
      ]).map(([id]) => id)
    ).toEqual(["late", "today", "no reply"]);
  });
});

describe("attentionText", () => {
  const item = (reason: "follow-up-late" | "follow-up-today" | "no-reply", days: number) => ({
    application: makeApplication({}),
    reason,
    days,
  });

  it.each([
    [item("follow-up-late", 1), "Follow-up 1 day late"],
    [item("follow-up-late", 4), "Follow-up 4 days late"],
    [item("follow-up-today", 0), "Follow-up due today"],
    [item("no-reply", 24), "No reply in 24 days"],
  ])("says %j as %s", (attention, text) => {
    expect(attentionText(attention, t)).toBe(text);
  });
});
