import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type {
  DashboardSearchRequest,
  JobListing,
  JobMatchScore,
  JobSearchResponse,
  SavedJob,
} from "@/types/jobs.types";
import { useQueryBuilder, normalizeQueries, MAX_QUERIES } from "../hooks/useQueryBuilder";
import { useJobMatching } from "../hooks/useJobMatching";
import { useJobSearch, jobSearchKey } from "../hooks/useJobSearch";
import {
  useJobVisitState,
  LAST_VISIT_STORAGE_KEY,
  SEEN_STORAGE_KEY,
} from "../hooks/useJobVisitState";
import { useSavedJobs } from "../hooks/useSavedJobs";
import { useSearchStatus } from "../hooks/useSearchStatus";

jest.mock("@/lib/api/jobs");

const mockFetchBalance = jest.fn(() => Promise.resolve());
jest.mock("@/store/billingStore", () => ({
  useBillingStore: { getState: () => ({ fetchBalance: mockFetchBalance }) },
}));

const api = jobsApi as jest.Mocked<typeof jobsApi>;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

const makeJob = (index: number): JobListing => ({
  id: `job-${index}`,
  source: "fixture",
  title: `Engineer ${index}`,
  company: `Company ${index}`,
  description: "Snippet",
  url: `https://example.com/jobs/${index}`,
  location: "Remote",
  postedDate: "2026-10-01T00:00:00.000Z",
});

const makeResponse = (jobs: JobListing[], extra: Partial<JobSearchResponse> = {}): JobSearchResponse => ({
  jobs,
  total: jobs.length,
  page: 1,
  limit: 20,
  hasMore: false,
  degraded: false,
  failures: [],
  matches: {},
  searchedAt: "2026-10-07T00:00:00.000Z",
  ...extra,
});

const makeMatch = (job: JobListing, overall: number): JobMatchScore => ({
  jobId: job.id,
  source: job.source,
  jobTitle: job.title,
  company: job.company,
  overall,
  tier: overall >= 80 ? "strong" : overall >= 60 ? "moderate" : "weak",
  mustHaveSkills: overall,
  niceToHaveSkills: overall,
  experience: overall,
  domain: overall,
  roleFit: overall,
  breakdown: [],
  matchedMustHaveSkills: ["React"],
  missingMustHaveSkills: ["Go"],
  matchedNiceToHaveSkills: [],
  missingNiceToHaveSkills: [],
  fitInsight: "Strong frontend fit.",
  scoredAt: "2026-10-07T00:00:00.000Z",
});

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), {
    statusCode,
    errorData: { statusCode, message },
  });

const insufficientFunds = () =>
  apiError(402, {
    statusCode: 402,
    message: "Insufficient funds",
    error: "InsufficientFunds",
    details: { requiredCents: 1.5, availableCents: 0.5, shortfallCents: 1 },
  });

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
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

describe("useQueryBuilder", () => {
  it("seeds from the last search once, then adds and removes queries", () => {
    const { result, rerender } = renderHook(
      ({ initial }: { initial: string[] | undefined }) => useQueryBuilder(initial),
      { initialProps: { initial: undefined as string[] | undefined } }
    );
    expect(result.current.queries).toEqual([]);

    rerender({ initial: ["React developer", "TypeScript"] });
    expect(result.current.queries).toEqual(["React developer", "TypeScript"]);

    act(() => {
      expect(result.current.addQuery("  Node.js  ")).toBe("added");
    });
    expect(result.current.addQuery("react DEVELOPER")).toBe("duplicate");
    expect(result.current.addQuery("x")).toBe("too-short");
    act(() => result.current.removeQuery("typescript"));
    expect(result.current.queries).toEqual(["React developer", "Node.js"]);

    // A later status refresh does not overwrite the user's edits.
    rerender({ initial: ["Something else"] });
    expect(result.current.queries).toEqual(["React developer", "Node.js"]);
  });

  it("refuses an 11th query", () => {
    const initial = Array.from({ length: MAX_QUERIES }, (_, index) => `query ${index}`);
    const { result } = renderHook(() => useQueryBuilder(initial));
    expect(result.current.addQuery("one more")).toBe("limit");
    expect(result.current.queries).toHaveLength(MAX_QUERIES);
  });

  it("builds queries without touching the local list", async () => {
    api.buildQueries.mockResolvedValueOnce({
      queries: ["Frontend engineer", "React"],
      profileQueries: ["Frontend engineer"],
      aiQueries: ["React"],
    });
    const { result } = renderHook(() => useQueryBuilder(["Existing"]));
    await act(async () => {
      await result.current.build();
    });
    expect(result.current.built?.aiQueries).toEqual(["React"]);
    expect(result.current.queries).toEqual(["Existing"]);
  });

  it("appends billed suggestions and refreshes the balance", async () => {
    api.suggestQueries.mockResolvedValueOnce({
      suggestions: ["Staff engineer", "existing"],
      charge: { free: false, costCents: 0.12, promptTokens: 10, completionTokens: 5 },
    });
    const { result } = renderHook(() => useQueryBuilder(["Existing"]));
    await act(async () => {
      await result.current.suggestMore();
    });
    expect(api.suggestQueries).toHaveBeenCalledWith(["Existing"]);
    expect(result.current.queries).toEqual(["Existing", "Staff engineer"]);
    expect(mockFetchBalance).toHaveBeenCalledTimes(1);
  });

  it("captures a 402 from suggestions", async () => {
    api.suggestQueries.mockRejectedValueOnce(insufficientFunds());
    const { result } = renderHook(() => useQueryBuilder(["Existing"]));
    await act(async () => {
      await expect(result.current.suggestMore()).rejects.toThrow("request failed");
    });
    expect(result.current.insufficientFunds).toEqual({
      requiredCents: 1.5,
      availableCents: 0.5,
      shortfallCents: 1,
    });
    expect(result.current.queries).toEqual(["Existing"]);
  });
});

describe("useJobMatching", () => {
  const refs = [{ source: "fixture", jobId: "job-1" }];

  it("matches once with the options and refreshes the balance", async () => {
    api.matchJobs.mockResolvedValueOnce({
      matches: [],
      skipped: [],
      charge: { free: true, costCents: 0, promptTokens: 0, completionTokens: 0, jobsMatched: 0, cachedJobs: 0 },
    });
    const { result } = renderHook(() => useJobMatching());
    await act(async () => {
      await result.current.match(refs, { expectFree: true });
    });
    expect(api.matchJobs).toHaveBeenCalledTimes(1);
    expect(api.matchJobs).toHaveBeenCalledWith(refs, { expectFree: true });
    expect(mockFetchBalance).toHaveBeenCalledTimes(1);
  });

  it("exposes insufficient funds on 402 and does not retry", async () => {
    api.matchJobs.mockRejectedValueOnce(insufficientFunds());
    const { result } = renderHook(() => useJobMatching());
    await act(async () => {
      await expect(result.current.match(refs)).rejects.toThrow();
    });
    expect(api.matchJobs).toHaveBeenCalledTimes(1);
    expect(result.current.insufficientFunds?.shortfallCents).toBe(1);
    expect(mockFetchBalance).not.toHaveBeenCalled();
  });
});

describe("useJobSearch", () => {
  const request: DashboardSearchRequest = { queries: ["React"], filters: {}, sort: "relevance", page: 1, limit: 20 };

  it("keeps refresh out of the cache key", () => {
    expect(jobSearchKey({ ...request, refresh: true })).toEqual(jobSearchKey(request));
  });

  it("does not search without a request", () => {
    renderHook(() => useJobSearch(null), { wrapper });
    expect(api.searchJobs).not.toHaveBeenCalled();
  });

  it("hides a job optimistically and undo restores it in place", async () => {
    const jobs = [makeJob(1), makeJob(2), makeJob(3)];
    api.searchJobs.mockResolvedValue(makeResponse(jobs));
    api.hideJob.mockResolvedValue(undefined);
    api.unhideJob.mockResolvedValue(undefined);
    const { result } = renderHook(() => useJobSearch(request), { wrapper });
    await waitFor(() => expect(result.current.jobs).toHaveLength(3));

    await act(async () => {
      await result.current.hideJob(jobs[1]);
    });
    expect(api.hideJob).toHaveBeenCalledWith("fixture", "job-2");
    expect(result.current.jobs.map((job) => job.id)).toEqual(["job-1", "job-3"]);
    expect(result.current.data?.total).toBe(2);

    await act(async () => {
      await result.current.undoHide(jobs[1]);
    });
    expect(api.unhideJob).toHaveBeenCalledWith("fixture", "job-2");
    expect(result.current.jobs.map((job) => job.id)).toEqual(["job-1", "job-2", "job-3"]);
    expect(api.searchJobs).toHaveBeenCalledTimes(1);
  });

  it("puts the job back when hiding fails", async () => {
    const jobs = [makeJob(1), makeJob(2)];
    api.searchJobs.mockResolvedValue(makeResponse(jobs));
    api.hideJob.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() => useJobSearch(request), { wrapper });
    await waitFor(() => expect(result.current.jobs).toHaveLength(2));

    await act(async () => {
      await expect(result.current.hideJob(jobs[0])).rejects.toThrow("offline");
    });
    expect(result.current.jobs.map((job) => job.id)).toEqual(["job-1", "job-2"]);
  });

  it("refresh sends one request with refresh: true", async () => {
    api.searchJobs.mockResolvedValueOnce(makeResponse([makeJob(1)]));
    api.searchJobs.mockResolvedValueOnce(makeResponse([makeJob(1), makeJob(2)]));
    const { result } = renderHook(() => useJobSearch(request), { wrapper });
    await waitFor(() => expect(result.current.jobs).toHaveLength(1));

    await act(async () => {
      await result.current.refresh();
    });
    expect(api.searchJobs).toHaveBeenCalledTimes(2);
    expect(api.searchJobs).toHaveBeenLastCalledWith({ ...request, refresh: true });
    expect(result.current.jobs).toHaveLength(2);
  });

  it("merges match results into the page", async () => {
    const job = makeJob(1);
    api.searchJobs.mockResolvedValueOnce(makeResponse([job]));
    const { result } = renderHook(() => useJobSearch(request), { wrapper });
    await waitFor(() => expect(result.current.jobs).toHaveLength(1));

    await act(async () => {
      await result.current.mergeMatches([makeMatch(job, 84)]);
    });
    expect(result.current.matches["fixture:job-1"].overall).toBe(84);
  });

  describe("when the page changes", () => {
    const page2: DashboardSearchRequest = { ...request, page: 2 };
    const ids = (jobs: JobListing[]) => jobs.map((job) => job.id);
    const renderPaged = () =>
      renderHook(({ current }: { current: DashboardSearchRequest }) => useJobSearch(current), {
        wrapper,
        initialProps: { current: request },
      });

    it("returns no data when the new page fails, instead of the previous page", async () => {
      api.searchJobs.mockResolvedValueOnce(makeResponse([makeJob(1)]));
      api.searchJobs.mockRejectedValueOnce(new Error("offline"));
      const { result, rerender } = renderPaged();
      await waitFor(() => expect(ids(result.current.jobs)).toEqual(["job-1"]));

      rerender({ current: page2 });
      await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
      expect(result.current.data).toBeUndefined();
      expect(result.current.jobs).toEqual([]);
      expect(result.current.matches).toEqual({});
    });

    it("writes a refresh into the page it was started on", async () => {
      let resolveRefresh: (response: JobSearchResponse) => void = () => undefined;
      api.searchJobs.mockImplementation((body) => {
        if (body.refresh) {
          return new Promise<JobSearchResponse>((resolve) => {
            resolveRefresh = resolve;
          });
        }
        return Promise.resolve(makeResponse(body.page === 2 ? [makeJob(21)] : [makeJob(1)]));
      });
      const { result, rerender } = renderPaged();
      await waitFor(() => expect(ids(result.current.jobs)).toEqual(["job-1"]));

      let refreshing: Promise<void> = Promise.resolve();
      act(() => {
        refreshing = result.current.refresh();
      });
      rerender({ current: page2 });
      await waitFor(() => expect(ids(result.current.jobs)).toEqual(["job-21"]));

      await act(async () => {
        resolveRefresh(makeResponse([makeJob(1), makeJob(2)]));
        await refreshing;
      });
      expect(ids(result.current.jobs)).toEqual(["job-21"]);

      rerender({ current: request });
      await waitFor(() => expect(ids(result.current.jobs)).toEqual(["job-1", "job-2"]));
      expect(api.searchJobs).toHaveBeenCalledTimes(3);
    });

    it("undo restores the job into the page it was hidden from", async () => {
      api.searchJobs.mockImplementation((body) =>
        Promise.resolve(makeResponse(body.page === 2 ? [makeJob(21)] : [makeJob(1), makeJob(2)]))
      );
      api.hideJob.mockResolvedValue(undefined);
      api.unhideJob.mockResolvedValue(undefined);
      const { result, rerender } = renderPaged();
      await waitFor(() => expect(ids(result.current.jobs)).toEqual(["job-1", "job-2"]));

      await act(async () => {
        await result.current.hideJob(makeJob(1));
      });
      rerender({ current: page2 });
      await waitFor(() => expect(ids(result.current.jobs)).toEqual(["job-21"]));

      await act(async () => {
        await result.current.undoHide(makeJob(1));
      });
      expect(api.unhideJob).toHaveBeenCalledWith("fixture", "job-1");
      expect(ids(result.current.jobs)).toEqual(["job-21"]);

      rerender({ current: request });
      await waitFor(() => expect(ids(result.current.jobs)).toEqual(["job-1", "job-2"]));
      expect(api.searchJobs).toHaveBeenCalledTimes(2);
    });

    it("merges match results into the page they were requested for", async () => {
      const job = makeJob(1);
      api.searchJobs.mockImplementation((body) =>
        Promise.resolve(makeResponse(body.page === 2 ? [makeJob(21)] : [job]))
      );
      const { result, rerender } = renderPaged();
      await waitFor(() => expect(ids(result.current.jobs)).toEqual(["job-1"]));
      const mergeIntoPage1 = result.current.mergeMatches;

      rerender({ current: page2 });
      await waitFor(() => expect(ids(result.current.jobs)).toEqual(["job-21"]));
      await act(async () => {
        await mergeIntoPage1([makeMatch(job, 84)]);
      });
      expect(result.current.matches).toEqual({});

      rerender({ current: request });
      await waitFor(() => expect(result.current.matches["fixture:job-1"]?.overall).toBe(84));
    });
  });
});

describe("useSearchStatus", () => {
  it("loads the status through the jobs API", async () => {
    api.getSearchStatus.mockResolvedValueOnce({
      freeMatchAvailable: true,
      freeMatchUsed: false,
      profileSectionsFilled: 4,
      profileSectionsRequired: 3,
      freeMatchJobLimit: 25,
      paidMatchJobLimit: 50,
      savedSearchesCount: 0,
      savedJobsCount: 0,
      hasPreviousSearch: false,
      lastSearch: null,
      providers: ["fixture"],
    });
    const { result } = renderHook(() => useSearchStatus(), { wrapper });
    await waitFor(() => expect(result.current.status?.freeMatchAvailable).toBe(true));
  });
});

describe("useSavedJobs", () => {
  const job = makeJob(1);
  const saved: SavedJob = {
    id: "saved-1",
    source: job.source,
    jobId: job.id,
    job,
    savedAt: "2026-10-07T00:00:00.000Z",
    match: null,
  };

  it("saves and unsaves through the API", async () => {
    api.listSavedJobs.mockResolvedValue([]);
    api.saveJob.mockResolvedValueOnce(saved);
    api.unsaveJob.mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useSavedJobs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.toggleSave(job, true);
    });
    expect(api.saveJob).toHaveBeenCalledWith({ source: "fixture", jobId: "job-1" });
    expect(result.current.isSaved(job)).toBe(true);

    await act(async () => {
      await result.current.toggleSave(job, false);
    });
    expect(api.unsaveJob).toHaveBeenCalledWith("fixture", "job-1");
    expect(result.current.isSaved(job)).toBe(false);
  });

  it("rolls back and rejects when saving fails", async () => {
    api.listSavedJobs.mockResolvedValue([]);
    api.saveJob.mockRejectedValueOnce(apiError(409, { code: "SAVED_JOBS_LIMIT", message: "limit" }));
    const { result } = renderHook(() => useSavedJobs(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(result.current.toggleSave(job, true)).rejects.toThrow();
    });
    expect(result.current.isSaved(job)).toBe(false);
  });
});

describe("useJobVisitState", () => {
  it("marks jobs seen and persists them", () => {
    const { result } = renderHook(() => useJobVisitState());
    expect(result.current.isSeen(makeJob(1))).toBe(false);
    act(() => result.current.markSeen(makeJob(1)));
    expect(result.current.isSeen(makeJob(1))).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(SEEN_STORAGE_KEY) ?? "[]")).toEqual(["fixture:job-1"]);
  });

  it("flags jobs posted after the previous visit and records this visit on unmount", () => {
    window.localStorage.setItem(LAST_VISIT_STORAGE_KEY, "2026-10-03T00:00:00.000Z");
    window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(["fixture:job-9"]));
    const { result, unmount } = renderHook(() => useJobVisitState());

    expect(result.current.isNew({ postedDate: "2026-10-05T00:00:00.000Z" })).toBe(true);
    expect(result.current.isNew({ postedDate: "2026-10-01T00:00:00.000Z" })).toBe(false);
    expect(result.current.isSeen(makeJob(9))).toBe(true);

    unmount();
    const written = window.localStorage.getItem(LAST_VISIT_STORAGE_KEY) ?? "";
    expect(Date.parse(written)).toBeGreaterThan(Date.parse("2026-10-03T00:00:00.000Z"));
  });

  it("works when storage throws", () => {
    const getItem = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const setItem = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    try {
      const { result, unmount } = renderHook(() => useJobVisitState());
      expect(result.current.isNew({ postedDate: "2026-10-05T00:00:00.000Z" })).toBe(false);
      act(() => result.current.markSeen(makeJob(1)));
      expect(result.current.isSeen(makeJob(1))).toBe(true);
      expect(() => unmount()).not.toThrow();
    } finally {
      getItem.mockRestore();
      setItem.mockRestore();
    }
  });
});
