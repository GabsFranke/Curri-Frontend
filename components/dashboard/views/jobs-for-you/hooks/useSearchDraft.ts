import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import {
  JOBS_DASHBOARD_API,
  buildQueries,
  getSearchDraft,
  putSearchDraft,
  suggestDraftQueries,
} from "@/lib/api/jobs";
import { normalizeCountryCodes } from "@/lib/jobs/countries";
import { filtersEqual } from "@/lib/jobs/jobFilters";
import { isOutcomeUnknown, queryKey } from "@/lib/jobs/jobUtils";
import { useBillingStore } from "@/store/billingStore";
import type {
  BuildQueriesRequest,
  BuildQueriesResponse,
  FeedSort,
  JobSearchFilters,
  PutSearchDraftRequest,
  SearchDraft,
  SuggestQueriesResponse,
} from "@/types/jobs.types";

/** SWR key of `GET /dashboard/jobs/search-draft`. */
export const SEARCH_DRAFT_KEY = `${JOBS_DASHBOARD_API}/search-draft`;

/** Delay between the last local edit and its autosave PUT. */
export const DRAFT_SAVE_DEBOUNCE_MS = 600;

/** Limits of `PutSearchDraftRequest.queries` (0..10 items, each 2..200 chars). */
export const MAX_QUERIES = 10;
export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 200;

/** Limit of `SearchDraft.locations` (ISO country codes). */
export const MAX_LOCATIONS = 3;

/**
 * What `build` resolves with: the server's answer, and how many of the
 * built queries it added to the draft as it stands now (after any rebase).
 */
export type BuildQueriesOutcome = BuildQueriesResponse & { addedQueries: number };

/** `not-ready`: the draft has not loaded yet, so nothing can be edited. */
export type AddQueryResult =
  | "added"
  | "too-short"
  | "too-long"
  | "duplicate"
  | "limit"
  | "not-ready";

const normalizeQuery = (raw: string) => raw.trim().replace(/\s+/g, " ");

/** Trims, collapses whitespace, drops invalid and case-insensitive duplicates, caps at 10. */
export function normalizeQueries(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const query = normalizeQuery(item);
    const key = queryKey(query);
    if (query.length < MIN_QUERY_LENGTH || query.length > MAX_QUERY_LENGTH || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(query);
    if (result.length === MAX_QUERIES) break;
  }
  return result;
}

/** Same rule as the backend: AI keys survive only for queries still in the draft. */
function keepAiKeys(aiQueryKeys: readonly string[], queries: readonly string[]): string[] {
  const present = new Set(queries.map(queryKey));
  return Array.from(new Set(aiQueryKeys)).filter((key) => present.has(key));
}

/** Same rule as the backend: a reason survives only while its key is still an AI query. */
function keepAiReasons(reasons: Record<string, string> | undefined, aiQueryKeys: readonly string[]): Record<string, string> {
  const ai = new Set(aiQueryKeys);
  return Object.fromEntries(Object.entries(reasons ?? {}).filter(([key]) => ai.has(key)));
}

const toRequest = (draft: SearchDraft): PutSearchDraftRequest => ({
  queries: draft.queries,
  locations: draft.locations,
  filters: draft.filters,
  sort: draft.sort,
});

const NO_QUERIES: string[] = [];
const NO_LOCATIONS: string[] = [];
const NO_REASONS: Record<string, string> = {};

/**
 * The server-side search draft (D7): queries, Location (countries), filters,
 * sort, AI markers and the AI's reasons (server-owned: kept locally only
 * for queries still marked AI, never sent).
 *
 * Edits show at once (optimistic cache write) and are saved with one
 * debounced PUT (`DRAFT_SAVE_DEBOUNCE_MS`). PUTs go out one at a time, and
 * a response is applied only when no newer local edit exists (version
 * counter), so a slow response never overwrites newer chips. A failed save
 * keeps the local draft and is sent again by the next edit or `flush()`.
 * Unsaved edits are also sent on unmount and, as a keepalive request, when
 * the page is hidden or unloads.
 * `flush()` must run before anything that reads the server draft (search,
 * suggest, save); it rejects when the save fails and waits for a `suggest`
 * or `build` request in flight.
 *
 * A draft written from outside (load, `refresh`, a saved search applied
 * through `SEARCH_DRAFT_KEY`) replaces the local one and drops unsaved edits.
 */
export function useSearchDraft() {
  const { data, error, isLoading, mutate } = useSWR<SearchDraft>(
    SEARCH_DRAFT_KEY,
    () => getSearchDraft(),
    // Local edits would be overwritten by a focus refetch; the draft is refreshed explicitly.
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  const [building, setBuilding] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);

  /** The draft as the user sees it (this hook's last write, or the last server copy). */
  const latestRef = useRef<SearchDraft | undefined>(data);
  /** Bumped by every local edit and every outside replacement. */
  const versionRef = useRef(0);
  /** Body of the next PUT (null: nothing unsaved). */
  const pendingRef = useRef<PutSearchDraftRequest | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Tail of the PUT queue; never rejects. */
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  const clearTimer = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  /** Writes a draft into the cache as the current one (no revalidation). */
  const show = useCallback(
    (draft: SearchDraft) => {
      latestRef.current = draft;
      return mutate(draft, { revalidate: false });
    },
    [mutate]
  );

  useEffect(() => {
    if (!data || data === latestRef.current) return;
    // Replaced from outside: the server copy wins over unsaved edits.
    latestRef.current = data;
    versionRef.current += 1;
    pendingRef.current = null;
    clearTimer();
  }, [data]);

  /**
   * Queues the PUT of the unsaved edits; resolves once it is saved, rejects
   * when it fails. `keepalive` lets the PUT outlive the page.
   */
  const save = useCallback((keepalive = false): Promise<void> => {
    clearTimer();
    const task = queueRef.current.then(async () => {
      const body = pendingRef.current;
      if (!body) return;
      pendingRef.current = null;
      const version = versionRef.current;
      try {
        const saved = keepalive ? await putSearchDraft(body, { keepalive }) : await putSearchDraft(body);
        setSaveError(null);
        if (version === versionRef.current) await show(saved);
      } catch (err) {
        // Keep the local draft; the next edit or flush sends it again.
        if (!pendingRef.current && version === versionRef.current) pendingRef.current = body;
        setSaveError(err);
        throw err;
      }
    });
    queueRef.current = task.catch(() => undefined);
    return task;
  }, [show]);

  // Send unsaved edits (debounced or failed) right away when the view goes
  // away: on unmount, and with keepalive when the page is hidden or unloads (F5).
  useEffect(() => {
    const sendNow = () => {
      if (pendingRef.current !== null) save(true).catch(() => undefined);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") sendNow();
    };
    window.addEventListener("pagehide", sendNow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", sendNow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (pendingRef.current !== null) save().catch(() => undefined);
    };
  }, [save]);

  /** Applies a local edit: shows it and schedules the debounced PUT. */
  const edit = useCallback(
    (next: SearchDraft) => {
      versionRef.current += 1;
      pendingRef.current = toRequest(next);
      void show(next);
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        save().catch(() => undefined);
      }, DRAFT_SAVE_DEBOUNCE_MS);
    },
    [show, save]
  );

  const flush = useCallback((): Promise<void> => save(), [save]);

  const setQueries = useCallback(
    (raw: readonly string[]) => {
      const current = latestRef.current;
      if (!current) return;
      const queries = normalizeQueries(raw);
      if (queries.join("\n") === current.queries.join("\n")) return;
      const aiQueryKeys = keepAiKeys(current.aiQueryKeys, queries);
      edit({ ...current, queries, aiQueryKeys, aiQueryReasons: keepAiReasons(current.aiQueryReasons, aiQueryKeys) });
    },
    [edit]
  );

  const addQuery = useCallback(
    (raw: string): AddQueryResult => {
      const current = latestRef.current;
      if (!current) return "not-ready";
      const query = normalizeQuery(raw);
      if (query.length < MIN_QUERY_LENGTH) return "too-short";
      if (query.length > MAX_QUERY_LENGTH) return "too-long";
      if (current.queries.some((item) => queryKey(item) === queryKey(query))) return "duplicate";
      if (current.queries.length >= MAX_QUERIES) return "limit";
      edit({ ...current, queries: [...current.queries, query] });
      return "added";
    },
    [edit]
  );

  const removeQuery = useCallback(
    (query: string) => {
      const current = latestRef.current;
      if (!current) return;
      const key = queryKey(query);
      setQueries(current.queries.filter((item) => queryKey(item) !== key));
    },
    [setQueries]
  );

  /**
   * Sets the Location: valid uppercase ISO codes, deduplicated, at most
   * `MAX_LOCATIONS` (no-op when unchanged). Saved like any other edit.
   */
  const setLocations = useCallback(
    (raw: readonly string[]) => {
      const current = latestRef.current;
      if (!current) return;
      const locations = normalizeCountryCodes(raw, MAX_LOCATIONS);
      if (locations.join(",") === (current.locations ?? NO_LOCATIONS).join(",")) return;
      edit({ ...current, locations });
    },
    [edit]
  );

  /**
   * Mirrors the URL filters and sort into the draft (no-op when unchanged).
   * Filters compare normalized, so a stored legacy shape equal to the URL's
   * is not written again.
   */
  const setFiltersAndSort = useCallback(
    (filters: JobSearchFilters, sort: FeedSort) => {
      const current = latestRef.current;
      if (!current || (filtersEqual(current.filters, filters) && current.sort === sort)) return;
      edit({ ...current, filters, sort });
    },
    [edit]
  );

  /**
   * Billed AI suggestions, appended to the draft server side (never lost on
   * F5). Saves pending edits first so the server counts and dedupes them.
   * When the outcome is unknown (network error, 5xx), the draft and the
   * balance are reloaded first. Every error is rethrown. Never retried.
   *
   * The PUT queue is held while the request runs (debounced saves, `flush()`
   * and the keepalive save of a pagehide wait): a PUT sent meanwhile could
   * reach the server after it appended the suggestions and erase them. Edits
   * made meanwhile are then rebased onto the server draft and sent in one
   * PUT. Residual case: if the page unloads before the request answers, the
   * held keepalive PUT never goes out, so those edits are lost (never the
   * paid suggestions).
   */
  const suggest = useCallback(async (): Promise<SuggestQueriesResponse> => {
    setSuggesting(true);
    try {
      await flush();
      const task = queueRef.current.then(async () => {
        const sentVersion = versionRef.current;
        const sentKeys = new Set((latestRef.current?.queries ?? NO_QUERIES).map(queryKey));
        /** Keeps the local edits and adds what the server added; the held PUT sends them. */
        const rebase = (local: SearchDraft, server: SearchDraft) => {
          const added = server.queries.filter((query) => !sentKeys.has(queryKey(query)));
          const queries = normalizeQueries([...local.queries, ...added]);
          const aiQueryKeys = keepAiKeys([...local.aiQueryKeys, ...server.aiQueryKeys], queries);
          edit({
            ...local,
            queries,
            aiQueryKeys,
            aiQueryReasons: keepAiReasons({ ...local.aiQueryReasons, ...server.aiQueryReasons }, aiQueryKeys),
          });
        };
        try {
          const response = await suggestDraftQueries();
          const local = latestRef.current;
          if (sentVersion === versionRef.current || !local) await show(response.draft);
          else rebase(local, response.draft);
          if (!response.charge.free) void useBillingStore.getState().fetchBalance();
          return response;
        } catch (err) {
          if (isOutcomeUnknown(err)) {
            // The server may have appended (and charged) the suggestions although the
            // response was lost: reload them before the held PUT goes out.
            void useBillingStore.getState().fetchBalance();
            const local = latestRef.current;
            const edited = sentVersion !== versionRef.current;
            const server = await mutate().catch(() => undefined);
            if (edited && local && server) rebase(local, server);
          }
          throw err;
        }
      });
      queueRef.current = task.then(
        () => undefined,
        () => undefined
      );
      return await task;
    } finally {
      setSuggesting(false);
    }
  }, [flush, show, edit, mutate]);

  /**
   * Queries the AI builds from the whole profile: free while the free match
   * is unused or when the cached list still matches the profile, else billed
   * (the balance is refreshed after a paid build, and when the outcome is
   * unknown). `seed` fills an empty draft, `replace` overwrites the queries
   * and keeps filters and sort.
   *
   * Like `suggest`, the PUT queue is held while the request runs, so a PUT of
   * an edit made meanwhile (e.g. choosing a Location) cannot reach the server
   * first and erase the built queries. Edits made meanwhile are then rebased:
   * the local Location, filters and sort are kept; the server's queries and
   * AI marks are taken, and when the queries were edited too, the local ones
   * come first and the built ones follow (those not already there, up to 10
   * searches), so a paid build is never lost. One PUT sends the result. When
   * the outcome is unknown (network error, 5xx), the server draft is
   * reloaded first for the same rebase. Every error is rethrown.
   * Resolves with the response and `addedQueries`: the built queries that
   * are in the draft now and were not there before.
   */
  const build = useCallback(
    async (
      mode: NonNullable<BuildQueriesRequest["mode"]> = "seed"
    ): Promise<BuildQueriesOutcome> => {
      setBuilding(true);
      try {
        await flush();
        const task = queueRef.current.then(async () => {
          const sentVersion = versionRef.current;
          const sent = latestRef.current?.queries ?? NO_QUERIES;
          const sentKeys = new Set(sent.map(queryKey));
          const rebase = (local: SearchDraft, server: SearchDraft) => {
            if (local.queries.join("\n") === sent.join("\n")) {
              edit({
                ...local,
                queries: server.queries,
                aiQueryKeys: server.aiQueryKeys,
                aiQueryReasons: server.aiQueryReasons,
              });
              return;
            }
            // Queries edited meanwhile: they come first, then what the server built that is not there yet
            // (a seed adds to the queries sent; a replace drops them, keeping only the ones added meanwhile).
            const kept = mode === "replace" ? local.queries.filter((query) => !sentKeys.has(queryKey(query))) : local.queries;
            const built = mode === "replace" ? server.queries : server.queries.filter((query) => !sentKeys.has(queryKey(query)));
            const queries = normalizeQueries([...kept, ...built]);
            const aiQueryKeys = keepAiKeys([...local.aiQueryKeys, ...server.aiQueryKeys], queries);
            edit({
              ...local,
              queries,
              aiQueryKeys,
              aiQueryReasons: keepAiReasons({ ...local.aiQueryReasons, ...server.aiQueryReasons }, aiQueryKeys),
            });
          };
          try {
            const response = await buildQueries(mode);
            const local = latestRef.current;
            const before = new Set((local?.queries ?? sent).map(queryKey));
            if (sentVersion === versionRef.current || !local) await show(response.draft);
            else rebase(local, response.draft);
            if (response.charge && !response.charge.free && response.charge.costCents > 0) {
              void useBillingStore.getState().fetchBalance();
            }
            const now = new Set((latestRef.current?.queries ?? NO_QUERIES).map(queryKey));
            const addedQueries = response.built.queries.filter(
              (query) => now.has(queryKey(query)) && !before.has(queryKey(query))
            ).length;
            return { ...response, addedQueries };
          } catch (err) {
            if (isOutcomeUnknown(err)) {
              // A paid build may have been charged although the response was lost.
              void useBillingStore.getState().fetchBalance();
              if (sentVersion !== versionRef.current) {
                // The server may have built the queries although the response was lost.
                const local = latestRef.current;
                const server = await mutate().catch(() => undefined);
                if (local && server) rebase(local, server);
              }
            }
            throw err;
          }
        });
        queueRef.current = task.then(
          () => undefined,
          () => undefined
        );
        return await task;
      } finally {
        setBuilding(false);
      }
    },
    [flush, show, edit, mutate]
  );

  /** Saves pending edits, then reloads the draft (e.g. `providerRequests` after a search run). */
  const refresh = useCallback(async (): Promise<void> => {
    await flush().catch(() => undefined);
    await mutate();
  }, [flush, mutate]);

  const aiKeys = useMemo(() => new Set(data?.aiQueryKeys ?? []), [data?.aiQueryKeys]);
  const isAi = useCallback((query: string) => aiKeys.has(queryKey(query)), [aiKeys]);
  // Older drafts (or backends) may lack the reasons.
  const reasons = data?.aiQueryReasons ?? NO_REASONS;
  /** Why the AI suggested `query`, or null (not an AI query, or no reason given). */
  const reasonOf = useCallback(
    (query: string): string | null => {
      const key = queryKey(query);
      return aiKeys.has(key) ? (reasons[key] ?? null) : null;
    },
    [aiKeys, reasons]
  );

  return {
    draft: data,
    queries: data?.queries ?? NO_QUERIES,
    locations: data?.locations ?? NO_LOCATIONS,
    error: error as unknown,
    isLoading,
    setQueries,
    addQuery,
    removeQuery,
    setLocations,
    setFiltersAndSort,
    flush,
    saveError,
    suggest,
    suggesting,
    build,
    building,
    isAi,
    reasonOf,
    refresh,
  };
}
