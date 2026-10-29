import { FIELD_FALLBACK_JOBS, FIELD_MAX_POINTS, buildFieldPoints, buildFieldPointsAsync, fieldPointCount } from "../fieldPoints";

describe("fieldPointCount", () => {
  it("draws one point per open job on wide screens and a quarter on phones", () => {
    expect(fieldPointCount(21509, 1440)).toBe(21509);
    expect(fieldPointCount(21509, 390)).toBe(5377);
  });

  it("uses 368,000 without stats and caps at 500,000", () => {
    expect(fieldPointCount(null, 1440)).toBe(FIELD_FALLBACK_JOBS);
    expect(fieldPointCount(2_000_000, 1440)).toBe(FIELD_MAX_POINTS);
  });
});

describe("buildFieldPoints", () => {
  const startAges = (points: ReturnType<typeof buildFieldPoints>) =>
    Array.from(points.phase, (phase, i) => phase * points.life[i]);

  it("starts each point at an age drawn from the histogram, living at least that long", () => {
    const histogram = new Array(60).fill(0);
    histogram[10] = 5;
    histogram[40] = 5;
    const points = buildFieldPoints(2000, histogram);

    const ages = startAges(points);
    expect(ages.every((age) => (age >= 10 && age < 11) || (age >= 40 && age < 41))).toBe(true);
    const older = ages.filter((age) => age >= 40).length;
    expect(older).toBeGreaterThan(800);
    expect(older).toBeLessThan(1200);
    expect(Array.from(points.phase).every((phase) => phase < 1)).toBe(true);
  });

  it.each([
    ["no histogram", undefined],
    ["an all-zero histogram", new Array(60).fill(0)],
  ])("falls back to uniform ages and 5 to 60 day lifetimes with %s", (_label, histogram) => {
    const points = buildFieldPoints(1000, histogram);

    expect(points.position).toHaveLength(3000);
    expect(Array.from(points.life).every((life) => life >= 5 && life <= 60)).toBe(true);
    expect(Array.from(points.phase).every((phase) => phase >= 0 && phase < 1)).toBe(true);
  });
});

describe("buildFieldPointsAsync", () => {
  it("builds the same points as buildFieldPoints, a chunk at a time", async () => {
    const histogram = Array.from({ length: 60 }, (_, day) => 60 - day);

    const chunked = await buildFieldPointsAsync(60_000, histogram);
    const whole = buildFieldPoints(60_000, histogram);

    expect(chunked.position).toEqual(whole.position);
    expect(chunked.life).toEqual(whole.life);
    expect(chunked.phase).toEqual(whole.phase);
    expect(chunked.select).toEqual(whole.select);
  });
});
