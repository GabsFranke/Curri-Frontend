import { useCallback, useMemo } from "react";
import useSWR from "swr";
import { JOBS_DASHBOARD_API, listSavedJobs, saveJob, unsaveJob } from "@/lib/api/jobs";
import { jobKey, toJobRef } from "@/lib/jobs/jobUtils";
import type { JobListing, SavedJob } from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/saved-jobs`. */
export const SAVED_JOBS_KEY = `${JOBS_DASHBOARD_API}/saved-jobs`;

const EMPTY: SavedJob[] = [];

/** Bookmarked jobs with optimistic save and unsave (rolled back when the request fails). */
export function useSavedJobs() {
  const { data, error, isLoading, mutate } = useSWR<SavedJob[]>(
    SAVED_JOBS_KEY,
    () => listSavedJobs(),
    { revalidateOnFocus: false }
  );

  const savedJobs = data ?? EMPTY;
  const savedKeys = useMemo(() => new Set(savedJobs.map((item) => jobKey(item))), [savedJobs]);

  const isSaved = useCallback(
    (job: Pick<JobListing, "source" | "id">) => savedKeys.has(jobKey(job)),
    [savedKeys]
  );

  const save = useCallback(
    async (job: JobListing): Promise<void> => {
      const key = jobKey(job);
      const without = (current: SavedJob[] = []) =>
        current.filter((item) => jobKey(item) !== key);
      const placeholder: SavedJob = {
        id: `pending:${key}`,
        source: job.source,
        jobId: job.id,
        job,
        savedAt: new Date().toISOString(),
        match: null,
      };
      await mutate(
        async (current) => {
          const saved = await saveJob(toJobRef(job));
          return [saved, ...without(current)];
        },
        {
          optimisticData: (current) => [placeholder, ...without(current)],
          rollbackOnError: true,
          revalidate: false,
        }
      );
    },
    [mutate]
  );

  const unsave = useCallback(
    async (job: Pick<JobListing, "source" | "id">): Promise<void> => {
      const key = jobKey(job);
      const without = (current: SavedJob[] = []) =>
        current.filter((item) => jobKey(item) !== key);
      await mutate(
        async (current) => {
          await unsaveJob(job.source, job.id);
          return without(current);
        },
        { optimisticData: without, rollbackOnError: true, revalidate: false }
      );
    },
    [mutate]
  );

  /** Signature of `JobCardActionsProps.onToggleSave`. */
  const toggleSave = useCallback(
    (job: JobListing, nextSaved: boolean): Promise<void> =>
      nextSaved ? save(job) : unsave(job),
    [save, unsave]
  );

  return {
    savedJobs,
    error: error as unknown,
    isLoading,
    isSaved,
    save,
    unsave,
    toggleSave,
    refresh: () => mutate(),
  };
}
