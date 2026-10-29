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

/**
 * The stats as the backend sends them, or null for anything else (a
 * missing or non-numeric count, no `computedAt`) and for an empty board,
 * so no place ever says "0 open jobs". A `checkedAt` that is not a string
 * reads as null. `ageHistogram` is kept only when it is exactly 60 whole
 * numbers of at least 0; otherwise it is left out.
 */
export function toBoardStats(body: unknown): BoardStats | null {
  if (typeof body !== "object" || body === null) return null;
  const { jobs, companies, checkedAt, computedAt, ageHistogram } = body as Record<string, unknown>;
  if (!isCount(jobs) || jobs === 0 || !isCount(companies) || typeof computedAt !== "string") return null;
  return {
    jobs,
    companies,
    checkedAt: typeof checkedAt === "string" ? checkedAt : null,
    computedAt,
    ...(isAgeHistogram(ageHistogram) ? { ageHistogram: [...ageHistogram] } : {}),
  };
}
