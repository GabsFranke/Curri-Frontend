import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type {
  JobSearchFilters,
  PutSearchDraftRequest,
  SearchDraft,
  SuggestQueriesResponse,
} from "@/types/jobs.types";
import {
  DRAFT_SAVE_DEBOUNCE_MS,
  MAX_QUERIES,
  normalizeQueries,
  useSearchDraft,
} from "../hooks/useSearchDraft";
import { useSavedSearches } from "../hooks/useSavedSearches";

jest.mock("@/lib/api/jobs");

const mockFetchBalance = jest.fn(() => Promise.resolve());
jest.mock("@/store/billingStore", () => ({
  useBillingStore: { getState: () => ({ fetchBalance: mockFetchBalance }) },
}));

const api = jobsApi as jest.Mocked<typeof jobsApi>;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

const makeDraft = (overrides: Partial<SearchDraft> = {}): SearchDraft => ({
  queries: [],
  locations: [],
  filters: {},
  sort: "found",
  aiQueryKeys: [],
  aiQueryReasons: {},
  updatedAt: null,
  providerRequests: 0,
  ...overrides,
});

/** A build that charged nothing (the free match unused, the cached list, or no call). */
const NO_CHARGE = null;

/** What the backend returns for a PUT: the body as the new draft. */
const echoPut = async (body: PutSearchDraftRequest): Promise<SearchDraft> =>
  makeDraft({ ...body, updatedAt: "2026-10-08T10:00:00.000Z" });

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

const advance = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

async function renderLoaded(initial: SearchDraft = makeDraft()) {
  api.getSearchDraft.mockResolvedValue(initial);
  const hook = renderHook(() => useSearchDraft(), { wrapper });
  await waitFor(() => expect(hook.result.current.draft).toBeDefined());
  return hook;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  api.putSearchDraft.mockImplementation(echoPut);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("normalizeQueries", () => {
  it("trims, collapses whitespace, drops short and case-insensitive duplicates, caps at 10", () => {
    const many = Array.from({ length: 14 }, (_, index) => `query ${index}`);
    expect(normalizeQueries(["  React   dev ", "react dev", "x", ...many])).toEqual([
      "React dev",
      ...many.slice(0, MAX_QUERIES - 1),
    ]);
  });
});

describe("useSearchDraft", () => {
  it("shows edits at once and saves them with one debounced PUT", async () => {
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));

    act(() => {
      expect(result.current.addQuery("  Node.js ")).toBe("added");
    });
    expect(result.current.addQuery("react")).toBe("duplicate");
    expect(result.current.addQuery("x")).toBe("too-short");
    act(() => result.current.removeQuery("REACT"));
    expect(result.current.queries).toEqual(["Node.js"]);

    await advance(DRAFT_SAVE_DEBOUNCE_MS - 1);
    expect(api.putSearchDraft).not.toHaveBeenCalled();
    await advance(1);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["Node.js"],
      locations: [],
      filters: {},
      sort: "found",
    });
  });

  it("refuses an 11th query and edits before the draft has loaded", async () => {
    const pending = deferred<SearchDraft>();
    api.getSearchDraft.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useSearchDraft(), { wrapper });
    expect(result.current.addQuery("React")).toBe("not-ready");

    const full = Array.from({ length: MAX_QUERIES }, (_, index) => `query ${index}`);
    await act(async () => pending.resolve(makeDraft({ queries: full })));
    expect(result.current.addQuery("one more")).toBe("limit");

    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).not.toHaveBeenCalled();
  });

  it("sends one PUT at a time and ignores a response older than the latest edit", async () => {
    const first = deferred<SearchDraft>();
    const second = deferred<SearchDraft>();
    api.putSearchDraft.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = await renderLoaded();

    act(() => {
      result.current.addQuery("React");
    });
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.addQuery("Node.js");
    });
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    // Queued behind the request in flight, so the server sees the edits in order.
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);

    await act(async () => first.resolve(makeDraft({ queries: ["React"] })));
    expect(result.current.queries).toEqual(["React", "Node.js"]);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
    expect(api.putSearchDraft).toHaveBeenLastCalledWith(
      expect.objectContaining({ queries: ["React", "Node.js"] })
    );

    await act(async () =>
      second.resolve(makeDraft({ queries: ["React", "Node.js"], providerRequests: 2 }))
    );
    expect(result.current.draft?.providerRequests).toBe(2);
  });

  it("flush sends pending edits at once and rejects when the save fails", async () => {
    const { result } = await renderLoaded();
    api.putSearchDraft.mockRejectedValueOnce(apiError(500, "boom"));

    act(() => {
      result.current.addQuery("Go");
    });
    await act(async () => {
      await expect(result.current.flush()).rejects.toThrow("request failed");
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(result.current.queries).toEqual(["Go"]);
    expect(result.current.saveError).not.toBeNull();

    // The failed edit is kept and sent again by the next flush.
    await act(async () => {
      await result.current.flush();
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
    expect(api.putSearchDraft).toHaveBeenLastCalledWith(expect.objectContaining({ queries: ["Go"] }));
    expect(result.current.saveError).toBeNull();

    // Nothing left for the debounce timer.
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
  });

  it("saves the Location with the same debounced PUT: valid uppercase codes, deduplicated, at most 3", async () => {
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));

    act(() => result.current.setLocations(["ar", "XX", "br", "AR", "cl", "uy"]));
    expect(result.current.locations).toEqual(["AR", "BR", "CL"]);
    act(() => {
      result.current.addQuery("Go");
    });

    await advance(DRAFT_SAVE_DEBOUNCE_MS - 1);
    expect(api.putSearchDraft).not.toHaveBeenCalled();
    await advance(1);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["React", "Go"],
      locations: ["AR", "BR", "CL"],
      filters: {},
      sort: "found",
    });

    // The same countries again change nothing.
    act(() => result.current.setLocations(["AR", "BR", "CL"]));
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);

    act(() => result.current.setLocations([]));
    expect(result.current.locations).toEqual([]);
    await act(async () => {
      await result.current.flush();
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
    expect(api.putSearchDraft).toHaveBeenLastCalledWith(expect.objectContaining({ locations: [] }));
  });

  it("flush sends a Location chosen just before a search at once", async () => {
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));

    act(() => result.current.setLocations(["AR"]));
    await act(async () => {
      await result.current.flush();
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["React"], locations: ["AR"] }));
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
  });

  it("mirrors filters and sort, skipping unchanged values", async () => {
    const { result } = await renderLoaded(makeDraft({ queries: ["React"], filters: { remote: true } }));

    act(() => result.current.setFiltersAndSort({ remote: true }, "found"));
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).not.toHaveBeenCalled();

    act(() => result.current.setFiltersAndSort({ remote: true, sources: ["fixture"] }, "match"));
    expect(result.current.draft?.sort).toBe("match");
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["React"],
      locations: [],
      filters: { remote: true, sources: ["fixture"] },
      sort: "match",
    });
  });

  it("does not write back a stored legacy filter shape the URL already shows", async () => {
    const legacy = { matchTier: "strong", employmentTypes: ["PARTTIME", "FULLTIME"] } as JobSearchFilters;
    const { result } = await renderLoaded(makeDraft({ queries: ["React"], filters: legacy }));

    act(() => result.current.setFiltersAndSort({ employmentTypes: ["FULLTIME", "PARTTIME"], matchTiers: ["strong"] }, "found"));
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).not.toHaveBeenCalled();

    act(() => result.current.setFiltersAndSort({ matchTiers: ["strong"] }, "found"));
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledWith({
      queries: ["React"],
      locations: [],
      filters: { matchTiers: ["strong"] },
      sort: "found",
    });
  });

  it("suggest saves pending edits first, shows the server draft with AI marks and refreshes the balance", async () => {
    const response: SuggestQueriesResponse = {
      suggestions: ["Frontend engineer"],
      charge: { free: false, costCents: 0.4, promptTokens: 120, completionTokens: 30 },
      draft: makeDraft({
        queries: ["React", "Node.js", "Frontend engineer"],
        aiQueryKeys: ["frontend engineer"],
        aiQueryReasons: { "frontend engineer": "Your last three roles were frontend work." },
      }),
    };
    api.suggestDraftQueries.mockResolvedValueOnce(response);
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));

    act(() => {
      result.current.addQuery("Node.js");
    });
    await act(async () => {
      await expect(result.current.suggest("remote fintech roles")).resolves.toBe(response);
    });

    // What the user described goes with the request.
    expect(api.suggestDraftQueries).toHaveBeenCalledWith("remote fintech roles");
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft.mock.invocationCallOrder[0]).toBeLessThan(
      api.suggestDraftQueries.mock.invocationCallOrder[0]
    );
    expect(result.current.queries).toEqual(["React", "Node.js", "Frontend engineer"]);
    expect(result.current.isAi("frontend   ENGINEER")).toBe(true);
    expect(result.current.isAi("React")).toBe(false);
    expect(result.current.reasonOf("Frontend engineer")).toBe("Your last three roles were frontend work.");
    expect(result.current.reasonOf("React")).toBeNull();
    expect(mockFetchBalance).toHaveBeenCalledTimes(1);

    // The suggestions are already saved server side: no PUT follows.
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
  });

  it("keeps edits made while suggest runs and saves them with the suggestions", async () => {
    const pending = deferred<SuggestQueriesResponse>();
    api.suggestDraftQueries.mockReturnValueOnce(pending.promise);
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));

    let suggestion: Promise<SuggestQueriesResponse> | undefined;
    await act(async () => {
      suggestion = result.current.suggest();
      await jest.advanceTimersByTimeAsync(0);
    });
    act(() => {
      result.current.addQuery("Go");
    });
    await act(async () => {
      pending.resolve({
        suggestions: ["Platform engineer"],
        charge: { free: false, costCents: 0.2, promptTokens: 10, completionTokens: 5 },
        draft: makeDraft({
          queries: ["React", "Platform engineer"],
          aiQueryKeys: ["platform engineer"],
          aiQueryReasons: { "platform engineer": "You ran the Kubernetes clusters at your last job." },
        }),
      });
      await suggestion;
    });

    expect(result.current.queries).toEqual(["React", "Go", "Platform engineer"]);
    expect(result.current.isAi("Platform engineer")).toBe(true);
    // The rebase keeps the server's reasons with its suggestions.
    expect(result.current.reasonOf("Platform engineer")).toBe("You ran the Kubernetes clusters at your last job.");
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenLastCalledWith(
      expect.objectContaining({ queries: ["React", "Go", "Platform engineer"] })
    );
    // Reasons are the server's: the PUT never carries them.
    expect(api.putSearchDraft.mock.calls.at(-1)?.[0]).not.toHaveProperty("aiQueryReasons");
  });

  it("gives an AI query's reason, forgets it with the query, and never sends reasons", async () => {
    const { result } = await renderLoaded(
      makeDraft({
        queries: ["React", "Go developer"],
        aiQueryKeys: ["go developer"],
        // A reason left for a query no longer marked AI is not shown.
        aiQueryReasons: { "go developer": "You wrote Go services for two years.", react: "Stale." },
      })
    );
    expect(result.current.reasonOf("go DEVELOPER")).toBe("You wrote Go services for two years.");
    expect(result.current.reasonOf("React")).toBeNull();

    act(() => {
      result.current.removeQuery("Go developer");
    });
    expect(result.current.reasonOf("Go developer")).toBeNull();
    expect(result.current.draft?.aiQueryReasons).toEqual({});

    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft.mock.calls[0][0]).not.toHaveProperty("aiQueryReasons");
  });

  it("holds PUTs while suggest runs, then sends one PUT with the suggestions and the edits made meanwhile", async () => {
    const pending = deferred<SuggestQueriesResponse>();
    api.suggestDraftQueries.mockReturnValueOnce(pending.promise);
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));

    let suggestion: Promise<SuggestQueriesResponse> | undefined;
    await act(async () => {
      suggestion = result.current.suggest();
      await jest.advanceTimersByTimeAsync(0);
    });
    act(() => {
      result.current.addQuery("Go");
    });
    let flushed = false;
    void result.current.flush().then(() => {
      flushed = true;
    });
    // The debounce elapses while the request runs: a PUT now could erase the paid suggestions.
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).not.toHaveBeenCalled();
    expect(flushed).toBe(false);

    await act(async () => {
      pending.resolve({
        suggestions: ["Platform engineer"],
        charge: { free: false, costCents: 0.2, promptTokens: 10, completionTokens: 5 },
        draft: makeDraft({ queries: ["React", "Platform engineer"], aiQueryKeys: ["platform engineer"] }),
      });
      await suggestion;
    });
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);

    expect(flushed).toBe(true);
    expect(result.current.queries).toEqual(["React", "Go", "Platform engineer"]);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith(
      expect.objectContaining({ queries: ["React", "Go", "Platform engineer"] })
    );
  });

  it("keeps a Location chosen while suggest runs and sends it with the suggestions in one PUT", async () => {
    const pending = deferred<SuggestQueriesResponse>();
    api.suggestDraftQueries.mockReturnValueOnce(pending.promise);
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));

    let suggestion: Promise<SuggestQueriesResponse> | undefined;
    await act(async () => {
      suggestion = result.current.suggest();
      await jest.advanceTimersByTimeAsync(0);
    });
    act(() => result.current.setLocations(["BR"]));
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).not.toHaveBeenCalled();

    await act(async () => {
      pending.resolve({
        suggestions: ["Platform engineer"],
        charge: { free: true, costCents: 0, promptTokens: 0, completionTokens: 0 },
        // The server draft still has the Location sent before the request.
        draft: makeDraft({ queries: ["React", "Platform engineer"], aiQueryKeys: ["platform engineer"] }),
      });
      await suggestion;
    });
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);

    expect(result.current.locations).toEqual(["BR"]);
    expect(result.current.queries).toEqual(["React", "Platform engineer"]);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith(
      expect.objectContaining({ queries: ["React", "Platform engineer"], locations: ["BR"] })
    );
  });

  it("holds the keepalive PUT of a pagehide until suggest answers", async () => {
    const pending = deferred<SuggestQueriesResponse>();
    api.suggestDraftQueries.mockReturnValueOnce(pending.promise);
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));

    let suggestion: Promise<SuggestQueriesResponse> | undefined;
    await act(async () => {
      suggestion = result.current.suggest();
      await jest.advanceTimersByTimeAsync(0);
    });
    act(() => {
      result.current.addQuery("Go");
    });
    await act(async () => {
      window.dispatchEvent(new Event("pagehide"));
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(api.putSearchDraft).not.toHaveBeenCalled();

    await act(async () => {
      pending.resolve({
        suggestions: ["Platform engineer"],
        charge: { free: true, costCents: 0, promptTokens: 0, completionTokens: 0 },
        draft: makeDraft({ queries: ["React", "Platform engineer"], aiQueryKeys: ["platform engineer"] }),
      });
      await suggestion;
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(api.putSearchDraft).toHaveBeenCalledWith(
      expect.objectContaining({ queries: ["React", "Go", "Platform engineer"] }),
      { keepalive: true }
    );
  });

  it("rethrows a 402 from suggest without refreshing the balance", async () => {
    api.suggestDraftQueries.mockRejectedValueOnce(
      apiError(402, {
        statusCode: 402,
        message: "Insufficient funds",
        details: { requiredCents: 2, availableCents: 0.5, shortfallCents: 1.5 },
      })
    );
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));

    await act(async () => {
      await expect(result.current.suggest()).rejects.toThrow("request failed");
    });
    expect(result.current.queries).toEqual(["React"]);
    expect(mockFetchBalance).not.toHaveBeenCalled();
    // A known answer: nothing was added server side, so the draft is not reloaded.
    expect(api.getSearchDraft).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a network error", Object.assign(new Error("Network Error: No response received"), { statusCode: 503 })],
    ["a 500", apiError(500, "Internal server error")],
    ["an error without a status", new Error("socket hang up")],
  ])("reloads the draft and the balance when %s hides the suggest outcome", async (_label, error) => {
    api.suggestDraftQueries.mockRejectedValueOnce(error);
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));
    // The server appended (and charged) the suggestions before the response was lost.
    api.getSearchDraft.mockResolvedValue(
      makeDraft({ queries: ["React", "Frontend engineer"], aiQueryKeys: ["frontend engineer"] })
    );

    await act(async () => {
      await expect(result.current.suggest()).rejects.toBe(error);
    });
    expect(api.getSearchDraft).toHaveBeenCalledTimes(2);
    expect(result.current.queries).toEqual(["React", "Frontend engineer"]);
    expect(result.current.isAi("Frontend engineer")).toBe(true);
    expect(mockFetchBalance).toHaveBeenCalledTimes(1);

    // The next edit keeps the paid suggestions.
    act(() => {
      result.current.addQuery("Go");
    });
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenLastCalledWith(
      expect.objectContaining({ queries: ["React", "Frontend engineer", "Go"] })
    );
  });

  it("keeps edits made while a suggest with a lost response ran and adds the reloaded suggestions", async () => {
    const pending = deferred<SuggestQueriesResponse>();
    api.suggestDraftQueries.mockReturnValueOnce(pending.promise);
    const { result } = await renderLoaded(makeDraft({ queries: ["React", "Vue"] }));

    let suggestion: Promise<SuggestQueriesResponse> | undefined;
    await act(async () => {
      suggestion = result.current.suggest();
      await jest.advanceTimersByTimeAsync(0);
    });
    act(() => {
      result.current.addQuery("Go");
      result.current.removeQuery("Vue");
    });
    api.getSearchDraft.mockResolvedValue(
      makeDraft({ queries: ["React", "Vue", "Platform engineer"], aiQueryKeys: ["platform engineer"] })
    );
    await act(async () => {
      pending.reject(apiError(502, "Bad gateway"));
      await expect(suggestion).rejects.toThrow("request failed");
    });

    expect(result.current.queries).toEqual(["React", "Go", "Platform engineer"]);
    expect(result.current.isAi("Platform engineer")).toBe(true);
    expect(mockFetchBalance).toHaveBeenCalledTimes(1);
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenLastCalledWith(
      expect.objectContaining({ queries: ["React", "Go", "Platform engineer"] })
    );
  });

  it("does not reload the draft when the pending edits could not be saved before suggest", async () => {
    const { result } = await renderLoaded(makeDraft({ queries: ["React"] }));
    api.putSearchDraft.mockRejectedValueOnce(apiError(500, "boom"));

    act(() => {
      result.current.addQuery("Go");
    });
    await act(async () => {
      await expect(result.current.suggest()).rejects.toThrow("request failed");
    });
    expect(api.suggestDraftQueries).not.toHaveBeenCalled();
    expect(api.getSearchDraft).toHaveBeenCalledTimes(1);
    expect(result.current.queries).toEqual(["React", "Go"]);
    expect(mockFetchBalance).not.toHaveBeenCalled();
  });

  it("build shows the draft returned by the server", async () => {
    api.buildQueries.mockResolvedValueOnce({
      built: { queries: ["React developer"], aiQueries: ["React developer"] },
      charge: NO_CHARGE,
      draft: makeDraft({ queries: ["React developer"], aiQueryKeys: ["react developer"] }),
    });
    const { result } = await renderLoaded();

    await act(async () => {
      await result.current.build("seed");
    });
    expect(api.buildQueries).toHaveBeenCalledWith("seed");
    expect(result.current.queries).toEqual(["React developer"]);
    expect(result.current.isAi("react developer")).toBe(true);
  });

  it("build refreshes the balance after a paid build only, and after a lost answer", async () => {
    api.buildQueries.mockResolvedValueOnce({
      built: { queries: ["React developer"], aiQueries: ["React developer"] },
      charge: NO_CHARGE,
      draft: makeDraft({ queries: ["React developer"], aiQueryKeys: ["react developer"] }),
    });
    const { result } = await renderLoaded();
    await act(async () => {
      await result.current.build("seed");
    });
    expect(mockFetchBalance).not.toHaveBeenCalled();

    api.buildQueries.mockResolvedValueOnce({
      built: { queries: ["Go developer"], aiQueries: ["Go developer"] },
      charge: { free: false, costCents: 3.1, promptTokens: 3200, completionTokens: 500 },
      draft: makeDraft({ queries: ["Go developer"], aiQueryKeys: ["go developer"] }),
    });
    await act(async () => {
      await result.current.build("replace");
    });
    expect(mockFetchBalance).toHaveBeenCalledTimes(1);

    api.buildQueries.mockRejectedValueOnce(apiError(503, "Service unavailable"));
    await act(async () => {
      await expect(result.current.build("replace")).rejects.toBeDefined();
    });
    expect(mockFetchBalance).toHaveBeenCalledTimes(2);
  });

  describe("edits made while build runs", () => {
    const built = (queries: string[], aiQueryKeys: string[] = []) => ({
      built: { queries, aiQueries: queries },
      charge: NO_CHARGE,
      draft: makeDraft({ queries, aiQueryKeys, updatedAt: "2026-10-09T10:00:00.000Z" }),
    });

    /** Starts build("seed") with a pending response; returns its promise and the resolver. */
    async function startBuild(result: { current: ReturnType<typeof useSearchDraft> }) {
      const pending = deferred<Awaited<ReturnType<typeof jobsApi.buildQueries>>>();
      api.buildQueries.mockReturnValueOnce(pending.promise);
      let building: Promise<unknown> | undefined;
      await act(async () => {
        building = result.current.build("seed");
        await jest.advanceTimersByTimeAsync(0);
      });
      return { pending, building: building as Promise<unknown> };
    }

    it("keeps a Location chosen meanwhile, takes the built queries and sends both in one PUT", async () => {
      const { result } = await renderLoaded();
      const { pending, building } = await startBuild(result);

      act(() => result.current.setLocations(["AR"]));
      expect(result.current.locations).toEqual(["AR"]);

      await act(async () => {
        pending.resolve(built(["Frontend engineer", "React developer"], ["react developer"]));
        await building;
      });
      expect(result.current.queries).toEqual(["Frontend engineer", "React developer"]);
      expect(result.current.locations).toEqual(["AR"]);
      expect(result.current.isAi("React developer")).toBe(true);
      expect(api.putSearchDraft).not.toHaveBeenCalled();

      await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
      expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
      expect(api.putSearchDraft).toHaveBeenCalledWith({
        queries: ["Frontend engineer", "React developer"],
        locations: ["AR"],
        filters: {},
        sort: "found",
      });
    });

    it("puts queries added meanwhile first, then the built ones, so a paid build is never lost", async () => {
      const { result } = await renderLoaded();
      const { pending, building } = await startBuild(result);

      act(() => {
        result.current.addQuery("Go developer");
      });
      act(() => result.current.setLocations(["BR"]));

      let outcome: unknown;
      await act(async () => {
        pending.resolve({
          ...built(["Frontend engineer", "go developer"], ["frontend engineer"]),
          charge: { free: false, costCents: 4.2, promptTokens: 3300, completionTokens: 600 },
          draft: {
            ...built(["Frontend engineer", "go developer"]).draft,
            aiQueryKeys: ["frontend engineer", "go developer"],
            aiQueryReasons: { "frontend engineer": "Your title at Acme", "go developer": "Your Go projects" },
          },
        });
        outcome = await building;
      });
      // The typed search first; the built "go developer" is the same search, so only one built search is new.
      expect(result.current.queries).toEqual(["Go developer", "Frontend engineer"]);
      expect(result.current.locations).toEqual(["BR"]);
      // The built search keeps its AI mark and reason (server-owned, so marks follow the server's keys).
      expect(result.current.isAi("Frontend engineer")).toBe(true);
      expect(result.current.reasonOf("Frontend engineer")).toBe("Your title at Acme");
      expect(outcome).toEqual(expect.objectContaining({ addedQueries: 1 }));
      expect(api.putSearchDraft).not.toHaveBeenCalled();

      await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
      expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
      expect(api.putSearchDraft).toHaveBeenCalledWith(
        expect.objectContaining({ queries: ["Go developer", "Frontend engineer"], locations: ["BR"] })
      );
    });

    it("keeps the built searches that fit in the 10 and counts only those", async () => {
      const { result } = await renderLoaded();
      const { pending, building } = await startBuild(result);

      const typed = Array.from({ length: 9 }, (_, index) => `Typed search ${index + 1}`);
      act(() => {
        for (const query of typed) result.current.addQuery(query);
      });

      let outcome: unknown;
      await act(async () => {
        pending.resolve(built(["Frontend engineer", "React developer", "UI engineer"]));
        outcome = await building;
      });

      expect(result.current.queries).toEqual([...typed, "Frontend engineer"]);
      expect(outcome).toEqual(expect.objectContaining({ addedQueries: 1 }));
    });

    it("reloads the server draft when the build response is lost, then sends the Location with its queries", async () => {
      const { result } = await renderLoaded();
      const { pending, building } = await startBuild(result);
      api.getSearchDraft.mockResolvedValue(makeDraft({ queries: ["Frontend engineer"] }));

      act(() => result.current.setLocations(["CL"]));
      await act(async () => {
        pending.reject(apiError(503, "Service unavailable"));
        await expect(building).rejects.toThrow("request failed");
      });
      await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);

      expect(result.current.queries).toEqual(["Frontend engineer"]);
      expect(result.current.locations).toEqual(["CL"]);
      expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
      expect(api.putSearchDraft).toHaveBeenCalledWith(
        expect.objectContaining({ queries: ["Frontend engineer"], locations: ["CL"] })
      );
    });

    it("shows the built draft as is when nothing was edited meanwhile", async () => {
      const { result } = await renderLoaded();
      const { pending, building } = await startBuild(result);

      let outcome: unknown;
      await act(async () => {
        pending.resolve(built(["Frontend engineer"]));
        outcome = await building;
      });
      expect(outcome).toEqual(expect.objectContaining({ addedQueries: 1 }));
      await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);

      expect(result.current.queries).toEqual(["Frontend engineer"]);
      expect(result.current.draft?.updatedAt).toBe("2026-10-09T10:00:00.000Z");
      expect(api.putSearchDraft).not.toHaveBeenCalled();
    });
  });

  it("a saved search applied from outside replaces the local draft after its edits are saved", async () => {
    api.getSearchDraft.mockResolvedValue(makeDraft());
    const applied = makeDraft({ queries: ["Saved query"], sort: "posted" });
    api.applySavedSearch.mockResolvedValueOnce(applied);
    api.listSavedSearches.mockResolvedValue([]);
    const { result } = renderHook(
      () => {
        const draft = useSearchDraft();
        const saved = useSavedSearches({ flush: draft.flush });
        return { draft, saved };
      },
      { wrapper }
    );
    await waitFor(() => expect(result.current.draft.draft).toBeDefined());

    act(() => {
      result.current.draft.addQuery("Unsaved edit");
    });
    await act(async () => {
      await result.current.saved.apply("saved-1");
    });

    expect(api.putSearchDraft.mock.invocationCallOrder[0]).toBeLessThan(
      api.applySavedSearch.mock.invocationCallOrder[0]
    );
    expect(result.current.draft.queries).toEqual(["Saved query"]);
    expect(result.current.draft.draft?.sort).toBe("posted");
    await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
  });

  it("sends pending edits when it unmounts", async () => {
    const { result, unmount } = await renderLoaded();
    act(() => {
      result.current.addQuery("Rust");
    });
    unmount();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["Rust"] }));
  });

  it("sends an edit whose save failed again when it unmounts", async () => {
    const { result, unmount } = await renderLoaded();
    api.putSearchDraft.mockRejectedValueOnce(apiError(500, "boom"));
    act(() => {
      result.current.addQuery("Rust");
    });
    await advance(DRAFT_SAVE_DEBOUNCE_MS);
    expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    expect(result.current.saveError).not.toBeNull();

    unmount();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
    expect(api.putSearchDraft).toHaveBeenLastCalledWith(expect.objectContaining({ queries: ["Rust"] }));
  });

  describe("when the page goes away", () => {
    afterEach(() => {
      // Back to jsdom's own getter on Document.prototype.
      delete (document as { visibilityState?: DocumentVisibilityState }).visibilityState;
    });

    it("sends pending edits with keepalive when the page is hidden, before the debounce", async () => {
      const { result } = await renderLoaded();
      act(() => {
        result.current.addQuery("Rust");
      });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      await act(async () => {
        document.dispatchEvent(new Event("visibilitychange"));
        await jest.advanceTimersByTimeAsync(0);
      });
      expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
      expect(api.putSearchDraft).toHaveBeenCalledWith(expect.objectContaining({ queries: ["Rust"] }), {
        keepalive: true,
      });

      // Nothing left for the debounce timer.
      await advance(DRAFT_SAVE_DEBOUNCE_MS * 2);
      expect(api.putSearchDraft).toHaveBeenCalledTimes(1);
    });

    it("sends an edit whose save failed again with keepalive on pagehide (F5)", async () => {
      const { result } = await renderLoaded();
      api.putSearchDraft.mockRejectedValueOnce(apiError(500, "boom"));
      act(() => {
        result.current.addQuery("Rust");
      });
      await advance(DRAFT_SAVE_DEBOUNCE_MS);
      expect(api.putSearchDraft).toHaveBeenCalledTimes(1);

      await act(async () => {
        window.dispatchEvent(new Event("pagehide"));
        await jest.advanceTimersByTimeAsync(0);
      });
      expect(api.putSearchDraft).toHaveBeenCalledTimes(2);
      expect(api.putSearchDraft).toHaveBeenLastCalledWith(expect.objectContaining({ queries: ["Rust"] }), {
        keepalive: true,
      });
    });

    it("sends nothing when there is nothing unsaved", async () => {
      await renderLoaded();
      await act(async () => {
        window.dispatchEvent(new Event("pagehide"));
        await jest.advanceTimersByTimeAsync(0);
      });
      expect(api.putSearchDraft).not.toHaveBeenCalled();
    });
  });
});
