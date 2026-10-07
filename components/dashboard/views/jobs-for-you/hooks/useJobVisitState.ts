import { useCallback, useEffect, useMemo, useState } from "react";
import { jobKey } from "@/lib/jobs/jobUtils";
import type { JobListing } from "@/types/jobs.types";

/** localStorage keys (spec A3: per-browser convenience state). */
export const SEEN_STORAGE_KEY = "curri.jobs.seen";
export const LAST_VISIT_STORAGE_KEY = "curri.jobs.lastVisitAt";
/** Oldest seen keys are dropped beyond this. */
export const MAX_SEEN_KEYS = 2000;

// Storage can be missing or throw (private mode, blocked site data, SSR):
// every access is guarded and the view works without it.
function readItem(key: string): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable or full: the state lives in memory for this visit.
  }
}

function readSeen(): string[] {
  const raw = readItem(SEEN_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(-MAX_SEEN_KEYS)
      : [];
  } catch {
    return [];
  }
}

function readPreviousVisit(): number | null {
  const raw = readItem(LAST_VISIT_STORAGE_KEY);
  if (!raw) return null;
  const time = Date.parse(raw);
  return Number.isNaN(time) ? null : time;
}

type JobIdentity = Pick<JobListing, "source" | "id">;

/**
 * Seen jobs (dimmed after a click) and "New since last visit".
 * The previous visit time is read once on mount; the current time is written
 * when the view unmounts or the page is hidden.
 */
export function useJobVisitState() {
  const [seen, setSeen] = useState<string[]>(readSeen);
  const [previousVisit] = useState<number | null>(readPreviousVisit);

  useEffect(() => {
    const writeVisit = () => writeItem(LAST_VISIT_STORAGE_KEY, new Date().toISOString());
    window.addEventListener("pagehide", writeVisit);
    return () => {
      window.removeEventListener("pagehide", writeVisit);
      writeVisit();
    };
  }, []);

  const markSeen = useCallback((job: JobIdentity) => {
    const key = jobKey(job);
    setSeen((current) => {
      if (current.includes(key)) return current;
      const next = [...current, key].slice(-MAX_SEEN_KEYS);
      writeItem(SEEN_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const seenKeys = useMemo(() => new Set(seen), [seen]);
  const isSeen = useCallback((job: JobIdentity) => seenKeys.has(jobKey(job)), [seenKeys]);

  const isNew = useCallback(
    (job: Pick<JobListing, "postedDate">) => {
      if (previousVisit === null) return false;
      const posted = Date.parse(job.postedDate);
      return !Number.isNaN(posted) && posted > previousVisit;
    },
    [previousVisit]
  );

  return { markSeen, isSeen, isNew, previousVisit };
}
