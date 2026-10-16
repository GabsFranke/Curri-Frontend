import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CARRY_OVER_FROM, parseBoardSearch } from "@/lib/jobs/boardUrlState";
import { parseFeedUrlState } from "@/lib/jobs/feedUrlState";
import { queryKey } from "@/lib/jobs/jobUtils";
import type { useSearchDraft } from "./useSearchDraft";

export const BOARD_CARRY_OVER_MESSAGE = "Your search from the job board is ready. Press Search to run it.";

/** The keys the board's carry-over path adds to Jobs For You's own. */
const CARRY_OVER_KEYS = ["from", "q", "where"];

type CarryOverDraft = Pick<ReturnType<typeof useSearchDraft>, "draft" | "setQueries" | "setLocations" | "flush">;

/** What the board sent, read at the first render. */
interface Carried {
  q: string[];
  where: string[];
}

const sameWords = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((word, index) => queryKey(word) === queryKey(b[index]));

/**
 * A visitor who signed up (or in) from the public job board lands here with
 * `from=board`, the board's words (`q`), Location (`where`), filters and
 * sort in the URL (`carryOverPath`). Once the draft has loaded, its words
 * become the board's (when it sent any) and its Location too (only when it
 * sent one: an empty Location would refuse the next search), in one draft
 * save that also carries the filters and sort the view mirrors from the URL
 * in the same pass. `from`, `q` and `where` then leave the URL (the filters
 * and sort stay), and a toast says the search is ready, with Undo when the
 * draft had other words. Nothing is run.
 *
 * `active`: the board sent something to fill in. The view then lets the URL
 * win its first seeding and skips the first-visit screen. A `from=board`
 * with nothing to fill in only leaves the URL.
 */
export function useBoardCarryOver(draft: CarryOverDraft) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [carried] = useState((): Carried | "nothing" | null => {
    if (searchParams.get("from") !== CARRY_OVER_FROM) return null;
    const { q, where } = parseBoardSearch(searchParams);
    const { sort, filters } = parseFeedUrlState(searchParams);
    const any = q.length > 0 || where.length > 0 || sort !== "found" || Object.keys(filters).length > 0;
    return any ? { q, where } : "nothing";
  });
  /** The toast is up; with the draft's words from before, which Undo puts back. */
  const [notice, setNotice] = useState<{ previousWords: string[] | null } | null>(null);
  const doneRef = useRef(false);
  const { draft: current, setQueries, setLocations, flush } = draft;
  const loaded = current !== undefined;

  useEffect(() => {
    if (!carried || doneRef.current || (carried !== "nothing" && !loaded)) return;
    doneRef.current = true;
    if (carried !== "nothing" && current) {
      const previousWords = current.queries;
      if (carried.q.length > 0) setQueries(carried.q);
      if (carried.where.length > 0) setLocations(carried.where);
      // One save: it is read when it goes out, after the view mirrored the URL's filters and sort.
      flush().catch(() => undefined);
      const replaced = carried.q.length > 0 && previousWords.length > 0 && !sameWords(previousWords, carried.q);
      setNotice({ previousWords: replaced ? previousWords : null });
    }
    const params = new URLSearchParams(searchParams.toString());
    for (const key of CARRY_OVER_KEYS) params.delete(key);
    // Commas stay readable, as the view writes them.
    const query = params.toString().replace(/%2C/g, ",");
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [carried, loaded, current, setQueries, setLocations, flush, searchParams, pathname, router]);

  const undo = useCallback(() => {
    if (notice?.previousWords) setQueries(notice.previousWords);
    setNotice(null);
  }, [notice, setQueries]);
  const dismiss = useCallback(() => setNotice(null), []);

  return {
    active: carried !== null && carried !== "nothing",
    /** The toast: shown once the draft has the board's search; `undo` when there are words to put back. */
    notice: notice && { message: BOARD_CARRY_OVER_MESSAGE, undo: notice.previousWords ? undo : null },
    dismiss,
  };
}
