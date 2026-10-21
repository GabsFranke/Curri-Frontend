import { groupCvs } from "../groupCvs";
import { CvMetadata, CvStatus } from "../../cv-view/types/cv.types";
import { SortFields } from "../../cv-management/types";

const NOW = new Date("2026-10-19T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY);

const cv = (id: string, fields: Partial<CvMetadata> = {}): CvMetadata => ({
  id,
  auth0_user_id: "user-1",
  cv_name: `CV ${id}`,
  created_at: daysAgo(100),
  updated_at: daysAgo(1),
  ...fields,
});

const summary = (groups: ReturnType<typeof groupCvs>) =>
  groups.map((group) => ({ key: group.key, label: group.label, ids: group.cvs.map((item) => item.id) }));

describe("groupCvs", () => {
  describe("recency", () => {
    it("splits Latest (7 days or less), Last 30 days (8 to 30) and Older, keeping the input order", () => {
      const cvs = [
        cv("a", { updated_at: daysAgo(0) }),
        cv("b", { updated_at: daysAgo(31) }),
        cv("c", { updated_at: daysAgo(7) }),
        cv("d", { updated_at: daysAgo(8) }),
        cv("e", { updated_at: daysAgo(30) }),
      ];

      expect(summary(groupCvs(cvs, "recency", SortFields.UPDATED_AT, NOW))).toEqual([
        { key: "recency:latest", label: "Latest", ids: ["a", "c"] },
        { key: "recency:last30", label: "Last 30 days", ids: ["d", "e"] },
        { key: "recency:older", label: "Older", ids: ["b"] },
      ]);
    });

    it("uses the created date when sorting by created date", () => {
      const cvs = [cv("a", { created_at: daysAgo(40), updated_at: daysAgo(1) })];

      expect(summary(groupCvs(cvs, "recency", SortFields.CREATED_AT, NOW))).toEqual([
        { key: "recency:older", label: "Older", ids: ["a"] },
      ]);
      expect(summary(groupCvs(cvs, "recency", SortFields.CV_NAME, NOW))).toEqual([
        { key: "recency:latest", label: "Latest", ids: ["a"] },
      ]);
    });

    it("reads ISO strings as the API sends them and hides empty groups", () => {
      const cvs = [cv("a", { updated_at: daysAgo(2).toISOString() as unknown as Date })];

      expect(summary(groupCvs(cvs, "recency", SortFields.UPDATED_AT, NOW))).toEqual([
        { key: "recency:latest", label: "Latest", ids: ["a"] },
      ]);
    });
  });

  describe("month", () => {
    // Local-time dates: a month is the user's calendar month.
    const on = (year: number, monthIndex: number, day: number) => new Date(year, monthIndex, day, 12);

    it("makes one group per calendar month, newest first, keeping the input order inside", () => {
      const cvs = [
        cv("a", { updated_at: on(2026, 9, 3) }),
        cv("b", { updated_at: on(2025, 11, 31) }),
        cv("c", { updated_at: on(2026, 0, 1) }),
        cv("d", { updated_at: on(2026, 9, 28) }),
        cv("e", { updated_at: on(2026, 8, 30) }),
      ];

      expect(summary(groupCvs(cvs, "month", SortFields.UPDATED_AT, NOW))).toEqual([
        { key: "month:2026-10", label: "October 2026", ids: ["a", "d"] },
        { key: "month:2026-09", label: "September 2026", ids: ["e"] },
        { key: "month:2026-01", label: "January 2026", ids: ["c"] },
        { key: "month:2025-12", label: "December 2025", ids: ["b"] },
      ]);
    });

    it("uses the created date when sorting by created date, like Recency", () => {
      const cvs = [cv("a", { created_at: on(2026, 2, 10), updated_at: on(2026, 9, 10) })];

      expect(summary(groupCvs(cvs, "month", SortFields.CREATED_AT, NOW))).toEqual([
        { key: "month:2026-03", label: "March 2026", ids: ["a"] },
      ]);
      expect(summary(groupCvs(cvs, "month", SortFields.CV_NAME, NOW))).toEqual([
        { key: "month:2026-10", label: "October 2026", ids: ["a"] },
      ]);
    });

    it("puts a CV with no valid date in No date, last", () => {
      const cvs = [
        cv("a", { updated_at: "not a date" as unknown as Date }),
        cv("b", { updated_at: on(2026, 9, 1).toISOString() as unknown as Date }),
      ];

      expect(summary(groupCvs(cvs, "month", SortFields.UPDATED_AT, NOW))).toEqual([
        { key: "month:2026-10", label: "October 2026", ids: ["b"] },
        { key: "month", label: "No date", ids: ["a"] },
      ]);
    });
  });

  it("groups by status in a fixed order", () => {
    const cvs = [
      cv("a", { status: CvStatus.FINALIZED }),
      cv("b", { status: CvStatus.ARCHIVED }),
      cv("c", { status: CvStatus.DRAFT }),
      cv("d", { status: CvStatus.PREVIEW_READY }),
      cv("e", { status: CvStatus.ERROR }),
      cv("f", { status: CvStatus.DRAFT }),
    ];

    expect(summary(groupCvs(cvs, "status", SortFields.UPDATED_AT, NOW))).toEqual([
      { key: "status:DRAFT", label: "Draft", ids: ["c", "f"] },
      { key: "status:PREVIEW_READY", label: "Preview ready", ids: ["d"] },
      { key: "status:FINALIZED", label: "Finalized", ids: ["a"] },
      { key: "status:ERROR", label: "Error", ids: ["e"] },
      { key: "status:ARCHIVED", label: "Archived", ids: ["b"] },
    ]);
  });

  it("groups by company case-insensitively, alphabetically, No company last", () => {
    const cvs = [
      cv("a", { company_name: "Zeta" }),
      cv("b", { company_name: "acme" }),
      cv("c"),
      cv("d", { company_name: " Acme " }),
      cv("e", { company_name: "  " }),
    ];

    expect(summary(groupCvs(cvs, "company", SortFields.UPDATED_AT, NOW))).toEqual([
      { key: "company:acme", label: "acme", ids: ["b", "d"] },
      { key: "company:zeta", label: "Zeta", ids: ["a"] },
      { key: "company", label: "No company", ids: ["c", "e"] },
    ]);
  });

  it("puts a CV in each of its tag groups, Untagged last", () => {
    const cvs = [
      cv("a", { tags: ["remote", "backend"] }),
      cv("b", { tags: [] }),
      cv("c", { tags: ["backend", "backend"] }),
    ];

    expect(summary(groupCvs(cvs, "tag", SortFields.UPDATED_AT, NOW))).toEqual([
      { key: "tag:backend", label: "backend", ids: ["a", "c"] },
      { key: "tag:remote", label: "remote", ids: ["a"] },
      { key: "tag", label: "Untagged", ids: ["b"] },
    ]);
  });

  it("groups by seniority from intern to director, No target role last", () => {
    const cvs = [
      cv("a", { seniority: "senior" }),
      cv("b", { seniority: null }),
      cv("c", { seniority: "intern" }),
      cv("d"),
      cv("e", { seniority: "director" }),
      cv("f", { seniority: "senior" }),
      cv("g", { seniority: "principal" as never }),
    ];

    expect(summary(groupCvs(cvs, "seniority", SortFields.UPDATED_AT, NOW))).toEqual([
      { key: "seniority:intern", label: "Intern", ids: ["c"] },
      { key: "seniority:senior", label: "Senior", ids: ["a", "f"] },
      { key: "seniority:director", label: "Director / Executive", ids: ["e"] },
      { key: "seniority", label: "No target role", ids: ["b", "d", "g"] },
    ]);
  });

  it("groups by role with the jobs board's names, Unclassified last", () => {
    const cvs = [
      cv("a", { role_category: "ml_ai" }),
      cv("b", { role_category: null }),
      cv("c", { role_category: "backend" }),
      cv("d"),
      cv("e", { role_category: "backend" }),
    ];

    expect(summary(groupCvs(cvs, "role", SortFields.UPDATED_AT, NOW))).toEqual([
      { key: "role:backend", label: "Backend", ids: ["c", "e"] },
      { key: "role:ml_ai", label: "Machine learning and AI", ids: ["a"] },
      { key: "role", label: "Unclassified", ids: ["b", "d"] },
    ]);
  });

  it("makes one flat group with none, and no group for no CVs", () => {
    const cvs = [cv("a"), cv("b")];

    expect(summary(groupCvs(cvs, "none", SortFields.UPDATED_AT, NOW))).toEqual([
      { key: "none", label: "All CVs", ids: ["a", "b"] },
    ]);
    expect(groupCvs([], "none", SortFields.UPDATED_AT, NOW)).toEqual([]);
    expect(groupCvs([], "recency", SortFields.UPDATED_AT, NOW)).toEqual([]);
  });
});
