/**
 * The hero field's points, without three.js (so Jest can test them): one
 * point per open job, its depth its age in days.
 */

/** Points when the board's stats are missing. */
export const FIELD_FALLBACK_JOBS = 368_000;
/** The most points the field draws. */
export const FIELD_MAX_POINTS = 500_000;
/** Under this window width the field draws one point per four jobs. */
export const FIELD_NARROW_WIDTH = 700;
/** Days of age a point lives through at most. */
const MAX_AGE_DAYS = 60;
/** The field's seed, so it looks the same on every visit. */
const SEED = 20261028;
/** Points `buildFieldPointsAsync` builds between yields to the browser (a few milliseconds of work). */
const BUILD_CHUNK = 25_000;

/** The shader's look: point size, alpha, days of age per second, the share that flashes amber. */
export const FIELD_LOOK = { size: 1.05, alpha: 0.36, speed: 1 / 8, highlight: 0.035 } as const;

/** How many points to draw for `jobs` open jobs at `viewportWidth`. */
export function fieldPointCount(jobs: number | null | undefined, viewportWidth: number): number {
  const total = Math.min(jobs && jobs > 0 ? jobs : FIELD_FALLBACK_JOBS, FIELD_MAX_POINTS);
  return viewportWidth < FIELD_NARROW_WIDTH ? Math.max(1, Math.round(total / 4)) : total;
}

export interface FieldPoints {
  /** x across the field, y and z 0 (the shader places them). */
  position: Float32Array;
  /** Each point's lifetime in days. */
  life: Float32Array;
  /** Where in its life the point starts (age / life). */
  phase: Float32Array;
  /** Picks the points that flash amber when new. */
  select: Float32Array;
}

/** A small seeded random, so the field looks the same on every visit. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Running totals of the histogram, or null when it has no jobs. */
function cumulative(histogram: number[] | undefined): number[] | null {
  if (!histogram || histogram.length === 0) return null;
  const sums: number[] = [];
  let sum = 0;
  for (const count of histogram) {
    sum += Math.max(0, count);
    sums.push(sum);
  }
  return sum > 0 ? sums : null;
}

/** The first day whose running total passes `target` (inverse CDF). */
function dayAt(sums: number[], target: number): number {
  let low = 0;
  let high = sums.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sums[middle] > target) high = middle;
    else low = middle + 1;
  }
  return low;
}

/** Builds the points, pausing (yielding) after every `chunk` of them when `chunk` is above 0. */
function* pointsBuilder(count: number, ageHistogram: number[] | undefined, seed: number, chunk: number): Generator<void, FieldPoints> {
  const random = seededRandom(seed);
  const sums = cumulative(ageHistogram);
  const position = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const phase = new Float32Array(count);
  const select = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    position[i * 3] = (random() - 0.5) * 32;
    if (sums) {
      const age = dayAt(sums, random() * sums[sums.length - 1]) + random();
      const lifetime = Math.max(5, age + 1.5 + random() * Math.max(0, MAX_AGE_DAYS - age));
      life[i] = lifetime;
      phase[i] = age / lifetime;
    } else {
      life[i] = 5 + 55 * random();
      phase[i] = random();
    }
    select[i] = random();
    if (chunk > 0 && (i + 1) % chunk === 0) yield;
  }
  return { position, life, phase, select };
}

/**
 * `count` points. With an age histogram (index d = open jobs d days old)
 * each point starts at an age drawn from it, plus a random part of a day,
 * and lives at least that long; without one (or with no jobs in it) ages
 * and lifetimes are uniform, as in the prototype.
 */
export function buildFieldPoints(count: number, ageHistogram?: number[], seed = SEED): FieldPoints {
  const builder = pointsBuilder(count, ageHistogram, seed, 0);
  let step = builder.next();
  while (!step.done) step = builder.next();
  return step.value;
}

/**
 * The same points as `buildFieldPoints`, built a chunk at a time with a
 * yield to the browser between chunks, so half a million points never hold
 * the main thread for long.
 */
export async function buildFieldPointsAsync(count: number, ageHistogram?: number[], seed = SEED): Promise<FieldPoints> {
  const builder = pointsBuilder(count, ageHistogram, seed, BUILD_CHUNK);
  let step = builder.next();
  while (!step.done) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    step = builder.next();
  }
  return step.value;
}
