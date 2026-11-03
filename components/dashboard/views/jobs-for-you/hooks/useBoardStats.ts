import useSWR from "swr";
import { getBoardStats } from "@/lib/api/jobs";
import { toBoardStats } from "@/lib/jobs/boardStats";
import type { BoardStats } from "@/types/jobs.types";

/** SWR key of the board's stats (one for the whole app). */
export const BOARD_STATS_KEY = "job-board-stats";

/** The backend recomputes them every 30 minutes: asked again at most every 5. */
const STATS_DEDUPING_MS = 5 * 60_000;

/**
 * The public board's open jobs and companies (`GET job-board/stats`), for
 * the places the browser renders on its own. Undefined while they load,
 * when the request fails (they are not computed yet, or the backend is
 * down), when the answer is not the stats, and for an empty board (no "0
 * open jobs"): the caller then shows nothing. The answer is checked as the
 * server's (`toBoardStats`), so an odd one never reaches the formatting.
 * Not asked again on focus, nor retried after a failure. With `enabled`
 * false nothing is asked (undefined).
 */
export function useBoardStats(enabled = true): BoardStats | undefined {
  const { data } = useSWR<BoardStats | null>(enabled ? BOARD_STATS_KEY : null, async () => toBoardStats(await getBoardStats()), {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
    dedupingInterval: STATS_DEDUPING_MS,
  });
  return data ?? undefined;
}
