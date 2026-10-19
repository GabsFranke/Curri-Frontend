/**
 * The public board's stats (`GET job-board/stats`) as the site shows them:
 * the one check of their shape, shared by the server fetch
 * (`publicJobsServer.ts`, server only) and the browser's `useBoardStats`.
 */
import type { BoardStats } from "@/types/jobs.types";

/** A whole number of at least 0. */
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

/**
 * The stats as the backend sends them, or null for anything else (a
 * missing or non-numeric count, no `computedAt`) and for an empty board,
 * so no place ever says "0 open jobs". A `checkedAt` that is not a string
 * reads as null.
 */
export function toBoardStats(body: unknown): BoardStats | null {
  if (typeof body !== "object" || body === null) return null;
  const { jobs, companies, checkedAt, computedAt } = body as Record<string, unknown>;
  if (!isCount(jobs) || jobs === 0 || !isCount(companies) || typeof computedAt !== "string") return null;
  return { jobs, companies, checkedAt: typeof checkedAt === "string" ? checkedAt : null, computedAt };
}
