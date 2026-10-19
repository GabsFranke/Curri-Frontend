import { toBoardStats } from "../boardStats";

const STATS = {
  jobs: 21509,
  companies: 1966,
  checkedAt: "2026-10-15T06:30:00.000Z",
  computedAt: "2026-10-15T20:00:00.000Z",
};

describe("toBoardStats", () => {
  it("keeps the stats as the backend sends them, and only their fields", () => {
    expect(toBoardStats({ ...STATS, extra: true })).toEqual(STATS);
  });

  it("reads a missing or odd checkedAt as no check yet", () => {
    expect(toBoardStats({ ...STATS, checkedAt: null })).toEqual({ ...STATS, checkedAt: null });
    expect(toBoardStats({ ...STATS, checkedAt: 7 })).toEqual({ ...STATS, checkedAt: null });
  });

  it.each([
    ["an empty board", { ...STATS, jobs: 0, companies: 0 }],
    ["no companies count", { jobs: 3, checkedAt: null, computedAt: STATS.computedAt }],
    ["a count as text", { ...STATS, companies: "1966" }],
    ["a negative count", { ...STATS, companies: -1 }],
    ["a fractional count", { ...STATS, jobs: 2.5 }],
    ["no computedAt", { jobs: 3, companies: 1 }],
    ["null", null],
    ["a string", "21509"],
  ])("returns null for %s", (_label, body) => {
    expect(toBoardStats(body)).toBeNull();
  });
});
