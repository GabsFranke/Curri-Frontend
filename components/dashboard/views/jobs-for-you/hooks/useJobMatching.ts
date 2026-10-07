import { useCallback, useState } from "react";
import { estimateMatch, matchJobs } from "@/lib/api/jobs";
import { parseInsufficientFunds, type InsufficientFundsInfo } from "@/lib/jobs/jobUtils";
import { useBillingStore } from "@/store/billingStore";
import type { JobRef, MatchEstimate, MatchResponse } from "@/types/jobs.types";

export interface MatchOptions {
  /** Free first match only: the backend rejects with 409 FREE_MATCH_UNAVAILABLE instead of charging. */
  expectFree?: boolean;
}

/**
 * Cost estimate and job scoring. `match` is never retried (a retry could
 * charge twice); errors are rethrown for the caller after a 402 has been
 * captured in `insufficientFunds`.
 */
export function useJobMatching() {
  const [estimating, setEstimating] = useState(false);
  const [matching, setMatching] = useState(false);
  const [insufficientFunds, setInsufficientFunds] = useState<InsufficientFundsInfo | null>(null);

  const estimate = useCallback(async (refs: JobRef[]): Promise<MatchEstimate> => {
    setEstimating(true);
    try {
      return await estimateMatch(refs);
    } finally {
      setEstimating(false);
    }
  }, []);

  const match = useCallback(
    async (refs: JobRef[], options: MatchOptions = {}): Promise<MatchResponse> => {
      setMatching(true);
      setInsufficientFunds(null);
      try {
        const response = await matchJobs(refs, options);
        void useBillingStore.getState().fetchBalance();
        return response;
      } catch (err) {
        setInsufficientFunds(parseInsufficientFunds(err));
        throw err;
      } finally {
        setMatching(false);
      }
    },
    []
  );

  const reset = useCallback(() => setInsufficientFunds(null), []);

  return { estimate, match, estimating, matching, insufficientFunds, reset };
}
