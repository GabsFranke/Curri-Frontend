/**
 * Where each job sits on the globe: a land point of its country, or the
 * ring for a job with no place on the map.
 */
import { earthAnchors, earthLand } from "./earth";

/** The board's counts per country, as `BoardStats` carries them. */
export interface GlobeCounts {
  /** Uppercase alpha-2 code to the open jobs there. */
  countries: Record<string, number>;
  /** Open jobs with no place on the map. */
  placeless: number;
}

export interface Placement {
  /** Three values per job: a unit direction (a ring job's is random: where it rises from). */
  dir: Float32Array;
  /** 1 for a job on the ring, else 0. */
  ring: Float32Array;
}

/** Fibonacci lattice size of the Earth's points; the jitter is a share of their spacing. */
const LATTICE = 60000;
const SPACING = Math.sqrt((4 * Math.PI) / LATTICE);
const JITTER = 0.4 * SPACING;
/** A country too small for a lattice point sits on its anchor, with a tighter jitter. */
const ANCHOR_JITTER = 0.3 * SPACING;

/** A small seeded random, so the globe looks the same on every visit. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** The land points of each country (an index into `codes`), built once. */
let landIndex: number[][] | null = null;

function landByCountry(): number[][] {
  if (landIndex) return landIndex;
  const land = earthLand();
  const byCountry: number[][] = land.codes.map(() => []);
  for (let i = 0; i < land.country.length; i += 1) {
    const country = land.country[i];
    if (country < byCountry.length) byCountry[country].push(i);
  }
  landIndex = byCountry;
  return byCountry;
}

/**
 * Places `count` jobs. A job picks a country (or the ring) by the board's
 * counts. It sits at a random land point of its country, with a little
 * jitter along the surface; a country too small for a land point sits on its
 * anchor point, with less jitter. A code with no land and no anchor adds its
 * count to the ring, as does `placeless`. With no jobs at all every job is on
 * the ring.
 * `dir` follows `(cos lat cos lon, sin lat, -cos lat sin lon)`, so a camera
 * on +z sees the map the right way round.
 */
export function placeJobs(count: number, seed: number, counts: GlobeCounts): Placement {
  const land = earthLand();
  const byCountry = landByCountry();
  const anchorOf = earthAnchors();
  const random = seededRandom(seed);

  // Weights: one entry per country with jobs and land (its index), per small country with an anchor
  // (-2 - its place in `anchors`), then the ring (-1).
  const anchors: { lat: number; lon: number }[] = [];
  const ids: number[] = [];
  const cumulative: number[] = [];
  let total = 0;
  const add = (id: number, weight: number) => {
    if (weight <= 0) return;
    total += weight;
    ids.push(id);
    cumulative.push(total);
  };
  let ringWeight = Math.max(0, counts.placeless);
  for (const [code, jobs] of Object.entries(counts.countries)) {
    const index = land.codes.indexOf(code);
    if (index >= 0 && byCountry[index].length > 0) add(index, jobs);
    else if (anchorOf[code]) {
      anchors.push(anchorOf[code]);
      add(-2 - (anchors.length - 1), jobs);
    } else ringWeight += Math.max(0, jobs);
  }
  add(-1, ringWeight);

  const dir = new Float32Array(count * 3);
  const ring = new Float32Array(count);
  for (let job = 0; job < count; job += 1) {
    let onRing = true;
    let candidates: number[] = [];
    let anchor: { lat: number; lon: number } | null = null;
    if (total > 0) {
      // The first entry whose running total passes the target (binary search).
      const target = random() * total;
      let low = 0;
      let high = cumulative.length - 1;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (cumulative[mid] > target) high = mid;
        else low = mid + 1;
      }
      onRing = ids[low] === -1;
      if (ids[low] <= -2) anchor = anchors[-2 - ids[low]];
      else if (!onRing) candidates = byCountry[ids[low]];
    }

    let x: number;
    let y: number;
    let z: number;
    if (onRing) {
      // A random direction on the sphere: where the job rises from.
      const h = 2 * random() - 1;
      const phi = 2 * Math.PI * random();
      const s = Math.sqrt(1 - h * h);
      x = s * Math.cos(phi);
      y = h;
      z = s * Math.sin(phi);
      ring[job] = 1;
    } else {
      const point = anchor ? 0 : candidates[Math.floor(random() * candidates.length)];
      const lat = ((anchor ? anchor.lat : land.lat[point]) * Math.PI) / 180;
      const lon = ((anchor ? anchor.lon : land.lon[point]) * Math.PI) / 180;
      const dx = Math.cos(lat) * Math.cos(lon);
      const dy = Math.sin(lat);
      const dz = -Math.cos(lat) * Math.sin(lon);
      // The tangent plane: t1 = up x d (or x x d at the poles), t2 = d x t1.
      let ux = 0;
      let uy = 1;
      if (Math.abs(dy) > 0.99) {
        ux = 1;
        uy = 0;
      }
      let t1x = uy * dz;
      let t1y = -ux * dz;
      let t1z = ux * dy - uy * dx;
      const t1 = Math.hypot(t1x, t1y, t1z) || 1;
      t1x /= t1;
      t1y /= t1;
      t1z /= t1;
      const t2x = dy * t1z - dz * t1y;
      const t2y = dz * t1x - dx * t1z;
      const t2z = dx * t1y - dy * t1x;
      const angle = 2 * Math.PI * random();
      const radius = (anchor ? ANCHOR_JITTER : JITTER) * Math.sqrt(random());
      const a = radius * Math.cos(angle);
      const b = radius * Math.sin(angle);
      x = dx + t1x * a + t2x * b;
      y = dy + t1y * a + t2y * b;
      z = dz + t1z * a + t2z * b;
      const length = Math.hypot(x, y, z) || 1;
      x /= length;
      y /= length;
      z /= length;
    }
    dir[job * 3] = x;
    dir[job * 3 + 1] = y;
    dir[job * 3 + 2] = z;
  }
  return { dir, ring };
}
