import useSWR from "swr";
import { getBoardStats } from "@/lib/api/jobs";
import type { BoardStats } from "@/types/jobs.types";

/** SWR key of the board's stats (one for the whole app). */
export const BOARD_STATS_KEY = "job-board-stats";

/** The backend recomputes them every 30 minutes: asked again at most every 5. */
const STATS_DEDUPING_MS = 5 * 60_000;

/**
 * The public board's open jobs and companies (`GET job-board/stats`), for
 * the places the browser renders on its own. Undefined while they load,
 * when the request fails (they are not computed yet, or the backend is
 * down) and for an empty board (no "0 open jobs"): the caller then shows
 * nothing. Not asked again on focus, nor retried after a failure.
 */
export function useBoardStats(): BoardStats | undefined {
  const { data } = useSWR<BoardStats>(BOARD_STATS_KEY, () => getBoardStats(), {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
    dedupingInterval: STATS_DEDUPING_MS,
  });
  return data && data.jobs > 0 ? data : undefined;
}
