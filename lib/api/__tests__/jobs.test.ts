/**
 * Jobs For You API client tests: URLs, path encoding, query params, request
 * bodies and response unwrapping.
 */

import { axiosInstance, publicAxiosInstance } from "../client";
import * as api from "../index";
import {
  JOBS_DASHBOARD_API,
  JOBS_PUBLIC_API,
  applySavedSearch,
  buildQueries,
  cancelMatchRun,
  createSavedSearch,
  deleteSavedSearch,
  estimateMatchRun,
  getActiveMatchRun,
  getBoardFeed,
  getBoardFeedFacets,
  getBoardPosting,
  getBoardSalaryOptions,
  getFeed,
  getFeedFacets,
  getLatestSearchRun,
  getMatchRun,
  deletePostingDescription,
  getPosting,
  getPublicJob,
  getSalaryOptions,
  getScoreSettings,
  getSearchDraft,
  getSearchRun,
  getSearchStatus,
  hidePosting,
  importBoardJobs,
  listSavedSearches,
  markApplied,
  markSeen,
  putPostingDescription,
  putScoreSettings,
  SCORE_SETTINGS_TIMEOUT_MS,
  putSearchDraft,
  savePosting,
  scorePosting,
  searchPublicJobs,
  startMatchRun,
  startSearchRun,
  suggestDraftQueries,
  tailorPosting,
  unhidePosting,
  unmarkApplied,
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
  locations: ["AR"],
  filters: { remote: true },
  sort: "found",
  aiQueryKeys: ["react developer"],
  aiQueryReasons: { "react developer": "You have built React apps for four years." },
  updatedAt: "2026-10-08T10:00:00.000Z",
  providerRequests: 1,
};

/** URL of the last `axiosInstance.get` call. */
const lastUrl = (): string => mockGet.mock.calls[mockGet.mock.calls.length - 1][0];

/** Query of the last `axiosInstance.get` call, parsed the way the backend reads it. */
const lastQuery = () => new URLSearchParams(lastUrl().split("?")[1] ?? "");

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

    it("getFeed sends no query by default and never relies on axios params", async () => {
      const feed = { items: [], total: 0, page: 1, limit: 20, hasMore: false, counts: { new: 0, saved: 0, applied: 0, hidden: 0 } };
      mockGet.mockResolvedValue({ data: feed });

      await expect(getFeed()).resolves.toEqual(feed);
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/feed`);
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
        matchTiers: undefined,
        titleIncludes: [],
        tab: "searches",
        job: POSTING_ID,
        age: "all",
        matchTier: "strong",
        filters: { remote: true },
      } as FeedQuery);

      expect(lastUrl()).toBe(
        `${BASE}/feed?view=saved&sort=match&page=2&limit=50&remote=false&salaryMin=0&sources=jsearch%2Cfixture`
      );

      await getFeed({ sources: "", hideStale: "true" });
      expect(lastUrl()).toBe(`${BASE}/feed?hideStale=true`);
    });

    it("getFeed sends free-text lists as repeated keys, so commas inside a company name survive", async () => {
      mockGet.mockResolvedValue({ data: {} });

      await getFeed({
        companies: ["Acme, Inc.", "Globex"],
        titleExcludes: ["Senior", "Lead"],
        keywordExcludes: ["c++", "c#", ".net", "100%"],
        locations: ["New York, NY"],
      });

      const query = lastQuery();
      expect(query.getAll("companies")).toEqual(["Acme, Inc.", "Globex"]);
      expect(query.getAll("titleExcludes")).toEqual(["Senior", "Lead"]);
      expect(query.getAll("keywordExcludes")).toEqual(["c++", "c#", ".net", "100%"]);
      expect(query.getAll("locations")).toEqual(["New York, NY"]);
      expect(lastUrl()).not.toContain("[]");
      expect(lastUrl()).toContain("companies=Acme%2C+Inc.&companies=Globex");
    });

    it("getFeed puts every URL filter on the wire: comma lists for enums, repeated keys for terms", async () => {
      mockGet.mockResolvedValue({ data: {} });
      const state = parseFeedUrlState(
        new URLSearchParams(
          "page=3&remote=true&type=FULLTIME,INTERN&level=entry&maxYears=2&salaryMin=50000&salaryCur=EUR" +
            "&salaryPer=month&salary=1" +
            "&posted=week&hideStale=1&hideViewed=1&match=strong,unscored&title=React&notTitle=Senior" +
            "&notTitle=Lead&kw=TypeScript&notKw=PHP&company=Acme,%20Inc.&notCompany=Globex&loc=Berlin" +
            "&open=AR,br&noWorldwide=1&unknownReach=1&job=" +
            POSTING_ID
        )
      );

      await getFeed(toFeedQuery(state));

      expect(mockGet).toHaveBeenCalledTimes(1);
      expect(mockGet.mock.calls[0]).toHaveLength(1);
      expect(Array.from(lastQuery().entries())).toEqual([
        ["view", "all"],
        ["sort", "found"],
        ["page", "3"],
        ["remote", "true"],
        ["employmentTypes", "FULLTIME,INTERN"],
        ["seniorities", "entry"],
        ["maxYearsExperience", "2"],
        ["salaryMin", "50000"],
        ["salaryCurrency", "EUR"],
        ["salaryPeriod", "month"],
        ["salaryRequired", "true"],
        ["datePosted", "week"],
        ["hideStale", "true"],
        ["hideViewed", "true"],
        ["matchTiers", "strong,unscored"],
        ["titleIncludes", "React"],
        ["titleExcludes", "Senior"],
        ["titleExcludes", "Lead"],
        ["keywordIncludes", "TypeScript"],
        ["keywordExcludes", "PHP"],
        ["companies", "Acme, Inc."],
        ["excludeCompanies", "Globex"],
        ["locations", "Berlin"],
        ["eligibleCountries", "AR,BR"],
        ["excludeWorldwide", "true"],
        ["includeUnknownReach", "true"],
      ]);
    });

    it("getFeed sends stack for a page of company stacks, and stackKey for the rest of one stack", async () => {
      mockGet.mockResolvedValue({ data: {} });

      await getFeed({ view: "all", sort: "found", page: 2, stack: true });
      expect(lastUrl()).toBe(`${BASE}/feed?view=all&sort=found&page=2&stack=true`);

      await getFeed({ view: "all", sort: "match", page: 1, limit: 20, stackKey: "mercado libre", remote: "true" });
      expect(Array.from(lastQuery().entries())).toEqual([
        ["view", "all"],
        ["sort", "match"],
        ["page", "1"],
        ["limit", "20"],
        ["remote", "true"],
        ["stackKey", "mercado libre"],
      ]);
    });

    it("getSalaryOptions asks for a currency and period, or the user's defaults", async () => {
      const options = { defaultCurrency: "ARS", currencies: ["USD", "ARS"], suggestions: [1500000] };
      mockGet.mockResolvedValue({ data: options });

      await expect(getSalaryOptions({ currency: "ARS", period: "month" })).resolves.toEqual(options);
      expect(lastUrl()).toBe(`${BASE}/salary-options?currency=ARS&period=month`);

      await getSalaryOptions();
      expect(lastUrl()).toBe(`${BASE}/salary-options`);
    });

    it("getFeedFacets GETs the facets of a view", async () => {
      const facets = { total: 3 };
      mockGet.mockResolvedValue({ data: facets });

      await expect(getFeedFacets("saved")).resolves.toEqual(facets);
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/feed/facets?view=saved`);

      await getFeedFacets();
      expect(mockGet).toHaveBeenLastCalledWith(`${BASE}/feed/facets?view=all`);
    });

    it("getPosting encodes the id and unwraps the item", async () => {
      const item = { postingId: POSTING_ID, job: { id: "x" } };
      mockGet.mockResolvedValue({ data: { item } });

      await expect(getPosting(POSTING_ID)).resolves.toEqual({ ...item, customDescription: null });
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/postings/${POSTING_ID}`);

      await getPosting("a/b");
      expect(mockGet).toHaveBeenLastCalledWith(`${BASE}/postings/a%2Fb`);
    });

    it("getPosting puts the pasted description on the item, from the response or the item", async () => {
      const item = { postingId: POSTING_ID, job: { id: "x" } };
      mockGet.mockResolvedValueOnce({ data: { item, customDescription: "Pasted on the response" } });
      await expect(getPosting(POSTING_ID)).resolves.toEqual({ ...item, customDescription: "Pasted on the response" });

      mockGet.mockResolvedValueOnce({ data: { item: { ...item, customDescription: "Pasted on the item" } } });
      await expect(getPosting(POSTING_ID)).resolves.toEqual({ ...item, customDescription: "Pasted on the item" });
    });

    it("putPostingDescription PUTs the text and deletePostingDescription clears it", async () => {
      const stateResponse = { postingId: POSTING_ID, state: { hasCustomDescription: true } };
      mockPut.mockResolvedValue({ data: stateResponse });
      mockDelete.mockResolvedValue({ data: "" });

      await expect(putPostingDescription(POSTING_ID, "Full text")).resolves.toEqual(stateResponse);
      expect(mockPut).toHaveBeenCalledWith(`${BASE}/postings/${POSTING_ID}/description`, { text: "Full text" });

      await expect(deletePostingDescription("a/b")).resolves.toBeUndefined();
      expect(mockDelete).toHaveBeenCalledWith(`${BASE}/postings/a%2Fb/description`);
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
      ["unmarkApplied", unmarkApplied, mockDelete, "applied"],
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

    it("importBoardJobs POSTs the board's search (empty for the latest jobs) and returns what was added", async () => {
      mockPost.mockResolvedValue({ data: { added: 12 } });

      await expect(importBoardJobs({ q: ["react"], where: ["AR"], remote: true })).resolves.toEqual({ added: 12 });
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/feed/board-import`, { q: ["react"], where: ["AR"], remote: true });

      await importBoardJobs();
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/feed/board-import`, {});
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
        locations: ["AR"],
        filters: { remote: true },
        sort: "found",
      });

      await putSearchDraft({ queries: [] });
      expect(mockPut.mock.calls[1][1]).toStrictEqual({ queries: [] });
    });

    it("putSearchDraft sends the locations only when given", async () => {
      mockPut.mockResolvedValue({ data: draft });

      await putSearchDraft({ queries: ["vue"], locations: [] });
      expect(mockPut.mock.calls[0][1]).toStrictEqual({ queries: ["vue"], locations: [] });
    });

    it("putSearchDraft with keepalive sends a fetch keepalive request that outlives the page", async () => {
      mockPut.mockResolvedValue({ data: draft });

      await expect(putSearchDraft({ queries: ["vue"] }, { keepalive: true })).resolves.toEqual(draft);
      expect(mockPut).toHaveBeenCalledWith(
        `${BASE}/search-draft`,
        { queries: ["vue"] },
        { adapter: "fetch", fetchOptions: { keepalive: true }, headers: { "User-Agent": false } }
      );
    });

    it("suggestDraftQueries POSTs what the user described, trimmed, and an empty body for nothing", async () => {
      const response = { suggestions: ["vue"], charge: { free: false, costCents: 0.1, promptTokens: 10, completionTokens: 5 }, draft };
      mockPost.mockResolvedValue({ data: response });

      await expect(suggestDraftQueries()).resolves.toEqual(response);
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/search-draft/suggest`, {});

      await suggestDraftQueries("   ");
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/search-draft/suggest`, {});

      await suggestDraftQueries("  remote fintech roles ");
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/search-draft/suggest`, { request: "remote fintech roles" });
    });

    it("buildQueries sends mode seed by default and replace on request", async () => {
      const response = {
        built: { queries: ["react"], aiQueries: ["react"] },
        draft,
        charge: { free: false, costCents: 0.42, promptTokens: 3100, completionTokens: 400 },
      };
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

      // The free match a search started by itself is gone: autoFreeMatch is never sent.
      await startSearchRun({ refresh: true, autoFreeMatch: true, extra: 1 } as Parameters<typeof startSearchRun>[0]);
      expect(mockPost.mock.calls[0][1]).toStrictEqual({ refresh: true });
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
    const SELECTION = { kind: "ids" as const, postingIds: [POSTING_ID] };

    it("estimateMatchRun sends the selection", async () => {
      mockPost.mockResolvedValue({ data: { totalJobs: 1 } });

      await expect(estimateMatchRun(SELECTION)).resolves.toEqual({ totalJobs: 1 });
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/match-runs/estimate`, { selection: SELECTION });

      const top = { kind: "top" as const, n: 30, filters: { remote: true }, view: "all" as const };
      await estimateMatchRun(top);
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/match-runs/estimate`, { selection: top });
    });

    it("startMatchRun sends the selection without expectFree or a cost by default", async () => {
      const run = { id: RUN_ID, status: "queued", scored: 0 };
      mockPost.mockResolvedValue({ data: run });

      await expect(startMatchRun(SELECTION)).resolves.toEqual(run);
      expect(mockPost.mock.calls[0]).toStrictEqual([`${BASE}/match-runs`, { selection: SELECTION }]);
    });

    it("startMatchRun forwards expectFree and the agreed cost as given", async () => {
      mockPost.mockResolvedValue({ data: {} });

      await startMatchRun(SELECTION, { expectFree: true, maxCostCents: 0 });
      expect(mockPost).toHaveBeenCalledWith(`${BASE}/match-runs`, {
        selection: SELECTION,
        expectFree: true,
        maxCostCents: 0,
      });

      const filters = { kind: "filters" as const, filters: {}, view: "saved" as const };
      await startMatchRun(filters, { maxCostCents: 152.3456 });
      expect(mockPost).toHaveBeenLastCalledWith(`${BASE}/match-runs`, { selection: filters, maxCostCents: 152.3456 });
    });

    it("propagates API errors without retrying", async () => {
      const error = new Error("402");
      mockPost.mockRejectedValue(error);

      await expect(startMatchRun(SELECTION)).rejects.toBe(error);
      expect(mockPost).toHaveBeenCalledTimes(1);
    });

    it("reads the active runs and a run by id", async () => {
      mockGet.mockResolvedValue({ data: { run: null, runs: [] } });

      await expect(getActiveMatchRun()).resolves.toEqual({ run: null, runs: [] });
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/match-runs/active`);

      mockGet.mockResolvedValue({ data: { id: RUN_ID } });
      await expect(getMatchRun(RUN_ID)).resolves.toEqual({ id: RUN_ID });
      expect(mockGet).toHaveBeenLastCalledWith(`${BASE}/match-runs/${RUN_ID}`);
    });

    it("cancelMatchRun deletes the run and returns it", async () => {
      mockDelete.mockResolvedValue({ data: { id: RUN_ID, status: "cancelled" } });

      await expect(cancelMatchRun(RUN_ID)).resolves.toEqual({ id: RUN_ID, status: "cancelled" });
      expect(mockDelete).toHaveBeenCalledWith(`${BASE}/match-runs/${RUN_ID}`);
    });

    it("scorePosting posts to the posting's score route without a body", async () => {
      const answer = { postingId: POSTING_ID, scoring: "queued", run: { id: RUN_ID } };
      mockPost.mockResolvedValue({ data: answer });

      await expect(scorePosting(POSTING_ID)).resolves.toEqual(answer);
      expect(mockPost.mock.calls[0]).toStrictEqual([`${BASE}/postings/${POSTING_ID}/score`]);
    });
  });

  describe("score settings", () => {
    const SETTINGS = {
      autoScore: true,
      limitCents: 100,
      minLimitCents: 10,
      maxLimitCents: 500,
      maxJobsPerSearch: 200,
      updatedAt: null,
    };

    it("reads the settings", async () => {
      mockGet.mockResolvedValue({ data: SETTINGS });

      await expect(getScoreSettings()).resolves.toEqual(SETTINGS);
      // Its own timeout too: a stalled read would keep a failed save's state on screen.
      expect(mockGet).toHaveBeenCalledWith(`${BASE}/score-settings`, { timeout: SCORE_SETTINGS_TIMEOUT_MS });
    });

    it("saves only the fields given", async () => {
      mockPut.mockResolvedValue({ data: { ...SETTINGS, autoScore: false, cancelledRunIds: ["r1"] } });

      await expect(putScoreSettings({ autoScore: false })).resolves.toEqual({
        ...SETTINGS,
        autoScore: false,
        cancelledRunIds: ["r1"],
      });
      // Its own timeout: saves go one at a time, so a stalled one must not hold the others.
      expect(mockPut.mock.calls[0]).toStrictEqual([
        `${BASE}/score-settings`,
        { autoScore: false },
        { timeout: SCORE_SETTINGS_TIMEOUT_MS },
      ]);
      expect(SCORE_SETTINGS_TIMEOUT_MS).toBe(15_000);

      const extra = { limitCents: 250, updatedAt: "x" } as unknown as Parameters<typeof putScoreSettings>[0];
      await putScoreSettings(extra);
      expect(mockPut).toHaveBeenLastCalledWith(
        `${BASE}/score-settings`,
        { limitCents: 250 },
        { timeout: SCORE_SETTINGS_TIMEOUT_MS }
      );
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

    it("getBoardFeed asks the board's feed without a key it refuses, lists as repeated keys", async () => {
      const page = { items: [], total: 0, page: 1, limit: 20, hasMore: false };
      mockPublicGet.mockResolvedValue({ data: page });

      await expect(
        getBoardFeed({
          scope: "board",
          view: "all",
          sort: "posted",
          hideViewed: "true",
          matchTiers: "strong",
          sources: "fixture",
          q: ["react", "node"],
          where: "AR,BR",
          stackKey: "acme",
        })
      ).resolves.toEqual(page);
      expect(mockPublicGet).toHaveBeenCalledWith(
        "/api/v1/job-board/feed?sort=posted&stackKey=acme&q=react&q=node&where=AR%2CBR"
      );
      expect(mockGet).not.toHaveBeenCalled();
    });

    it("getBoardFeedFacets, getBoardSalaryOptions and getBoardPosting use the board's routes", async () => {
      mockPublicGet.mockResolvedValue({ data: { total: 0 } });
      await getBoardFeedFacets({ q: ["react"], where: "AR" });
      expect(mockPublicGet).toHaveBeenLastCalledWith("/api/v1/job-board/feed/facets?q=react&where=AR");
      await getBoardFeedFacets({ q: ["react"], where: "AR", remote: "true" });
      expect(mockPublicGet).toHaveBeenLastCalledWith("/api/v1/job-board/feed/facets?q=react&where=AR&remote=true");

      await getBoardSalaryOptions({ currency: "ARS", period: "month", where: "AR" });
      expect(mockPublicGet).toHaveBeenLastCalledWith(
        "/api/v1/job-board/salary-options?currency=ARS&period=month&where=AR"
      );

      const item = { postingId: POSTING_ID };
      mockPublicGet.mockResolvedValue({ data: { item } });
      await expect(getBoardPosting(POSTING_ID)).resolves.toEqual(item);
      expect(mockPublicGet).toHaveBeenLastCalledWith(`/api/v1/job-board/postings/${POSTING_ID}`);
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
