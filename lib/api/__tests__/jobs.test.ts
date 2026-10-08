/**
 * Jobs For You API client tests: URLs, path encoding, query params, request
 * bodies and response unwrapping.
 */

import axios from "axios";
import { axiosInstance, publicAxiosInstance } from "../client";
import * as api from "../index";
import {
  JOBS_DASHBOARD_API,
  JOBS_PUBLIC_API,
  applySavedSearch,
  buildQueries,
  createSavedSearch,
  deleteSavedSearch,
  estimateMatch,
  estimateMatchRun,
  getActiveMatchRun,
  getFeed,
  getLatestSearchRun,
  getMatchRun,
  getPosting,
  getPublicJob,
  getSearchDraft,
  getSearchRun,
  getSearchStatus,
  hideJob,
  hidePosting,
  listSavedJobs,
  listSavedSearches,
  markApplied,
  markSeen,
  matchJobs,
  putSearchDraft,
  saveJob,
  savePosting,
  searchJobs,
  searchPublicJobs,
  startMatchRun,
  startSearchRun,
  suggestDraftQueries,
  suggestQueries,
  tailorCv,
  tailorPosting,
  unhideJob,
  unhidePosting,
  unsaveJob,
  unsavePosting,
} from "../jobs";
import { parseFeedUrlState, toFeedQuery } from "@/lib/jobs/feedUrlState";
import type { FeedQuery, SearchDraft } from "@/types/jobs.types";

jest.mock("../client", () => ({
  axiosInstance: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
  publicAxiosInstance: {
    get: jest.fn(),
  },
}));

const mockGet = axiosInstance.get as jest.Mock;
const mockPost = axiosInstance.post as jest.Mock;
const mockPut = axiosInstance.put as jest.Mock;
const mockDelete = axiosInstance.delete as jest.Mock;
const mockPublicGet = publicAxiosInstance.get as jest.Mock;

const BASE = "/api/v1/dashboard/jobs";
const POSTING_ID = "3f2a9c4e-8b1d-4e6f-9a0b-1c2d3e4f5a6b";
const RUN_ID = "9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a";

// JSearch ids are base64-like and may contain "/" and "=".
const RAW_ID = "abc/def==";
const ENCODED_ID = "abc%2Fdef%3D%3D";

const draft: SearchDraft = {
  queries: ["react developer"],
  filters: { remote: true },
  sort: "found",
  aiQueryKeys: ["react developer"],
  updatedAt: "2026-10-08T10:00:00.000Z",
  providerRequests: 1,
};

/** The `params` object of the last `axiosInstance.get` call. */
const lastParams = () => mockGet.mock.calls[mockGet.mock.calls.length - 1][1].params;

describe("Jobs API client", () => {
  it("is re-exported from the lib/api barrel", () => {
    expect(api.getFeed).toBe(getFeed);
    expect(api.startSearchRun).toBe(startSearchRun);
    expect(api.startMatchRun).toBe(startMatchRun);
    expect(api.tailorPosting).toBe(tailorPosting);
    expect(api.applySavedSearch).toBe(applySavedSearch);
  });

  it("uses the contract base paths", () => {
    expect(JOBS_DASHBOARD_API).toBe(BASE);
    expect(JOBS_PUBLIC_API).toBe("/api/v1/jobs");
  });

  describe("status and feed", () => {
    it("getSearchStatus GETs search-status and unwraps data", async () => {
      const status = { freeMatchAvailable: true, providers: ["fixture"] };
      mockGet.mockResolvedValue({ data: status });

      await expect(getSearchStatus()).resolves.toEqual(status);
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/search-status`);
    });

    it("getFeed sends no params by default", async () => {
      const feed = { items: [], total: 0, page: 1, limit: 20, hasMore: false, counts: { new: 0, saved: 0, applied: 0, hidden: 0 } };
      mockGet.mockResolvedValue({ data: feed });

      await expect(getFeed()).resolves.toEqual(feed);
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/feed`, { params: {} });
    });

    it("getFeed sends only FeedQuery keys and drops empty values", async () => {
      mockGet.mockResolvedValue({ data: {} });

      await getFeed({
        view: "saved",
        sort: "match",
        page: 2,
        limit: 50,
        remote: "false",
        salaryMin: 0,
        sources: "jsearch,fixture",
        matchTier: undefined,
        age: "all",
        tab: "searches",
        job: POSTING_ID,
        filters: { remote: true },
      } as FeedQuery);

      expect(lastParams()).toStrictEqual({
        view: "saved",
        sort: "match",
        page: 2,
        limit: 50,
        remote: "false",
        salaryMin: 0,
        sources: "jsearch,fixture",
        age: "all",
      });

      await getFeed({ sources: "", matchTier: "weak" });
      expect(lastParams()).toStrictEqual({ matchTier: "weak" });
    });

    it("getFeed puts URL state on the wire with comma-joined sources", async () => {
      mockGet.mockResolvedValue({ data: {} });
      const state = parseFeedUrlState(
        new URLSearchParams("view=hidden&page=3&remote=true&sources=jsearch,fixture&tier=strong&job=" + POSTING_ID)
      );

      await getFeed(toFeedQuery(state));

      const [url, config] = mockGet.mock.calls[0];
      expect(config.params).toStrictEqual({
        view: "hidden",
        sort: "found",
        page: 3,
        remote: "true",
        sources: "jsearch,fixture",
        matchTier: "strong",
        age: "all",
      });
      // The real axios serializer keeps the comma list (no `sources[]=`).
      expect(axios.getUri({ url, params: config.params })).toBe(
        `${BASE}/feed?view=hidden&sort=found&page=3&remote=true&sources=jsearch,fixture&matchTier=strong&age=all`
      );
    });

    it("getPosting encodes the id and unwraps the item", async () => {
      const item = { postingId: POSTING_ID, job: { id: "x" } };
      mockGet.mockResolvedValue({ data: { item } });

      await expect(getPosting(POSTING_ID)).resolves.toEqual(item);
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/postings/${POSTING_ID}`);

      await getPosting("a/b");
      expect(mockGet).toHaveBeenLastCalledWith(`${BASE}/postings/a%2Fb`);
    });
  });

  describe("state mutations", () => {
    const stateResponse = { postingId: POSTING_ID, state: { savedAt: "2026-10-08T10:00:00.000Z" } };

    it.each([
      ["markSeen", markSeen, mockPost, "seen"],
      ["savePosting", savePosting, mockPost, "save"],
      ["unsavePosting", unsavePosting, mockDelete, "save"],
      ["hidePosting", hidePosting, mockPost, "hide"],
      ["unhidePosting", unhidePosting, mockDelete, "hide"],
      ["markApplied", markApplied, mockPost, "applied"],
    ] as const)("%s calls postings/:id/%s and returns the state", async (_name, fn, mock, suffix) => {
      mock.mockResolvedValue({ data: stateResponse });

      await expect(fn(POSTING_ID)).resolves.toEqual(stateResponse);
      expect(mock).toHaveBeenCalledWith(`${BASE}/postings/${POSTING_ID}/${suffix}`);
    });

    it("tailorPosting POSTs the body to the tailor path", async () => {
      const tailored = { cvId: "cv-1", cvName: "Dev at Acme", created: false, reused: true, job: { jobTitle: "Dev", companyName: "Acme", jobDescription: "d", jobPostUrl: "u" } };
      mockPost.mockResolvedValue({ data: tailored });

      await expect(
        tailorPosting(POSTING_ID, { templateId: "t-1", forceNew: true })
      ).resolves.toEqual(tailored);
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/postings/${POSTING_ID}/tailor`, {
        templateId: "t-1",
        forceNew: true,
      });
    });
  });

  describe("draft and queries", () => {
    it("getSearchDraft GETs search-draft", async () => {
      mockGet.mockResolvedValue({ data: draft });

      await expect(getSearchDraft()).resolves.toEqual(draft);
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/search-draft`);
    });

    it("putSearchDraft PUTs only the request keys", async () => {
      mockPut.mockResolvedValue({ data: draft });

      await expect(putSearchDraft(draft)).resolves.toEqual(draft);
      expect(mockPut).toHaveBeenCalledWith(`${BASE}/search-draft`, {
        queries: ["react developer"],
        filters: { remote: true },
        sort: "found",
      });

      await putSearchDraft({ queries: [] });
      expect(mockPut.mock.calls[1][1]).toStrictEqual({ queries: [] });
    });

    it("suggestDraftQueries POSTs without a body", async () => {
      const response = { suggestions: ["vue"], charge: { free: false, costCents: 0.1, promptTokens: 10, completionTokens: 5 }, draft };
      mockPost.mockResolvedValue({ data: response });

      await expect(suggestDraftQueries()).resolves.toEqual(response);
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/search-draft/suggest`);
    });

    it("buildQueries sends mode seed by default and replace on request", async () => {
      const response = { built: { queries: ["react"], profileQueries: ["react"], aiQueries: [] }, draft };
      mockPost.mockResolvedValue({ data: response });

      await expect(buildQueries()).resolves.toEqual(response);
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/queries/build`, { mode: "seed" });

      await buildQueries("replace");
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/queries/build`, { mode: "replace" });
    });
  });

  describe("search runs", () => {
    it("startSearchRun sends an empty body by default", async () => {
      const run = { id: RUN_ID, status: "queued" };
      mockPost.mockResolvedValue({ data: run });

      await expect(startSearchRun()).resolves.toEqual(run);
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/search-runs`, {});
    });

    it("startSearchRun sends only the run options", async () => {
      mockPost.mockResolvedValue({ data: {} });

      await startSearchRun({ refresh: true, autoFreeMatch: false, extra: 1 } as Parameters<typeof startSearchRun>[0]);
      expect(mockPost.mock.calls[0][1]).toStrictEqual({ refresh: true, autoFreeMatch: false });
    });

    it("reads the latest run and a run by id", async () => {
      mockGet.mockResolvedValue({ data: { run: null } });

      await expect(getLatestSearchRun()).resolves.toEqual({ run: null });
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/search-runs/latest`);

      mockGet.mockResolvedValue({ data: { id: RUN_ID } });
      await expect(getSearchRun(RUN_ID)).resolves.toEqual({ id: RUN_ID });
      expect(mockGet).toHaveBeenLastCalledWith(`${BASE}/search-runs/${RUN_ID}`);
    });
  });

  describe("match runs", () => {
    it("estimateMatchRun sends the posting ids", async () => {
      mockPost.mockResolvedValue({ data: { totalJobs: 1 } });

      await expect(estimateMatchRun([POSTING_ID])).resolves.toEqual({ totalJobs: 1 });
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/match-runs/estimate`, {
        postingIds: [POSTING_ID],
      });
    });

    it("startMatchRun sends the ids without expectFree by default", async () => {
      const run = { id: RUN_ID, status: "queued", scored: 0 };
      mockPost.mockResolvedValue({ data: run });

      await expect(startMatchRun([POSTING_ID])).resolves.toEqual(run);
      expect(mockPost.mock.calls[0]).toStrictEqual([
        `${BASE}/match-runs`,
        { postingIds: [POSTING_ID] },
      ]);
    });

    it("startMatchRun forwards expectFree", async () => {
      mockPost.mockResolvedValue({ data: {} });

      await startMatchRun([POSTING_ID], { expectFree: true });
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/match-runs`, {
        postingIds: [POSTING_ID],
        expectFree: true,
      });
    });

    it("propagates API errors without retrying", async () => {
      const error = new Error("402");
      mockPost.mockRejectedValue(error);

      await expect(startMatchRun([POSTING_ID])).rejects.toBe(error);
      expect(mockPost).toHaveBeenCalledTimes(1);
    });

    it("reads the active run and a run by id", async () => {
      mockGet.mockResolvedValue({ data: { run: null } });

      await expect(getActiveMatchRun()).resolves.toEqual({ run: null });
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/match-runs/active`);

      mockGet.mockResolvedValue({ data: { id: RUN_ID } });
      await expect(getMatchRun(RUN_ID)).resolves.toEqual({ id: RUN_ID });
      expect(mockGet).toHaveBeenLastCalledWith(`${BASE}/match-runs/${RUN_ID}`);
    });
  });

  describe("saved searches", () => {
    const saved = { id: "s-1", name: "Remote React", queries: ["react"], filters: null, sort: "match", aiQueryKeys: [], createdAt: "a", updatedAt: "b" };

    it("lists and deletes", async () => {
      mockGet.mockResolvedValue({ data: [saved] });
      mockDelete.mockResolvedValue({ data: "" });

      await expect(listSavedSearches()).resolves.toEqual([saved]);
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/saved-searches`);

      await expect(deleteSavedSearch("s/1")).resolves.toBeUndefined();
      expect(mockDelete).toHaveBeenCalledWith(`${BASE}/saved-searches/s%2F1`);
    });

    it("createSavedSearch sends only the name (the server snapshots the draft)", async () => {
      mockPost.mockResolvedValue({ data: saved });

      await expect(
        createSavedSearch({ name: "Remote React", queries: ["react"] } as Parameters<typeof createSavedSearch>[0])
      ).resolves.toEqual(saved);
      expect(mockPost.mock.calls[0]).toStrictEqual([
        `${BASE}/saved-searches`,
        { name: "Remote React" },
      ]);
    });

    it("applySavedSearch POSTs apply and returns the draft", async () => {
      mockPost.mockResolvedValue({ data: draft });

      await expect(applySavedSearch("s-1")).resolves.toEqual(draft);
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/saved-searches/s-1/apply`);
    });
  });

  describe("public endpoints", () => {
    it("searchPublicJobs uses the unauthenticated client with params", async () => {
      const result = { jobs: [], total: 0, page: 1, limit: 20, hasMore: false, degraded: false, providers: ["fixture"] };
      mockPublicGet.mockResolvedValue({ data: result });

      const params = { q: "react", page: 2, remote: false, source: "fixture" };
      await expect(searchPublicJobs(params)).resolves.toEqual(result);
      expect(mockPublicGet).toHaveBeenCalledWith("/api/v1/jobs/search", { params });
      expect(mockGet).not.toHaveBeenCalled();
    });

    it("getPublicJob encodes the path and unwraps the job", async () => {
      const job = { id: RAW_ID, source: "jsearch", title: "Dev" };
      mockPublicGet.mockResolvedValue({ data: { job } });

      await expect(getPublicJob("jsearch", RAW_ID)).resolves.toEqual(job);
      expect(mockPublicGet).toHaveBeenCalledWith(`/api/v1/jobs/jsearch/${ENCODED_ID}`);
    });
  });

  describe("legacy v1 dashboard routes (kept for v1 importers)", () => {
    it("suggestQueries sends existingQueries", async () => {
      mockPost.mockResolvedValue({ data: { suggestions: [] } });

      await suggestQueries(["react"]);
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/queries/suggest`, {
        existingQueries: ["react"],
      });
    });

    it("searchJobs POSTs the request as is", async () => {
      const request = { queries: ["react developer"], sort: "match" as const, page: 2 };
      mockPost.mockResolvedValue({ data: { jobs: [] } });

      await searchJobs(request);
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/search`, request);
    });

    it("estimateMatch and matchJobs send only ref fields", async () => {
      mockPost.mockResolvedValue({ data: {} });
      const refs = [{ source: "jsearch", jobId: RAW_ID, title: "extra key" }];

      await estimateMatch(refs);
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/match/estimate`, {
        jobs: [{ source: "jsearch", jobId: RAW_ID }],
      });

      await matchJobs(refs, { expectFree: true });
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/match`, {
        jobs: [{ source: "jsearch", jobId: RAW_ID }],
        expectFree: true,
      });
    });

    it("hideJob, unhideJob and tailorCv encode both path segments", async () => {
      mockPost.mockResolvedValue({ data: "" });
      mockDelete.mockResolvedValue({ data: "" });

      await expect(hideJob("jsearch", RAW_ID)).resolves.toBeUndefined();
      await expect(unhideJob("jsearch", RAW_ID)).resolves.toBeUndefined();
      await tailorCv("jsearch", RAW_ID, { templateId: "t-1" });

      expect(mockPost).toHaveBeenCalledWith(`${BASE}/jsearch/${ENCODED_ID}/hide`);
      expect(mockDelete).toHaveBeenCalledWith(`${BASE}/jsearch/${ENCODED_ID}/hide`);
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/jsearch/${ENCODED_ID}/tailor`, {
        templateId: "t-1",
      });
    });

    it("lists, saves and unsaves saved jobs", async () => {
      mockGet.mockResolvedValue({ data: [] });
      mockPost.mockResolvedValue({ data: { id: "row-1" } });
      mockDelete.mockResolvedValue({ data: "" });

      await expect(listSavedJobs()).resolves.toEqual([]);
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/saved-jobs`);

      await saveJob({ source: "jsearch", jobId: RAW_ID });
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/saved-jobs`, {
        source: "jsearch",
        jobId: RAW_ID,
      });

      await unsaveJob("jsearch", RAW_ID);
      expect(mockDelete).toHaveBeenCalledWith(`${BASE}/saved-jobs/jsearch/${ENCODED_ID}`);
    });
  });
});
