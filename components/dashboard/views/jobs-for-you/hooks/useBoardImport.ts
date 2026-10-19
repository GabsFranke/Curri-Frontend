import { useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { getFeed, importBoardJobs } from "@/lib/api/jobs";
import type { BoardImportRequest } from "@/types/jobs.types";
import { revalidateFeeds } from "./useJobsFeed";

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
 * at join their inbox), else, for a user who never searched, has no search
 * running (its results are on their way) and whose inbox is empty, the
 * board's latest jobs (with the filters a visitor came with). The feeds are
 * read again once jobs were added. `pending`: the import may still run (not
 * decided yet, or on its way), so an empty list waits instead of asking for a
 * search. `failed`: a visitor's search could not come over (an empty inbox's
 * latest jobs fail quietly).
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
    if (!fromBoard && (hasPreviousSearch || searchActive)) {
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
        const { added } = await importBoardJobs(boardSearch ?? {});
        if (added > 0) await revalidateFeeds(mutate);
      } catch {
        if (fromBoard) setFailed(true);
      } finally {
        setPhase("done");
      }
    })();
  }, [ready, hasPreviousSearch, searchActive, boardSearch, mutate]);

  return { pending: phase !== "done", failed, dismissFailed: () => setFailed(false) };
}
