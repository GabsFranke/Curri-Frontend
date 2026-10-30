"use client";

import { useCallback } from "react";
import useSWR from "swr";
import { axiosInstance } from "@/lib/api/client";
import { JOBS_DASHBOARD_API } from "@/lib/api/jobs";

/** A saved job that lists a requirement the user does not meet. */
export interface SavedGapJob {
  postingId: string;
  title: string;
  company: string;
}

/** One requirement the user does not meet, over every saved, scored job that lists it. */
export interface SavedGap {
  text: string;
  /** "must" when any saved job lists it as a must-have. */
  kind: "must" | "nice";
  /** How many saved jobs list it unmet. */
  count: number;
  jobs: SavedGapJob[];
}

/** SWR key (and path) of the gaps: `GET /dashboard/jobs/saved/gaps`. */
export const SAVED_GAPS_KEY = `${JOBS_DASHBOARD_API}/saved/gaps`;

const EMPTY: SavedGap[] = [];

/**
 * The requirements of the user's saved jobs their profile does not meet,
 * must-haves first (the server's order), from the stored match scores: a
 * profile save does not change them, scoring a job again does.
 */
export function useSavedGaps() {
  const { data, error, isLoading, mutate } = useSWR<SavedGap[]>(SAVED_GAPS_KEY, async (path: string) => {
    const response = await axiosInstance.get<SavedGap[]>(path);
    return response.data;
  });
  const retry = useCallback(() => void mutate(), [mutate]);
  return { gaps: data ?? EMPTY, error: error as Error | undefined, isLoading, retry };
}
