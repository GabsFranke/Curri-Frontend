/**
 * Jobs For You API client tests: URLs, path encoding, request bodies and
 * response unwrapping.
 */

import { axiosInstance, publicAxiosInstance } from "../client";
import * as api from "../index";
import {
  JOBS_DASHBOARD_API,
  JOBS_PUBLIC_API,
  buildQueries,
  createSavedSearch,
  deleteSavedSearch,
  estimateMatch,
  getPublicJob,
  getSearchStatus,
  hideJob,
  listSavedJobs,
  listSavedSearches,
  matchJobs,
  saveJob,
  searchJobs,
  searchPublicJobs,
  suggestQueries,
  tailorCv,
  unhideJob,
  unsaveJob,
} from "../jobs";
import type { JobRef } from "@/types/jobs.types";

jest.mock("../client", () => ({
  axiosInstance: {
    get: jest.fn(),
    post: jest.fn(),
    delete: jest.fn(),
  },
  publicAxiosInstance: {
    get: jest.fn(),
  },
}));

const mockGet = axiosInstance.get as jest.Mock;
const mockPost = axiosInstance.post as jest.Mock;
const mockDelete = axiosInstance.delete as jest.Mock;
const mockPublicGet = publicAxiosInstance.get as jest.Mock;

// JSearch ids are base64-like and may contain "/" and "=".
const RAW_ID = "abc/def==";
const ENCODED_ID = "abc%2Fdef%3D%3D";

describe("Jobs API client", () => {
  it("is re-exported from the lib/api barrel", () => {
    expect(api.searchJobs).toBe(searchJobs);
    expect(api.matchJobs).toBe(matchJobs);
    expect(api.tailorCv).toBe(tailorCv);
  });

  it("uses the contract base paths", () => {
    expect(JOBS_DASHBOARD_API).toBe("/api/v1/dashboard/jobs");
    expect(JOBS_PUBLIC_API).toBe("/api/v1/jobs");
  });

  describe("dashboard endpoints", () => {
    it("getSearchStatus GETs search-status and unwraps data", async () => {
      const status = { freeMatchAvailable: true, providers: ["fixture"] };
      mockGet.mockResolvedValue({ data: status });

      await expect(getSearchStatus()).resolves.toEqual(status);
      expect(mockGet).toHaveBeenCalledWith("/api/v1/dashboard/jobs/search-status");
    });

    it("buildQueries POSTs without a body", async () => {
      const built = { queries: ["react"], profileQueries: ["react"], aiQueries: [] };
      mockPost.mockResolvedValue({ data: built });

      await expect(buildQueries()).resolves.toEqual(built);
      expect(mockPost).toHaveBeenCalledWith("/api/v1/dashboard/jobs/queries/build");
    });

    it("suggestQueries sends existingQueries", async () => {
      const suggestions = { suggestions: ["vue"], charge: { free: false, costCents: 0.1, promptTokens: 10, completionTokens: 5 } };
      mockPost.mockResolvedValue({ data: suggestions });

      await expect(suggestQueries(["react"])).resolves.toEqual(suggestions);
      expect(mockPost).toHaveBeenCalledWith("/api/v1/dashboard/jobs/queries/suggest", {
        existingQueries: ["react"],
      });
    });

    it("searchJobs POSTs the request as is", async () => {
      const request = {
        queries: ["react developer"],
        filters: { remote: true, matchTier: "strong" as const },
        sort: "match" as const,
        page: 2,
        limit: 20,
        refresh: true,
      };
      const result = { jobs: [], total: 0, page: 2, limit: 20, hasMore: false, degraded: false, failures: [], matches: {}, searchedAt: "x" };
      mockPost.mockResolvedValue({ data: result });

      await expect(searchJobs(request)).resolves.toEqual(result);
      expect(mockPost).toHaveBeenCalledWith("/api/v1/dashboard/jobs/search", request);
    });

    it("estimateMatch sends only ref fields", async () => {
      const refs = [
        { source: "jsearch", jobId: RAW_ID, title: "extra key" } as JobRef,
      ];
      mockPost.mockResolvedValue({ data: { totalJobs: 1 } });

      await estimateMatch(refs);
      expect(mockPost).toHaveBeenCalledWith("/api/v1/dashboard/jobs/match/estimate", {
        jobs: [{ source: "jsearch", jobId: RAW_ID }],
      });
    });

    it("matchJobs sends refs without expectFree by default", async () => {
      const response = { matches: [], skipped: [], charge: { free: true, costCents: 0, promptTokens: 0, completionTokens: 0, jobsMatched: 0, cachedJobs: 0 } };
      mockPost.mockResolvedValue({ data: response });

      await expect(matchJobs([{ source: "fixture", jobId: "1" }])).resolves.toEqual(response);
      expect(mockPost).toHaveBeenCalledWith("/api/v1/dashboard/jobs/match", {
        jobs: [{ source: "fixture", jobId: "1" }],
      });
    });

    it("matchJobs forwards expectFree", async () => {
      mockPost.mockResolvedValue({ data: {} });

      await matchJobs([{ source: "fixture", jobId: "1" }], { expectFree: true });
      expect(mockPost).toHaveBeenCalledWith("/api/v1/dashboard/jobs/match", {
        jobs: [{ source: "fixture", jobId: "1" }],
        expectFree: true,
      });
    });

    it("propagates API errors without retrying", async () => {
      const error = new Error("402");
      mockPost.mockRejectedValue(error);

      await expect(matchJobs([{ source: "fixture", jobId: "1" }])).rejects.toBe(error);
      expect(mockPost).toHaveBeenCalledTimes(1);
    });

    it("hideJob and unhideJob encode both path segments", async () => {
      mockPost.mockResolvedValue({ data: "" });
      mockDelete.mockResolvedValue({ data: "" });

      await expect(hideJob("jsearch", RAW_ID)).resolves.toBeUndefined();
      await expect(unhideJob("jsearch", RAW_ID)).resolves.toBeUndefined();

      expect(mockPost).toHaveBeenCalledWith(
        `/api/v1/dashboard/jobs/jsearch/${ENCODED_ID}/hide`
      );
      expect(mockDelete).toHaveBeenCalledWith(
        `/api/v1/dashboard/jobs/jsearch/${ENCODED_ID}/hide`
      );
    });

    it("tailorCv POSTs the body to the encoded tailor path", async () => {
      const tailored = { cvId: "cv-1", cvName: "Dev at Acme", created: true, job: { jobTitle: "Dev", companyName: "Acme", jobDescription: "d", jobPostUrl: "u" } };
      mockPost.mockResolvedValue({ data: tailored });

      await expect(tailorCv("jsearch", RAW_ID, { templateId: "t-1" })).resolves.toEqual(tailored);
      expect(mockPost).toHaveBeenCalledWith(
        `/api/v1/dashboard/jobs/jsearch/${ENCODED_ID}/tailor`,
        { templateId: "t-1" }
      );
    });
  });

  describe("saved searches", () => {
    it("lists, creates and deletes", async () => {
      const saved = { id: "s-1", name: "Remote React", queries: ["react"], filters: null, createdAt: "a", updatedAt: "b" };
      mockGet.mockResolvedValue({ data: [saved] });
      mockPost.mockResolvedValue({ data: saved });
      mockDelete.mockResolvedValue({ data: "" });

      await expect(listSavedSearches()).resolves.toEqual([saved]);
      expect(mockGet).toHaveBeenCalledWith("/api/v1/dashboard/jobs/saved-searches");

      const body = { name: "Remote React", queries: ["react"], filters: { remote: true } };
      await expect(createSavedSearch(body)).resolves.toEqual(saved);
      expect(mockPost).toHaveBeenCalledWith("/api/v1/dashboard/jobs/saved-searches", body);

      await expect(deleteSavedSearch("s/1")).resolves.toBeUndefined();
      expect(mockDelete).toHaveBeenCalledWith("/api/v1/dashboard/jobs/saved-searches/s%2F1");
    });
  });

  describe("saved jobs", () => {
    it("lists saved jobs", async () => {
      mockGet.mockResolvedValue({ data: [] });

      await expect(listSavedJobs()).resolves.toEqual([]);
      expect(mockGet).toHaveBeenCalledWith("/api/v1/dashboard/jobs/saved-jobs");
    });

    it("saveJob posts only the ref fields", async () => {
      mockPost.mockResolvedValue({ data: { id: "row-1" } });

      await expect(
        saveJob({ source: "jsearch", jobId: RAW_ID, extra: true } as JobRef)
      ).resolves.toEqual({ id: "row-1" });
      expect(mockPost).toHaveBeenCalledWith("/api/v1/dashboard/jobs/saved-jobs", {
        source: "jsearch",
        jobId: RAW_ID,
      });
    });

    it("unsaveJob encodes both path segments", async () => {
      mockDelete.mockResolvedValue({ data: "" });

      await expect(unsaveJob("jsearch", RAW_ID)).resolves.toBeUndefined();
      expect(mockDelete).toHaveBeenCalledWith(
        `/api/v1/dashboard/jobs/saved-jobs/jsearch/${ENCODED_ID}`
      );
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
});
