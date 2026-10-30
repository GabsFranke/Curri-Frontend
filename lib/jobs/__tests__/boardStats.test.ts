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

describe("toBoardStats ageHistogram", () => {
  const histogram = Array.from({ length: 60 }, (_, day) => 60 - day);

  it("keeps a histogram of 60 whole counts", () => {
    expect(toBoardStats({ ...STATS, ageHistogram: histogram })).toEqual({ ...STATS, ageHistogram: histogram });
  });

  it("keeps an all-zero histogram (the field falls back on its own)", () => {
    const zeros = new Array(60).fill(0);
    expect(toBoardStats({ ...STATS, ageHistogram: zeros })?.ageHistogram).toEqual(zeros);
  });

  it.each([
    ["missing", undefined],
    ["not an array", "1,2,3"],
    ["59 counts", histogram.slice(1)],
    ["61 counts", [...histogram, 1]],
    ["a negative count", [-1, ...histogram.slice(1)]],
    ["a fractional count", [0.5, ...histogram.slice(1)]],
    ["a count as text", ["3", ...histogram.slice(1)]],
    ["a null count", [null, ...histogram.slice(1)]],
  ])("leaves the histogram out when it is %s, and keeps the stats", (_label, ageHistogram) => {
    const stats = toBoardStats({ ...STATS, ageHistogram });
    expect(stats).toEqual(STATS);
    expect(stats).not.toHaveProperty("ageHistogram");
  });
});
