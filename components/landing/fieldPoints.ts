/**
 * The hero field's points, without three.js (so Jest can test them): one
 * point per open job up to a cap, its depth its age in days (on a curve that
 * stretches the newest days: see `FIELD_LOOK.depthDays`).
 */

/** Points when the board's stats are missing. */
export const FIELD_FALLBACK_JOBS = 368_000;
/** Under this window width the field is on a phone, which gets the lower point cap. */
export const FIELD_NARROW_WIDTH = 700;
/**
 * The most points the field draws on each device class. Past the cap each
 * point stands for more jobs (`FieldPlan.weight`) and is drawn as that many
 * jobs stacked on one spot, so the field keeps getting denser.
 *
 * Measured with the field's shader, median frame (render plus a pixel readback):
 * - RTX 4070 Ti, 1440x900: 368k 0.5ms, 1M 0.7ms, 3M 1.9ms. Phone (390x844 at 2x), 250k: 0.3ms.
 * - SwiftShader (CPU): 368k 33ms, 1M 68ms, 3M 207ms. Phone, 250k: 19ms.
 * - 16 bytes a point: 15MB at 1M, 46MB at 3M. Built in chunks: about 50ms of work at 1M.
 * The GPU draws any of these counts cheaply; the cap bounds memory, the build
 * and software rendering. 3M jobs drawn as 1M weighted points add 88% of the
 * brightness that 3M real points add.
 */
export const FIELD_CAP = { desktop: 1_000_000, phone: 250_000 } as const;
/** The field's seed, so it looks the same on every visit. */
const SEED = 20261028;
/** Points `buildFieldPointsAsync` builds between yields to the browser (a few milliseconds of work). */
const BUILD_CHUNK = 25_000;

/**
 * The shader's look:
 * - `size`, `alpha`: a point's size and opacity;
 * - `speed`: days of age per second;
 * - `highlight`: the share of jobs that flash amber when new;
 * - `tintDays`: days until the amber tint of a young job is gone (full amber at 0);
 * - `tintSize`: the size a young job gains at full tint (size times 1 + `tintSize` x tint);
 * - `tintAlpha`: the opacity a young job reaches at full tint, as a share of full opacity;
 * - `depthDays`: the depth curve's scale, `(1 - exp(-age / depthDays))` over its value at 60 days: the
 *   first `depthDays` days fill about the top third of the field on screen.
 */
export const FIELD_LOOK = {
  size: 1.05,
  alpha: 0.36,
  speed: 1 / 8,
  highlight: 0.035,
  tintDays: 10,
  tintSize: 0.6,
  tintAlpha: 0.6,
  depthDays: 10,
} as const;

/**
 * The field's one scale: a 38 degree vertical view across 660 CSS px (the
 * desktop hero's height). It holds at every canvas size, so a phone shows the
 * middle of the desktop field at the desktop's size.
 */
export const FIELD_VIEW = { fov: 38, height: 660 } as const;
/** The field's full width in world units. */
export const FIELD_WIDTH = 32;
/** Distance from the camera to the field's far end: the camera at z 9.5 and y 2.6, the far edge at z -10.5. */
const FAR_DEPTH = 21;
/** World units added to each side of the visible width: the pointer parallax moves the camera up to 0.45 sideways. */
const PARALLAX_MARGIN = 0.6;
/** Tangent of half the field's view angle. */
const HALF_TAN = Math.tan((FIELD_VIEW.fov / 2) * (Math.PI / 180));

/** The vertical fov, in degrees, that keeps the field's scale on a canvas `canvasHeight` CSS px tall. */
export function fieldFov(canvasHeight: number): number {
  if (canvasHeight <= 0) return FIELD_VIEW.fov;
  return (2 * Math.atan((HALF_TAN * canvasHeight) / FIELD_VIEW.height) * 180) / Math.PI;
}

/**
 * The field's width in world units that a window `viewportWidth` CSS px wide
 * sees at the field's far end at the field's scale, plus the camera parallax,
 * at most the whole field. The canvas spans the full viewport width.
 */
export function fieldSpan(viewportWidth: number): number {
  const unitsPerPx = (FAR_DEPTH * 2 * HALF_TAN) / FIELD_VIEW.height;
  return Math.min(FIELD_WIDTH, 2 * ((viewportWidth / 2) * unitsPerPx + PARALLAX_MARGIN));
}

/**
 * The open jobs the field draws and their ages. In development
 * `NEXT_PUBLIC_DEV_FIELD_JOBS` replaces the board's count, so a small local
 * board shows the field at real scale, with uniform ages as in the prototype:
 * a few dozen local jobs say nothing about how a large board's ages spread.
 * Production never reads it.
 */
export function fieldSource(
  jobs: number | null | undefined,
  ageHistogram?: number[]
): { jobs: number | null | undefined; ageHistogram?: number[] } {
  if (process.env.NODE_ENV === "development") {
    const override = Number(process.env.NEXT_PUBLIC_DEV_FIELD_JOBS);
    if (override > 0) return { jobs: override };
  }
  return { jobs, ageHistogram };
}

export interface FieldPlan {
  /** Points to build and draw. */
  points: number;
  /** Jobs each point stands for: 1 up to the cap. */
  weight: number;
  /** The field's width in world units the points spread across (`fieldSpan`): the part of the field the window sees. */
  span: number;
}

/**
 * The points to draw for `jobs` open jobs at `viewportWidth`, and how many
 * jobs each stands for: one point per job across the full field, and a
 * narrower window builds only the part of the field it sees.
 */
export function fieldPlan(jobs: number | null | undefined, viewportWidth: number): FieldPlan {
  const total = jobs && jobs > 0 ? jobs : FIELD_FALLBACK_JOBS;
  const cap = viewportWidth < FIELD_NARROW_WIDTH ? FIELD_CAP.phone : FIELD_CAP.desktop;
  const span = fieldSpan(viewportWidth);
  const wanted = (total * span) / FIELD_WIDTH;
  return { points: Math.max(1, Math.min(cap, Math.round(wanted))), weight: Math.max(1, wanted / cap), span };
}

export interface FieldPoints {
  /** x across the field, one value a point: the shader places y and z, which read as 0. */
  position: Float32Array;
  /** Each point's lifetime in days. */
  life: Float32Array;
  /** Where in its life the point starts (age / life), uniform in 0 to 1. */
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

/**
 * The histogram with each day replaced by the mean of the 7 days centred on
 * it (fewer at the ends). Employers post on weekdays, so unsmoothed, every
 * weekend leaves an empty strip across the field.
 */
export function smoothAgeHistogram(histogram: number[]): number[] {
  return histogram.map((_, day) => {
    const from = Math.max(0, day - 3);
    const to = Math.min(histogram.length - 1, day + 3);
    let sum = 0;
    for (let i = from; i <= to; i += 1) sum += histogram[i];
    return sum / (to - from + 1);
  });
}

/**
 * The non-increasing sequence closest to `values` (least squares) with the
 * same total, by pooling adjacent violators: each rise is replaced by the mean
 * of the days it spans. Read as an age histogram, it is the share of jobs that
 * reach each age, which can only fall with age.
 */
export function nonIncreasing(values: number[]): number[] {
  const blocks: { sum: number; count: number }[] = [];
  for (const value of values) {
    blocks.push({ sum: value, count: 1 });
    while (blocks.length > 1) {
      const top = blocks[blocks.length - 1];
      const below = blocks[blocks.length - 2];
      if (below.sum * top.count >= top.sum * below.count) break;
      below.sum += top.sum;
      below.count += top.count;
      blocks.pop();
    }
  }
  return blocks.flatMap(({ sum, count }) => new Array<number>(count).fill(sum / count));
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

/**
 * How likely each whole day is to hold a point's lifetime, so that the ages
 * on screen follow `smoothed` at every moment. The jobs whose life ends in day
 * d are those that reach day d and not day d + 1 on the non-increasing
 * envelope of `smoothed`; a point with a longer life is on screen more of the
 * time, so each day's jobs count for the day's mean length, d + 0.5.
 */
function lifetimeWeights(smoothed: number[]): number[] {
  const envelope = [...nonIncreasing(smoothed), 0];
  return smoothed.map((_, day) => (envelope[day] - envelope[day + 1]) * (day + 0.5));
}

/** Builds the points, pausing (yielding) after every `chunk` of them when `chunk` is above 0. */
function* pointsBuilder(
  count: number,
  ageHistogram: number[] | undefined,
  span: number,
  seed: number,
  chunk: number
): Generator<void, FieldPoints> {
  const random = seededRandom(seed);
  const sums = cumulative(ageHistogram && lifetimeWeights(smoothAgeHistogram(ageHistogram)));
  const position = new Float32Array(count);
  const life = new Float32Array(count);
  const phase = new Float32Array(count);
  const select = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    position[i] = (random() - 0.5) * span;
    if (sums) {
      const day = dayAt(sums, random() * sums[sums.length - 1]);
      life[i] = Math.sqrt(day * day + random() * (2 * day + 1));
      phase[i] = random();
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
 * `count` points. With an age histogram (index d = open jobs d days old,
 * smoothed over a week by `smoothAgeHistogram`) each point draws a lifetime
 * and a uniform start in it, such that the ages on screen follow the
 * histogram's envelope (`nonIncreasing`) at every moment, not only at load.
 * A start that is not the loop's steady state leaves a gap below the horizon
 * after load, while the youngest points age away and nothing is reborn.
 * Without a histogram (or with no jobs in it) ages and lifetimes are uniform,
 * as in the prototype. The points spread across `span` world units of the
 * field's width, centred.
 */
export function buildFieldPoints(count: number, ageHistogram?: number[], span = FIELD_WIDTH, seed = SEED): FieldPoints {
  const builder = pointsBuilder(count, ageHistogram, span, seed, 0);
  let step = builder.next();
  while (!step.done) step = builder.next();
  return step.value;
}

/**
 * The same points as `buildFieldPoints`, built a chunk at a time with a
 * yield to the browser between chunks, so half a million points never hold
 * the main thread for long. Aborting `signal` stops the build at the next
 * chunk, and the promise rejects.
 */
export async function buildFieldPointsAsync(
  count: number,
  ageHistogram?: number[],
  signal?: AbortSignal,
  span = FIELD_WIDTH,
  seed = SEED
): Promise<FieldPoints> {
  const builder = pointsBuilder(count, ageHistogram, span, seed, BUILD_CHUNK);
  let step = builder.next();
  while (!step.done) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (signal?.aborted) throw new Error("The field build was cancelled");
    step = builder.next();
  }
  return step.value;
}
