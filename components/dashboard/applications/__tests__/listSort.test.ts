import type { Application } from "@/lib/api/applications";
import { DEFAULT_LIST_SORT, nextListSort, shownFollowUpDate, sortApplications, type ListSort } from "../list/listSort";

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
  created_at: "2026-10-15T09:00:00.000Z",
  updated_at: "2026-10-15T09:00:00.000Z",
  cv: null,
  ...overrides,
});

const APPLICATIONS = [
  makeApplication({ id: "stripe", company_name: "Stripe", application_date: "2026-10-12", status: "OFFER", stage: "OFFER", follow_up_date: "2026-10-25" }),
  makeApplication({ id: "linear", company_name: "linear", application_date: "2026-10-18", follow_up_date: "2026-10-21" }),
  makeApplication({ id: "vercel", company_name: "Vercel", application_date: "2026-10-03", status: "REJECTED", stage: "INTERVIEWING", follow_up_date: "2026-10-19" }),
  makeApplication({ id: "figma", company_name: "Figma", application_date: "2026-10-18", status: "INTERVIEWING", stage: "INTERVIEWING", created_at: "2026-10-18T12:00:00.000Z" }),
  makeApplication({ id: "airbnb", company_name: "Airbnb", application_date: "2026-09-30", status: "APPLIED" }),
];

const ids = (sort: ListSort) => sortApplications(APPLICATIONS, sort).map((application) => application.id);

describe("sortApplications", () => {
  it("puts the newest applied first by default, the latest added first on the same day", () => {
    expect(ids(DEFAULT_LIST_SORT)).toEqual(["figma", "linear", "stripe", "vercel", "airbnb"]);
  });

  it("puts the oldest applied first ascending", () => {
    expect(ids({ key: "applied", direction: "asc" })).toEqual(["airbnb", "vercel", "stripe", "linear", "figma"]);
  });

  it("sorts companies A to Z whatever their case, and Z to A", () => {
    expect(ids({ key: "company", direction: "asc" })).toEqual(["airbnb", "figma", "linear", "stripe", "vercel"]);
    expect(ids({ key: "company", direction: "desc" })).toEqual(["vercel", "stripe", "linear", "figma", "airbnb"]);
  });

  it("sorts statuses in their order, the same status newest applied first", () => {
    expect(ids({ key: "status", direction: "asc" })).toEqual(["linear", "airbnb", "figma", "stripe", "vercel"]);
    expect(ids({ key: "status", direction: "desc" })).toEqual(["vercel", "stripe", "figma", "linear", "airbnb"]);
  });

  it("sorts follow-ups soonest first, and those without one shown (none, or closed) last either way", () => {
    expect(ids({ key: "followUp", direction: "asc" })).toEqual(["linear", "stripe", "figma", "vercel", "airbnb"]);
    expect(ids({ key: "followUp", direction: "desc" })).toEqual(["stripe", "linear", "figma", "vercel", "airbnb"]);
  });

  it("orders by the day each value shows here, whatever its time of day", () => {
    // Tests run three hours behind UTC: 01:30 UTC on Oct 19 is Oct 18 here, 02:00 UTC on Oct 22 is Oct 21.
    const timed = [
      makeApplication({ id: "late-night", application_date: "2026-10-19T01:30:00.000Z", created_at: "2026-10-18T09:00:00.000Z", follow_up_date: "2026-10-22T02:00:00.000Z" }),
      makeApplication({ id: "day", application_date: "2026-10-18T00:00:00.000Z", created_at: "2026-10-18T12:00:00.000Z", follow_up_date: "2026-10-21T00:00:00.000Z" }),
      makeApplication({ id: "next", application_date: "2026-10-19T00:00:00.000Z", created_at: "2026-10-17T09:00:00.000Z", follow_up_date: "2026-10-22T00:00:00.000Z" }),
    ];
    const order = (sort: ListSort) => sortApplications(timed, sort).map((application) => application.id);

    // Same day: the latest added first.
    expect(order(DEFAULT_LIST_SORT)).toEqual(["next", "day", "late-night"]);
    expect(order({ key: "applied", direction: "asc" })).toEqual(["late-night", "day", "next"]);
    // Same follow-up day (Oct 21): newest applied first.
    expect(order({ key: "followUp", direction: "asc" })).toEqual(["day", "late-night", "next"]);
  });

  it("leaves the given list as it was", () => {
    const before = APPLICATIONS.map((application) => application.id);
    sortApplications(APPLICATIONS, { key: "company", direction: "asc" });
    expect(APPLICATIONS.map((application) => application.id)).toEqual(before);
  });
});

describe("nextListSort", () => {
  it.each([
    [DEFAULT_LIST_SORT, "applied", { key: "applied", direction: "asc" }],
    [{ key: "applied", direction: "asc" }, "applied", { key: "applied", direction: "desc" }],
    [DEFAULT_LIST_SORT, "company", { key: "company", direction: "asc" }],
    [DEFAULT_LIST_SORT, "status", { key: "status", direction: "asc" }],
    [{ key: "company", direction: "desc" }, "followUp", { key: "followUp", direction: "asc" }],
    [{ key: "company", direction: "asc" }, "applied", { key: "applied", direction: "desc" }],
  ] as const)("from %j, a click on %s sorts %j", (sort, key, expected) => {
    expect(nextListSort(sort, key)).toEqual(expected);
  });
});

describe("shownFollowUpDate", () => {
  it("is the follow-up of an open application only", () => {
    expect(shownFollowUpDate(APPLICATIONS[0])).toBe("2026-10-25");
    expect(shownFollowUpDate(APPLICATIONS[2])).toBeNull();
    expect(shownFollowUpDate(APPLICATIONS[4])).toBeNull();
  });
});
