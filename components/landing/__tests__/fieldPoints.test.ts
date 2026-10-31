import {
  FIELD_CAP,
  FIELD_FALLBACK_JOBS,
  FIELD_LOOK,
  FIELD_WIDTH,
  buildFieldPoints,
  buildFieldPointsAsync,
  fieldFov,
  fieldPlan,
  fieldSource,
  fieldSpan,
  nonIncreasing,
  smoothAgeHistogram,
} from "../fieldPoints";

describe("fieldFov", () => {
  const degrees = (radians: number) => (radians * 180) / Math.PI;
  const tan19 = Math.tan((19 * Math.PI) / 180);

  it("is the desktop's 38 degrees at the desktop hero's height", () => {
    expect(fieldFov(660)).toBeCloseTo(38, 10);
  });

  it("widens with the canvas height, so the scale holds", () => {
    expect(fieldFov(1320)).toBeCloseTo(degrees(2 * Math.atan(2 * tan19)), 10);
    expect(fieldFov(1320)).toBeCloseTo(69.1, 1);
  });

  it("is 38 without a height", () => {
    expect(fieldFov(0)).toBe(38);
    expect(fieldFov(-5)).toBe(38);
  });
});

describe("fieldSpan", () => {
  it("is the whole field on desktop", () => {
    expect(fieldSpan(1440)).toBe(FIELD_WIDTH);
  });

  it("is the middle of the field on a phone", () => {
    expect(fieldSpan(390)).toBeCloseTo(9.7, 1);
  });

  it("grows with the window's width", () => {
    expect(fieldSpan(700)).toBeGreaterThan(fieldSpan(390));
    expect(fieldSpan(1000)).toBeGreaterThan(fieldSpan(700));
  });
});

describe("fieldPlan", () => {
  it("draws one point per open job across the full field on wide screens, each standing for itself", () => {
    expect(fieldPlan(21509, 1440)).toEqual({ points: 21509, weight: 1, span: FIELD_WIDTH });
  });

  it("builds only the part of the field a phone sees, at the same density", () => {
    const span = fieldSpan(390);

    expect(fieldPlan(368_000, 390)).toEqual({ points: Math.round((368_000 * span) / FIELD_WIDTH), weight: 1, span });
    expect(span).toBeLessThan(FIELD_WIDTH);
  });

  it("uses 368,000 jobs without stats", () => {
    expect(fieldPlan(null, 1440)).toEqual({ points: FIELD_FALLBACK_JOBS, weight: 1, span: FIELD_WIDTH });
    expect(fieldPlan(0, 390).points).toBe(Math.round((FIELD_FALLBACK_JOBS * fieldSpan(390)) / FIELD_WIDTH));
  });

  it("draws every job up to the cap on desktop", () => {
    expect(fieldPlan(1_000_000, 1440)).toEqual({ points: FIELD_CAP.desktop, weight: 1, span: FIELD_WIDTH });
  });

  it("past the cap, lets each point stand for more jobs", () => {
    expect(fieldPlan(3_000_000, 1440)).toEqual({ points: 1_000_000, weight: 3, span: FIELD_WIDTH });
    expect(fieldPlan(10_000_000, 1440).weight).toBe(10);
  });

  it("gives a phone above its cap a weight, on the part of the field it builds", () => {
    const span = fieldSpan(390);
    const jobs = 10_000_000;
    const plan = fieldPlan(jobs, 390);

    expect(plan.points).toBe(FIELD_CAP.phone);
    expect(plan.weight).toBeCloseTo((jobs * span) / FIELD_WIDTH / FIELD_CAP.phone, 10);
    expect(plan.weight).toBeGreaterThan(1);
  });

  it("never lets a point stand for less than one job on a small board", () => {
    expect(fieldPlan(30, 390)).toEqual({ points: Math.round((30 * fieldSpan(390)) / FIELD_WIDTH), weight: 1, span: fieldSpan(390) });
    expect(fieldPlan(1, 390)).toEqual({ points: 1, weight: 1, span: fieldSpan(390) });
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

describe("smoothAgeHistogram", () => {
  const weekly = Array.from({ length: 60 }, (_, day) => (day % 7 < 5 ? 10 : 1));

  it("leaves a constant histogram unchanged", () => {
    const smoothed = smoothAgeHistogram(new Array(60).fill(4));

    expect(smoothed).toHaveLength(60);
    smoothed.forEach((value) => expect(value).toBeCloseTo(4, 10));
  });

  it("evens out a weekly pattern: every interior day is within 25% of the mean", () => {
    const smoothed = smoothAgeHistogram(weekly);
    const mean = (5 * 10 + 2 * 1) / 7;

    expect(smoothed).toHaveLength(60);
    smoothed.slice(3, -3).forEach((value) => {
      expect(Math.abs(value - mean) / mean).toBeLessThan(0.25);
    });
  });

  it("averages the days available at the ends", () => {
    const smoothed = smoothAgeHistogram([0, 0, 0, 0, 0, 0, 0, 0, 0, 7]);

    expect(smoothed[0]).toBe(0);
    expect(smoothed[5]).toBe(0);
    expect(smoothed[6]).toBeCloseTo(1, 10);
    expect(smoothed[9]).toBeCloseTo(7 / 4, 10);
  });

  it("handles an empty histogram", () => {
    expect(smoothAgeHistogram([])).toEqual([]);
  });
});

describe("nonIncreasing", () => {
  const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

  it("leaves a non-increasing input unchanged", () => {
    expect(nonIncreasing([5, 5, 3, 0])).toEqual([5, 5, 3, 0]);
  });

  it("pools a rise into its mean", () => {
    expect(nonIncreasing([1, 3])).toEqual([2, 2]);
  });

  it("pools leading zeros with the rise after them", () => {
    expect(nonIncreasing([0, 0, 6])).toEqual([2, 2, 2]);
  });

  it("keeps the total and never rises", () => {
    const values = [4, 1, 6, 2, 2, 9, 0, 3];
    const result = nonIncreasing(values);

    expect(result).toHaveLength(values.length);
    expect(total(result)).toBeCloseTo(total(values), 10);
    result.slice(1).forEach((value, i) => expect(value).toBeLessThanOrEqual(result[i]));
  });

  it("handles an empty input", () => {
    expect(nonIncreasing([])).toEqual([]);
  });
});

describe("buildFieldPoints", () => {
  const startAges = (points: ReturnType<typeof buildFieldPoints>) =>
    Array.from(points.phase, (phase, i) => phase * points.life[i]);

  it("starts each point inside its life, within the ages the histogram reaches", () => {
    const histogram = new Array(60).fill(0);
    histogram[10] = 5;
    histogram[40] = 5;
    const points = buildFieldPoints(2000, histogram);

    // The 7-day smoothing spreads the last spike over days 37 to 43, so no start reaches day 44.
    const ages = startAges(points);
    expect(ages.every((age) => age >= 0 && age < 44)).toBe(true);
    expect(Array.from(points.phase).every((phase) => phase >= 0 && phase < 1)).toBe(true);
    expect(Array.from(points.life).every((life) => life > 0 && life <= 60)).toBe(true);
  });

  it("no longer leaves the weekend days of a weekly histogram nearly empty", () => {
    const weekly = Array.from({ length: 60 }, (_, day) => (day % 7 < 5 ? 10 : 1));
    const ages = startAges(buildFieldPoints(60_000, weekly));
    const perDay = new Array(60).fill(0);
    ages.forEach((age) => (perDay[Math.floor(age)] += 1));
    // Interior days only: the first and last days of the histogram border no neighbours.
    const share = (weekend: boolean) => {
      const days = perDay.map((count, day) => ({ count, day })).filter(({ day }) => day >= 7 && day < 53 && (day % 7 >= 5) === weekend);
      return days.reduce((sum, { count }) => sum + count, 0) / days.length;
    };

    expect(share(true)).toBeGreaterThanOrEqual(0.6 * share(false));
  });

  describe("with the live board's age histogram", () => {
    const live = [
      4338, 9160, 9439, 8909, 8151, 5818, 1415, 3827, 11491, 11069, 7309, 6634, 4473, 1574, 3276, 6202, 5133, 5354, 4919, 2942, 350, 2587, 4900,
      4553, 4828, 4811, 2596, 237, 1879, 4066, 4434, 3457, 4107, 1975, 227, 1365, 3220, 3205, 3073, 3190, 1633, 157, 1338, 2761, 3079, 2875, 2838,
      1406, 165, 1320, 2595, 2696, 2535, 1708, 996, 100, 1007, 2224, 2196, 2340,
    ];
    const stalled = live.map((count, day) => (day < 3 ? 0 : count));

    // Ages as the shader computes them `seconds` after load.
    const agesAt = (points: ReturnType<typeof buildFieldPoints>, seconds: number) =>
      Array.from(points.life, (life, i) => (points.phase[i] * life + seconds * FIELD_LOOK.speed) % life);

    // Points per quarter day of age over the first 3 days.
    const youngBins = (ages: number[]) => {
      const bins = new Array(12).fill(0);
      ages.forEach((age) => {
        if (age < 3) bins[Math.floor(age * 4)] += 1;
      });
      return bins;
    };

    it.each([
      ["the live histogram", live],
      ["the live histogram with its 3 newest days empty", stalled],
    ])("keeps the youngest ages level while it plays, from %s", (_label, histogram) => {
      const points = buildFieldPoints(100_000, histogram);
      const mean = youngBins(agesAt(points, 0)).reduce((sum, count) => sum + count, 0) / 12;

      for (const seconds of [0, 13, 20, 60, 240]) {
        youngBins(agesAt(points, seconds)).forEach((count) => {
          expect(count).toBeGreaterThanOrEqual(0.8 * mean);
          expect(count).toBeLessThanOrEqual(1.2 * mean);
        });
      }
    });

    it("starts with the share of points per 10 days of age the smoothed histogram has", () => {
      const smoothed = smoothAgeHistogram(live);
      const total = smoothed.reduce((sum, count) => sum + count, 0);
      const ages = agesAt(buildFieldPoints(100_000, live), 0);

      for (let bucket = 0; bucket < 6; bucket += 1) {
        const expected = smoothed.slice(bucket * 10, bucket * 10 + 10).reduce((sum, count) => sum + count, 0) / total;
        const actual = ages.filter((age) => age >= bucket * 10 && age < bucket * 10 + 10).length / ages.length;
        expect(Math.abs(actual - expected)).toBeLessThan(0.015);
      }
    });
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

  it("spreads x across the whole field by default and across a span when given one", () => {
    const widest = (points: ReturnType<typeof buildFieldPoints>) => Math.max(...Array.from(points.position, Math.abs));

    expect(widest(buildFieldPoints(2000))).toBeLessThanOrEqual(FIELD_WIDTH / 2);
    expect(widest(buildFieldPoints(2000))).toBeGreaterThan(15);
    expect(widest(buildFieldPoints(2000, undefined, 9.7))).toBeLessThanOrEqual(9.7 / 2);
  });

  it("is the same points for the same seed and span, and different for another seed", () => {
    expect(buildFieldPoints(500, undefined, 9.7, 7)).toEqual(buildFieldPoints(500, undefined, 9.7, 7));
    expect(buildFieldPoints(500, undefined, 9.7, 7).position).not.toEqual(buildFieldPoints(500, undefined, 9.7, 8).position);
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

  it("builds within the span it is given", async () => {
    const points = await buildFieldPointsAsync(1000, undefined, undefined, 9.7);

    expect(Math.max(...Array.from(points.position, Math.abs))).toBeLessThanOrEqual(9.7 / 2);
    expect(points.position).toEqual(buildFieldPoints(1000, undefined, 9.7).position);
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
