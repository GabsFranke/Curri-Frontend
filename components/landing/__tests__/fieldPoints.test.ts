import {
  FIELD_CAP,
  FIELD_FALLBACK_JOBS,
  buildFieldPoints,
  buildFieldPointsAsync,
  fieldPlan,
  fieldSource,
} from "../fieldPoints";

describe("fieldPlan", () => {
  it("draws one point per open job on wide screens and one per four on phones, each standing for itself", () => {
    expect(fieldPlan(21509, 1440)).toEqual({ points: 21509, weight: 1 });
    expect(fieldPlan(21509, 390)).toEqual({ points: 5377, weight: 1 });
  });

  it("uses 368,000 jobs without stats", () => {
    expect(fieldPlan(null, 1440)).toEqual({ points: FIELD_FALLBACK_JOBS, weight: 1 });
    expect(fieldPlan(0, 390)).toEqual({ points: FIELD_FALLBACK_JOBS / 4, weight: 1 });
  });

  it("draws every job up to the cap on each device class", () => {
    expect(fieldPlan(1_000_000, 1440)).toEqual({ points: FIELD_CAP.desktop, weight: 1 });
    expect(fieldPlan(1_000_000, 390)).toEqual({ points: FIELD_CAP.phone, weight: 1 });
  });

  it("past the cap, lets each point stand for more jobs, the same on desktop and phone", () => {
    expect(fieldPlan(3_000_000, 1440)).toEqual({ points: 1_000_000, weight: 3 });
    expect(fieldPlan(3_000_000, 390)).toEqual({ points: 250_000, weight: 3 });
    expect(fieldPlan(10_000_000, 1440).weight).toBe(10);
  });

  it("never lets a point stand for less than one job on a small board", () => {
    // 30 jobs on a phone are 7.5 points' worth: 8 points, each at weight 1.
    expect(fieldPlan(30, 390)).toEqual({ points: 8, weight: 1 });
    expect(fieldPlan(1, 390)).toEqual({ points: 1, weight: 1 });
  });
});

describe("fieldSource", () => {
  const env = process.env as Record<string, string | undefined>;
  const saved = { NODE_ENV: env.NODE_ENV, NEXT_PUBLIC_DEV_FIELD_JOBS: env.NEXT_PUBLIC_DEV_FIELD_JOBS };
  const histogram = [3, 2, 1];

  afterEach(() => {
    env.NODE_ENV = saved.NODE_ENV;
    env.NEXT_PUBLIC_DEV_FIELD_JOBS = saved.NEXT_PUBLIC_DEV_FIELD_JOBS;
  });

  it("is the board's count and ages without an override", () => {
    env.NODE_ENV = "development";
    delete env.NEXT_PUBLIC_DEV_FIELD_JOBS;

    expect(fieldSource(30, histogram)).toEqual({ jobs: 30, ageHistogram: histogram });
  });

  it("takes the override's count with uniform ages in development", () => {
    env.NODE_ENV = "development";
    env.NEXT_PUBLIC_DEV_FIELD_JOBS = "3000000";

    expect(fieldSource(30, histogram)).toEqual({ jobs: 3_000_000 });
  });

  it("ignores an override that is not a positive number", () => {
    env.NODE_ENV = "development";
    for (const value of ["", "0", "-5", "lots"]) {
      env.NEXT_PUBLIC_DEV_FIELD_JOBS = value;
      expect(fieldSource(30, histogram)).toEqual({ jobs: 30, ageHistogram: histogram });
    }
  });

  it.each(["production", "test"])("never applies the override in %s", (nodeEnv) => {
    env.NODE_ENV = nodeEnv;
    env.NEXT_PUBLIC_DEV_FIELD_JOBS = "3000000";

    expect(fieldSource(30, histogram)).toEqual({ jobs: 30, ageHistogram: histogram });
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

    // One x a point: the shader places y and z.
    expect(points.position).toHaveLength(1000);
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

  it("stops at the next chunk when its signal is aborted", async () => {
    const build = new AbortController();
    const timeouts = jest.spyOn(global, "setTimeout");

    const points = buildFieldPointsAsync(500_000, undefined, build.signal);
    build.abort();

    await expect(points).rejects.toThrow("cancelled");
    // One yield, then it stopped: not the twenty a whole build takes.
    expect(timeouts).toHaveBeenCalledTimes(1);
    timeouts.mockRestore();
  });
});
