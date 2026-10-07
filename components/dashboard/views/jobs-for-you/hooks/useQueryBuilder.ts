import { useCallback, useEffect, useRef, useState } from "react";
import { buildQueries, suggestQueries } from "@/lib/api/jobs";
import { parseInsufficientFunds, type InsufficientFundsInfo } from "@/lib/jobs/jobUtils";
import { useBillingStore } from "@/store/billingStore";
import type { BuiltQueries, SuggestQueriesResponse } from "@/types/jobs.types";

/** Limits of `DashboardSearchRequest.queries` (1..10 items, each 2..200 chars). */
export const MAX_QUERIES = 10;
export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 200;

export type AddQueryResult = "added" | "too-short" | "too-long" | "duplicate" | "limit";

const normalizeQuery = (raw: string) => raw.trim().replace(/\s+/g, " ");
const compareKey = (query: string) => normalizeQuery(query).toLowerCase();

/** Trims, collapses whitespace, drops invalid and case-insensitive duplicates, caps at 10. */
export function normalizeQueries(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const query = normalizeQuery(item);
    const key = query.toLowerCase();
    if (query.length < MIN_QUERY_LENGTH || query.length > MAX_QUERY_LENGTH || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(query);
    if (result.length === MAX_QUERIES) break;
  }
  return result;
}

/**
 * Local list of search queries plus the profile-built queries (free) and
 * "Suggest more" (billed). Seeds itself once from `initialQueries` (the last
 * search) unless queries were already set.
 */
export function useQueryBuilder(initialQueries?: readonly string[] | null) {
  const [queries, setQueriesState] = useState<string[]>(() =>
    normalizeQueries(initialQueries ?? [])
  );
  const seededRef = useRef(Boolean(initialQueries));
  const [built, setBuilt] = useState<BuiltQueries | null>(null);
  const [building, setBuilding] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [insufficientFunds, setInsufficientFunds] = useState<InsufficientFundsInfo | null>(null);

  useEffect(() => {
    if (seededRef.current || !initialQueries) return;
    seededRef.current = true;
    setQueriesState(normalizeQueries(initialQueries));
  }, [initialQueries]);

  const setQueries = useCallback((next: readonly string[]) => {
    seededRef.current = true;
    setQueriesState(normalizeQueries(next));
  }, []);

  const addQuery = useCallback(
    (raw: string): AddQueryResult => {
      const query = normalizeQuery(raw);
      if (query.length < MIN_QUERY_LENGTH) return "too-short";
      if (query.length > MAX_QUERY_LENGTH) return "too-long";
      if (queries.some((item) => compareKey(item) === query.toLowerCase())) return "duplicate";
      if (queries.length >= MAX_QUERIES) return "limit";
      seededRef.current = true;
      setQueriesState([...queries, query]);
      return "added";
    },
    [queries]
  );

  const removeQuery = useCallback((query: string) => {
    seededRef.current = true;
    setQueriesState((current) => current.filter((item) => compareKey(item) !== compareKey(query)));
  }, []);

  /** Profile-built queries (free). Does not change the local list. */
  const build = useCallback(async (): Promise<BuiltQueries> => {
    setBuilding(true);
    try {
      const result = await buildQueries();
      setBuilt(result);
      return result;
    } finally {
      setBuilding(false);
    }
  }, []);

  /**
   * Billed AI suggestions; new ones are appended up to the 10 query limit.
   * A 402 is captured in `insufficientFunds` and rethrown.
   */
  const suggestMore = useCallback(async (): Promise<SuggestQueriesResponse> => {
    setSuggesting(true);
    setInsufficientFunds(null);
    try {
      const response = await suggestQueries(queries);
      seededRef.current = true;
      setQueriesState((current) => normalizeQueries([...current, ...response.suggestions]));
      if (!response.charge.free) void useBillingStore.getState().fetchBalance();
      return response;
    } catch (err) {
      setInsufficientFunds(parseInsufficientFunds(err));
      throw err;
    } finally {
      setSuggesting(false);
    }
  }, [queries]);

  return {
    queries,
    setQueries,
    addQuery,
    removeQuery,
    built,
    build,
    building,
    suggestMore,
    suggesting,
    insufficientFunds,
  };
}
