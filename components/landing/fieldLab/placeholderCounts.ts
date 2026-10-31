/**
 * Counts per country for the lab's globe when the board has no real ones (no
 * backend running): a country gets as many jobs as it has land points, a
 * country too small for a land point gets one, and the ring holds 15% of the
 * jobs. Development only.
 */
import { earthAnchors, earthLand } from "../globe/earth";
import type { GlobeCounts } from "../globe/placeJobs";

/** The share of the jobs with no place on the map. */
const RING_SHARE = 0.15;

let cached: GlobeCounts | null = null;

export function placeholderCounts(): GlobeCounts {
  if (cached) return cached;
  const land = earthLand();
  const countries: Record<string, number> = {};
  for (const country of land.country) {
    const code = land.codes[country];
    if (code) countries[code] = (countries[code] ?? 0) + 1;
  }
  for (const code of Object.keys(earthAnchors())) countries[code] = 1;
  const placed = Object.values(countries).reduce((sum, jobs) => sum + jobs, 0);
  cached = { countries, placeless: Math.round((placed * RING_SHARE) / (1 - RING_SHARE)) };
  return cached;
}
