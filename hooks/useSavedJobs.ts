import { useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { SAVED_JOBS_API, listSavedJobs, type SavedJob } from "@/lib/api/applications";
import { unsavePosting } from "@/lib/api/jobs";
import { useSnackbar } from "@/hooks/useSnackbar";
import { revalidateJobMarks } from "@/components/dashboard/views/jobs-for-you/hooks/useJobsFeed";

/**
 * SWR key of the jobs saved in Jobs For You and not applied to yet
 * (`GET /applications/saved-jobs`). Revalidate it with `mutate(SAVED_JOBS_KEY)`
 * after a job is saved, unsaved, hidden or applied to, and after an
 * application made from a posting is added or deleted.
 */
export const SAVED_JOBS_KEY = SAVED_JOBS_API;

const EMPTY: SavedJob[] = [];

/**
 * The saved jobs the Applications board shows in its Saved column.
 * `unsave` takes a job out of the list at once, then removes it from the
 * saved jobs on the server; when that fails it comes back and a snackbar
 * says so (it resolves to false). Either way Jobs For You's view of the
 * job loads again.
 */
export function useSavedJobs() {
  const { showSnackbar } = useSnackbar();
  const t = useTranslations("app.hooks.savedJobs");
  // Read when a removal fails, not a dependency: `unsave` keeps its identity.
  const tRef = useRef(t);
  tRef.current = t;
  const { mutate: mutateCache } = useSWRConfig();
  const { data, error, isLoading, mutate } = useSWR<SavedJob[]>(SAVED_JOBS_KEY, listSavedJobs);
  /** The postings being unsaved: out of the list until the server answers. */
  const [unsaving, setUnsaving] = useState<ReadonlySet<string>>(() => new Set());

  const unsave = useCallback(
    async (job: SavedJob): Promise<boolean> => {
      const { posting_id: postingId } = job;
      setUnsaving((current) => new Set(current).add(postingId));
      try {
        await unsavePosting(postingId);
        void mutate((list) => list?.filter((saved) => saved.posting_id !== postingId), { revalidate: false });
        return true;
      } catch {
        showSnackbar(job.company ? tRef.current("removeFailed", { company: job.company }) : tRef.current("removeFailedUnnamed"), "error");
        return false;
      } finally {
        setUnsaving((current) => {
          const next = new Set(current);
          next.delete(postingId);
          return next;
        });
        revalidateJobMarks(mutateCache, [postingId]);
      }
    },
    [mutate, mutateCache, showSnackbar]
  );

  const savedJobs = useMemo(
    () => (data && unsaving.size > 0 ? data.filter((job) => !unsaving.has(job.posting_id)) : (data ?? EMPTY)),
    [data, unsaving]
  );

  return {
    savedJobs,
    error: error as unknown,
    /** Nothing loaded yet. */
    isLoading,
    unsave,
    refresh: () => mutate(),
  };
}
