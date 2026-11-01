/**
 * The public board's stats (`GET job-board/stats`) as the site shows them:
 * the one check of their shape, shared by the server fetch
 * (`publicJobsServer.ts`, server only) and the browser's `useBoardStats`.
 */
import type { BoardStats } from "@/types/jobs.types";

/** A whole number of at least 0. */
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

/** Days of age the histogram covers: index d counts the open jobs d days old. */
export const AGE_HISTOGRAM_DAYS = 60;

const isAgeHistogram = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length === AGE_HISTOGRAM_DAYS && value.every(isCount);

/** An object of two letter uppercase country codes, each mapped to a whole count of at least 0. */
const isCountryCounts = (value: unknown): value is Record<string, number> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.entries(value).every(([code, count]) => /^[A-Z]{2}$/.test(code) && isCount(count));

/**
 * The stats as the backend sends them, or null for anything else (a
 * missing or non-numeric count, no `computedAt`) and for an empty board,
 * so no place ever says "0 open jobs". A `checkedAt` that is not a string
 * reads as null. `ageHistogram` is kept only when it is exactly 60 whole
 * numbers of at least 0; otherwise it is left out. `countries` is kept only
 * when it maps two letter uppercase codes to whole numbers of at least 0, and
 * `placeless` only when it is a whole number of at least 0.
 */
export function toBoardStats(body: unknown): BoardStats | null {
  if (typeof body !== "object" || body === null) return null;
  const { jobs, companies, checkedAt, computedAt, ageHistogram, countries, placeless } = body as Record<string, unknown>;
  if (!isCount(jobs) || jobs === 0 || !isCount(companies) || typeof computedAt !== "string") return null;
  return {
    jobs,
    companies,
    checkedAt: typeof checkedAt === "string" ? checkedAt : null,
    computedAt,
    ...(isAgeHistogram(ageHistogram) ? { ageHistogram: [...ageHistogram] } : {}),
    ...(isCountryCounts(countries) ? { countries: { ...countries } } : {}),
    ...(isCount(placeless) ? { placeless } : {}),
  };
}
