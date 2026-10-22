import { useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { getFeed, importBoardJobs } from "@/lib/api/jobs";
import { getJobsErrorCode } from "@/lib/jobs/jobUtils";
import type { BoardImportRequest } from "@/types/jobs.types";
import { revalidateFeeds } from "./useJobsFeed";
import { SEARCH_STATUS_KEY } from "./useSearchStatus";

/** The board's jobs could not come over with a visitor's search (`useBoardImport().failed`). */
export const BOARD_IMPORT_FAILED_MESSAGE = "Could not bring the job board's jobs over. Search to find them.";

export interface UseBoardImportOptions {
  /**
   * Everything it reads has loaded: the search status, the latest search run,
   * the draft, and the board's carry-over (applied).
   */
  ready: boolean;
  /** The user has run a search before (`SearchStatus.hasPreviousSearch`). */
  hasPreviousSearch: boolean;
  /** A search run is queued or running (`useSearchRun().isActive`), as after an F5 during the first search. */
  searchActive: boolean;
  /** The board's search a visitor came with (`useBoardCarryOver().boardSearch`), else null. */
  boardSearch: BoardImportRequest | null;
}

/**
 * Starts the inbox with the public board's jobs, once per mount (`POST
 * feed/board-import`, no AI and nothing charged), so the page is the same
 * list of jobs from the first visit: the board search a visitor came with
 * when it has words or a Location (for any user: the jobs they were looking
 * at join their inbox), else, for a user who never searched and whose inbox
 * is empty, the board's latest jobs (with the filters a visitor came with).
 * Nothing comes over while a search runs: that search keeps All (its results
 * are on their way), and the board's words wait in the search bar. The
 * import is the user's newest search (All shows its jobs, new or not), so
 * the feeds are read again once it ran, and after a board search the status
 * too (the user has searched now). `pending`: the import may still run (not
 * decided yet, or on its way), so an empty list waits instead of asking for
 * a search. `failed`: a visitor's search could not come over (an empty
 * inbox's latest jobs fail quietly; a search started meanwhile, 409
 * SEARCH_IN_PROGRESS, keeps All and is no failure).
 */
export function useBoardImport({ ready, hasPreviousSearch, searchActive, boardSearch }: UseBoardImportOptions) {
  const { mutate } = useSWRConfig();
  const [phase, setPhase] = useState<"waiting" | "running" | "done">("waiting");
  const [failed, setFailed] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (!ready || startedRef.current) return;
    startedRef.current = true;
    const fromBoard = Boolean(boardSearch && ((boardSearch.q?.length ?? 0) > 0 || (boardSearch.where?.length ?? 0) > 0));
    if (searchActive || (!fromBoard && hasPreviousSearch)) {
      setPhase("done");
      return;
    }
    setPhase("running");
    void (async () => {
      try {
        if (!fromBoard) {
          // Only an empty inbox starts with the latest jobs: one job of it is enough to tell.
          const inbox = await getFeed({ view: "all", sort: "found", page: 1, limit: 1 });
          const { saved = 0, applied = 0, hidden = 0 } = inbox.counts ?? {};
          if (inbox.total > 0 || saved + applied + hidden > 0) return;
        }
        await importBoardJobs(boardSearch ?? {});
        await Promise.all([revalidateFeeds(mutate), fromBoard && mutate(SEARCH_STATUS_KEY)]);
      } catch (err) {
        if (fromBoard && getJobsErrorCode(err) !== "SEARCH_IN_PROGRESS") setFailed(true);
      } finally {
        setPhase("done");
      }
    })();
  }, [ready, hasPreviousSearch, searchActive, boardSearch, mutate]);

  return { pending: phase !== "done", failed, dismissFailed: () => setFailed(false) };
}
