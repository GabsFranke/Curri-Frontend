import type { AxiosRequestConfig } from "axios";
import { boardFeedSearchParams } from "@/lib/jobs/boardUrlState";
import { axiosInstance, publicAxiosInstance } from "./client";
import type {
  ActiveMatchRunResponse,
  BoardFeedResponse,
  BoardImportRequest,
  BoardImportResponse,
  BoardStats,
  BuildQueriesRequest,
  BuildQueriesResponse,
  CreateSavedSearchRequest,
  FeedFacets,
  FeedItem,
  FeedQuery,
  FeedResponse,
  FeedView,
  JobDetailResponse,
  JobListing,
  JobStateResponse,
  LatestSearchRunResponse,
  ManualPostingScoreResponse,
  MatchRun,
  PostingDetailResponse,
  PostingScoreResponse,
  PublicJobSearchParams,
  PublicJobSearchResponse,
  PutPostingDescriptionRequest,
  PutScoreSettingsRequest,
  PutScoreSettingsResponse,
  PutSearchDraftRequest,
  SalaryFilterPeriod,
  SalaryOptions,
  SavedJobSearch,
  ScoreEstimate,
  ScoreManualPostingRequest,
  ScoreSelection,
  ScoreSettings,
  SearchDraft,
  SearchRun,
  SearchStatus,
  StartMatchRunRequest,
  StartSearchRunRequest,
  SuggestQueriesResponse,
  TailorCvRequest,
  TailorCvResponse,
} from "@/types/jobs.types";

/** Base path of the authenticated Jobs For You endpoints (also the SWR key prefix). */
export const JOBS_DASHBOARD_API = "/api/v1/dashboard/jobs";

/** Base path of the public (no auth) job board endpoints. */
export const JOBS_PUBLIC_API = "/api/v1/jobs";

/** Base path of the public board's feed (no auth): the dashboard's feed paths, for visitors. */
export const JOB_BOARD_API = "/api/v1/job-board";

const jobPath = (base: string, source: string, jobId: string) =>
  `${base}/${encodeURIComponent(source)}/${encodeURIComponent(jobId)}`;

const postingPath = (postingId: string) =>
  `${JOBS_DASHBOARD_API}/postings/${encodeURIComponent(postingId)}`;

/**
 * Every key of the feed query string; the backend rejects any other key.
 * `scope` is the client's own and is never sent.
 */
const FEED_QUERY_KEYS: Record<Exclude<keyof FeedQuery, "scope">, true> = {
  view: true,
  sort: true,
  page: true,
  limit: true,
  remote: true,
  employmentTypes: true,
  seniorities: true,
  maxYearsExperience: true,
  salaryMin: true,
  salaryCurrency: true,
  salaryPeriod: true,
  salaryRequired: true,
  datePosted: true,
  hideStale: true,
  hideViewed: true,
  matchTiers: true,
  sources: true,
  titleIncludes: true,
  titleExcludes: true,
  keywordIncludes: true,
  keywordExcludes: true,
  companies: true,
  excludeCompanies: true,
  locations: true,
  eligibleCountries: true,
  excludeWorldwide: true,
  includeUnknownReach: true,
  stack: true,
  stackKey: true,
  q: true,
  where: true,
};

/**
 * Query string of a `FeedQuery` (without `?`), built here instead of by axios:
 * only the `FeedQuery` keys, no undefined or empty values, and array values
 * as repeated keys (`companies=Acme%2C+Inc.&companies=Globex`), never
 * `key[]=` and never comma-joined, so commas inside a term survive.
 */
const toFeedSearchParams = (query: FeedQuery): URLSearchParams => {
  const params = new URLSearchParams();
  for (const key of Object.keys(FEED_QUERY_KEYS) as Array<keyof typeof FEED_QUERY_KEYS>) {
    const value = query[key];
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else if (value !== undefined && value !== "") {
      params.append(key, String(value));
    }
  }
  return params;
};

const withQuery = (path: string, params: URLSearchParams) => {
  const search = params.toString();
  return search ? `${path}?${search}` : path;
};

// ==================== DASHBOARD (JWT): STATUS AND FEED ====================

/** GET /dashboard/jobs/search-status */
export const getSearchStatus = async (): Promise<SearchStatus> => {
  const response = await axiosInstance.get<SearchStatus>(
    `${JOBS_DASHBOARD_API}/search-status`
  );
  return response.data;
};

/**
 * GET /dashboard/jobs/feed (DB read, never calls a provider). Sends only the
 * `FeedQuery` keys (see `toFeedSearchParams`); build the query with
 * `toFeedQuery` / `toFeedFilterQuery`.
 */
export const getFeed = async (query: FeedQuery = {}): Promise<FeedResponse> => {
  const response = await axiosInstance.get<FeedResponse>(
    withQuery(`${JOBS_DASHBOARD_API}/feed`, toFeedSearchParams(query))
  );
  return response.data;
};

/** GET /dashboard/jobs/feed/facets: value counts over one view, for the filters dialog. */
export const getFeedFacets = async (view: FeedView = "all"): Promise<FeedFacets> => {
  const response = await axiosInstance.get<FeedFacets>(
    withQuery(`${JOBS_DASHBOARD_API}/feed/facets`, new URLSearchParams({ view }))
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/feed/board-import: adds the public board's jobs for
 * this search to the inbox (the latest jobs with an empty body). Nothing is
 * charged and jobs already in the inbox are left as they are.
 */
export const importBoardJobs = async (body: BoardImportRequest = {}): Promise<BoardImportResponse> => {
  const response = await axiosInstance.post<BoardImportResponse>(`${JOBS_DASHBOARD_API}/feed/board-import`, body);
  return response.data;
};

/**
 * GET /dashboard/jobs/salary-options: currencies of the salary filter and
 * suggested amounts in `currency` per `period` (the user's default currency
 * when none is given). May reject with 400 UNKNOWN_CURRENCY.
 */
export const getSalaryOptions = async (
  params: { currency?: string; period?: SalaryFilterPeriod } = {}
): Promise<SalaryOptions> => {
  const query = new URLSearchParams();
  if (params.currency) query.set("currency", params.currency);
  if (params.period) query.set("period", params.period);
  const response = await axiosInstance.get<SalaryOptions>(
    withQuery(`${JOBS_DASHBOARD_API}/salary-options`, query)
  );
  return response.data;
};

/**
 * GET /dashboard/jobs/postings/:postingId (full description; may reject with
 * 404 JOB_NOT_FOUND). The description the user pasted is returned on the item
 * as `customDescription` (null when none), wherever the response carries it.
 */
export const getPosting = async (postingId: string): Promise<FeedItem> => {
  const response = await axiosInstance.get<PostingDetailResponse>(
    postingPath(postingId)
  );
  const { item, customDescription } = response.data;
  return { ...item, customDescription: customDescription ?? item.customDescription ?? null };
};

// ==================== DASHBOARD (JWT): STATE MUTATIONS ====================
// All idempotent; each returns the full state, or 404 JOB_NOT_FOUND when the
// posting is not in the user's feed.

/** POST /dashboard/jobs/postings/:postingId/seen */
export const markSeen = async (postingId: string): Promise<JobStateResponse> => {
  const response = await axiosInstance.post<JobStateResponse>(
    `${postingPath(postingId)}/seen`
  );
  return response.data;
};

/** POST /dashboard/jobs/postings/:postingId/save */
export const savePosting = async (
  postingId: string
): Promise<JobStateResponse> => {
  const response = await axiosInstance.post<JobStateResponse>(
    `${postingPath(postingId)}/save`
  );
  return response.data;
};

/** DELETE /dashboard/jobs/postings/:postingId/save */
export const unsavePosting = async (
  postingId: string
): Promise<JobStateResponse> => {
  const response = await axiosInstance.delete<JobStateResponse>(
    `${postingPath(postingId)}/save`
  );
  return response.data;
};

/** POST /dashboard/jobs/postings/:postingId/hide */
export const hidePosting = async (
  postingId: string
): Promise<JobStateResponse> => {
  const response = await axiosInstance.post<JobStateResponse>(
    `${postingPath(postingId)}/hide`
  );
  return response.data;
};

/** DELETE /dashboard/jobs/postings/:postingId/hide */
export const unhidePosting = async (
  postingId: string
): Promise<JobStateResponse> => {
  const response = await axiosInstance.delete<JobStateResponse>(
    `${postingPath(postingId)}/hide`
  );
  return response.data;
};

/** POST /dashboard/jobs/postings/:postingId/applied */
export const markApplied = async (
  postingId: string
): Promise<JobStateResponse> => {
  const response = await axiosInstance.post<JobStateResponse>(
    `${postingPath(postingId)}/applied`
  );
  return response.data;
};

/** DELETE /dashboard/jobs/postings/:postingId/applied */
export const unmarkApplied = async (
  postingId: string
): Promise<JobStateResponse> => {
  const response = await axiosInstance.delete<JobStateResponse>(
    `${postingPath(postingId)}/applied`
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/postings/:postingId/tailor. Returns the stored tailored
 * CV (`reused: true`) unless `forceNew`; may reject with 400, 404 or 409
 * TAILOR_IN_PROGRESS.
 */
export const tailorPosting = async (
  postingId: string,
  body: TailorCvRequest
): Promise<TailorCvResponse> => {
  const response = await axiosInstance.post<TailorCvResponse>(
    `${postingPath(postingId)}/tailor`,
    body
  );
  return response.data;
};

/**
 * PUT /dashboard/jobs/postings/:postingId/description: saves the full
 * description the user pasted (200..12000 chars after trimming; scoring and
 * tailoring use it). May reject with 400 or 404 JOB_NOT_FOUND.
 */
export const putPostingDescription = async (
  postingId: string,
  text: string
): Promise<JobStateResponse> => {
  const body: PutPostingDescriptionRequest = { text };
  const response = await axiosInstance.put<JobStateResponse>(
    `${postingPath(postingId)}/description`,
    body
  );
  return response.data;
};

/** DELETE /dashboard/jobs/postings/:postingId/description (idempotent). */
export const deletePostingDescription = async (postingId: string): Promise<void> => {
  await axiosInstance.delete(`${postingPath(postingId)}/description`);
};

// ==================== DASHBOARD (JWT): DRAFT AND QUERIES ====================

/** GET /dashboard/jobs/search-draft (defaults when the user never saved one) */
export const getSearchDraft = async (): Promise<SearchDraft> => {
  const response = await axiosInstance.get<SearchDraft>(
    `${JOBS_DASHBOARD_API}/search-draft`
  );
  return response.data;
};

/** A fetch keepalive request completes even when the page unloads (F5, tab closed). */
// "User-Agent": false stops the fetch adapter adding axios/<version>, which is not CORS safelisted and fails the preflight.
const KEEPALIVE_REQUEST: AxiosRequestConfig = {
  adapter: "fetch",
  fetchOptions: { keepalive: true },
  headers: { "User-Agent": false },
};

/**
 * PUT /dashboard/jobs/search-draft (last write wins). Sends only the request
 * keys, so passing a whole `SearchDraft` cannot trip `forbidNonWhitelisted`.
 * `keepalive` lets the request outlive the page.
 */
export const putSearchDraft = async (
  body: PutSearchDraftRequest,
  { keepalive = false }: { keepalive?: boolean } = {}
): Promise<SearchDraft> => {
  const request: PutSearchDraftRequest = { queries: body.queries };
  if (body.locations !== undefined) request.locations = body.locations;
  if (body.filters !== undefined) request.filters = body.filters;
  if (body.sort !== undefined) request.sort = body.sort;
  const url = `${JOBS_DASHBOARD_API}/search-draft`;
  const response = keepalive
    ? await axiosInstance.put<SearchDraft>(url, request, KEEPALIVE_REQUEST)
    : await axiosInstance.put<SearchDraft>(url, request);
  return response.data;
};

/**
 * POST /dashboard/jobs/search-draft/suggest (billed; may reject with 402,
 * 409 MATCH_IN_PROGRESS while another suggestion runs, 422 PROFILE_EMPTY
 * with nothing described and an empty profile, or 503). `request` is what
 * the user described ("" for nothing: from the profile alone). The
 * suggestions are already in `draft`. Do not retry.
 */
export const suggestDraftQueries = async (request = ""): Promise<SuggestQueriesResponse> => {
  const trimmed = request.trim();
  const response = await axiosInstance.post<SuggestQueriesResponse>(
    `${JOBS_DASHBOARD_API}/search-draft/suggest`,
    trimmed ? { request: trimmed } : {}
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/queries/build (free). `seed` fills an empty draft,
 * `replace` overwrites the draft queries and keeps filters and sort.
 */
export const buildQueries = async (
  mode: NonNullable<BuildQueriesRequest["mode"]> = "seed"
): Promise<BuildQueriesResponse> => {
  const response = await axiosInstance.post<BuildQueriesResponse>(
    `${JOBS_DASHBOARD_API}/queries/build`,
    { mode }
  );
  return response.data;
};

// ==================== DASHBOARD (JWT): SEARCH RUNS ====================

/**
 * POST /dashboard/jobs/search-runs (202, runs the server draft in the
 * background). May reject with 400 DRAFT_EMPTY or LOCATION_REQUIRED, 409 SEARCH_IN_PROGRESS
 * (`details.runId`) or 429 PROVIDER_BUDGET_EXCEEDED.
 */
export const startSearchRun = async (
  options: StartSearchRunRequest = {}
): Promise<SearchRun> => {
  const body: StartSearchRunRequest = {};
  if (options.refresh !== undefined) body.refresh = options.refresh;
  const response = await axiosInstance.post<SearchRun>(
    `${JOBS_DASHBOARD_API}/search-runs`,
    body
  );
  return response.data;
};

/** GET /dashboard/jobs/search-runs/latest */
export const getLatestSearchRun = async (): Promise<LatestSearchRunResponse> => {
  const response = await axiosInstance.get<LatestSearchRunResponse>(
    `${JOBS_DASHBOARD_API}/search-runs/latest`
  );
  return response.data;
};

/** GET /dashboard/jobs/search-runs/:runId (may reject with 404 RUN_NOT_FOUND) */
export const getSearchRun = async (runId: string): Promise<SearchRun> => {
  const response = await axiosInstance.get<SearchRun>(
    `${JOBS_DASHBOARD_API}/search-runs/${encodeURIComponent(runId)}`
  );
  return response.data;
};

// ==================== DASHBOARD (JWT): MATCH RUNS ====================

/**
 * POST /dashboard/jobs/match-runs/estimate (no LLM call, no charge): the
 * cost of the jobs a start of `selection` would queue now. May reject with
 * 400 UNKNOWN_CURRENCY or 404 JOB_NOT_FOUND (ids, none in the feed).
 */
export const estimateMatchRun = async (
  selection: ScoreSelection
): Promise<ScoreEstimate> => {
  const response = await axiosInstance.post<ScoreEstimate>(
    `${JOBS_DASHBOARD_API}/match-runs/estimate`,
    { selection }
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/match-runs (202, queued in the scoring queue; billed
 * unless free). `maxCostCents` must be the raw `estimatedCostCents` the user
 * confirmed. May reject with 400 (MATCH_LIMIT_EXCEEDED), 402, 404 or 409
 * (NOTHING_TO_SCORE, MATCH_QUEUE_FULL, FREE_MATCH_UNAVAILABLE,
 * ESTIMATE_CHANGED). Do not retry. With `expectFree: true` the backend never
 * falls back to a paid match.
 */
export const startMatchRun = async (
  selection: ScoreSelection,
  options: Pick<StartMatchRunRequest, "expectFree" | "maxCostCents"> = {}
): Promise<MatchRun> => {
  const body: StartMatchRunRequest = { selection };
  if (options.expectFree !== undefined) body.expectFree = options.expectFree;
  if (options.maxCostCents !== undefined) body.maxCostCents = options.maxCostCents;
  const response = await axiosInstance.post<MatchRun>(
    `${JOBS_DASHBOARD_API}/match-runs`,
    body
  );
  return response.data;
};

/** GET /dashboard/jobs/match-runs/active: every queued or running run, in lane and queue order. */
export const getActiveMatchRun = async (): Promise<ActiveMatchRunResponse> => {
  const response = await axiosInstance.get<ActiveMatchRunResponse>(
    `${JOBS_DASHBOARD_API}/match-runs/active`
  );
  return response.data;
};

/** GET /dashboard/jobs/match-runs/:runId (may reject with 404 RUN_NOT_FOUND) */
export const getMatchRun = async (runId: string): Promise<MatchRun> => {
  const response = await axiosInstance.get<MatchRun>(
    `${JOBS_DASHBOARD_API}/match-runs/${encodeURIComponent(runId)}`
  );
  return response.data;
};

/**
 * DELETE /dashboard/jobs/match-runs/:runId: cancels a queued run (nothing is
 * charged; a free run gives its free scores back) and returns it. May reject
 * with 404 RUN_NOT_FOUND or 409 RUN_NOT_CANCELLABLE (it already started).
 */
export const cancelMatchRun = async (runId: string): Promise<MatchRun> => {
  const response = await axiosInstance.delete<MatchRun>(
    `${JOBS_DASHBOARD_API}/match-runs/${encodeURIComponent(runId)}`
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/postings/:postingId/score (202, PostingScoreResponse: the
 * posting id, its scoring state and the run that holds it): scores one
 * job in the single lane, free while the user has free scores left (it takes
 * one), else paid. A job already scoring, or waiting in a single-lane or free
 * run, creates nothing; one waiting in a paid bulk run moves to the single
 * lane. May reject with 400 (postingId is not a UUID), 402 (a paid score above
 * the balance minus what queued and running runs reserve), 404 JOB_NOT_FOUND
 * or ACCOUNT_NOT_FOUND, 409 MATCH_QUEUE_FULL, or 422 PROFILE_EMPTY (no
 * profile section is filled) or DESCRIPTION_TOO_SHORT (the job cannot be
 * scored); a rejected request queues and charges nothing.
 */
export const scorePosting = async (postingId: string): Promise<PostingScoreResponse> => {
  const response = await axiosInstance.post<PostingScoreResponse>(
    `${postingPath(postingId)}/score`
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/postings/manual (202, ManualPostingScoreResponse):
 * stores a job the user pasted as a posting only they see (the same text
 * reuses its posting), saves it, and scores it like a card's Score; no run
 * when that posting already has a current score. With `score: false` it only
 * stores the posting and its state, and queues no run (`run` null). Read the
 * score from `GET postings/:postingId` as for a card. May reject with 400 (invalid body),
 * 402, 404 ACCOUNT_NOT_FOUND, 409 MATCH_QUEUE_FULL or MANUAL_POSTINGS_LIMIT
 * (details.maxPostings), 422 PROFILE_EMPTY, or 429 (more than 10 pastes in a
 * minute).
 */
export const scoreManualPosting = async (
  body: ScoreManualPostingRequest
): Promise<ManualPostingScoreResponse> => {
  const response = await axiosInstance.post<ManualPostingScoreResponse>(
    `${JOBS_DASHBOARD_API}/postings/manual`,
    body
  );
  return response.data;
};

// ==================== DASHBOARD (JWT): SCORE SETTINGS ====================

/**
 * How long one settings read or save may take. Saves go one at a time, so a
 * stalled one would hold every later save, and a stalled read would keep a
 * failed save's state on screen; a timed-out save is an unknown outcome (the
 * caller reads the settings again).
 */
export const SCORE_SETTINGS_TIMEOUT_MS = 15_000;

/** GET /dashboard/jobs/score-settings (defaults until the user saves them) */
export const getScoreSettings = async (): Promise<ScoreSettings> => {
  const response = await axiosInstance.get<ScoreSettings>(`${JOBS_DASHBOARD_API}/score-settings`, {
    timeout: SCORE_SETTINGS_TIMEOUT_MS,
  });
  return response.data;
};

/**
 * PUT /dashboard/jobs/score-settings. Sends only the request keys (at least
 * one). Turning auto-score off cancels its waiting paid runs
 * (`cancelledRunIds`); turning it back on does not restore them.
 */
export const putScoreSettings = async (
  body: PutScoreSettingsRequest
): Promise<PutScoreSettingsResponse> => {
  const request: PutScoreSettingsRequest = {};
  if (body.autoScore !== undefined) request.autoScore = body.autoScore;
  if (body.limitCents !== undefined) request.limitCents = body.limitCents;
  const response = await axiosInstance.put<PutScoreSettingsResponse>(
    `${JOBS_DASHBOARD_API}/score-settings`,
    request,
    { timeout: SCORE_SETTINGS_TIMEOUT_MS }
  );
  return response.data;
};

// ==================== SAVED SEARCHES ====================

const savedSearchPath = (id: string) =>
  `${JOBS_DASHBOARD_API}/saved-searches/${encodeURIComponent(id)}`;

/** GET /dashboard/jobs/saved-searches (updatedAt desc) */
export const listSavedSearches = async (): Promise<SavedJobSearch[]> => {
  const response = await axiosInstance.get<SavedJobSearch[]>(
    `${JOBS_DASHBOARD_API}/saved-searches`
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/saved-searches (201). Snapshots the server draft as an
 * upsert by name; may reject with 400 DRAFT_EMPTY or 409 SAVED_SEARCHES_LIMIT.
 */
export const createSavedSearch = async (
  body: CreateSavedSearchRequest
): Promise<SavedJobSearch> => {
  const response = await axiosInstance.post<SavedJobSearch>(
    `${JOBS_DASHBOARD_API}/saved-searches`,
    { name: body.name }
  );
  return response.data;
};

/** DELETE /dashboard/jobs/saved-searches/:id (204) */
export const deleteSavedSearch = async (id: string): Promise<void> => {
  await axiosInstance.delete(savedSearchPath(id));
};

/** POST /dashboard/jobs/saved-searches/:id/apply: copies it into the draft (does not run it) */
export const applySavedSearch = async (id: string): Promise<SearchDraft> => {
  const response = await axiosInstance.post<SearchDraft>(
    `${savedSearchPath(id)}/apply`
  );
  return response.data;
};

// ==================== PUBLIC (no auth, client side) ====================
// Server components use `lib/jobs/publicJobsServer.ts` instead, which forwards
// the client IP for rate limiting.

/** GET /jobs/search */
export const searchPublicJobs = async (
  params: PublicJobSearchParams
): Promise<PublicJobSearchResponse> => {
  const response = await publicAxiosInstance.get<PublicJobSearchResponse>(
    `${JOBS_PUBLIC_API}/search`,
    { params }
  );
  return response.data;
};

/**
 * GET /job-board/feed: a page of the public board, the latest jobs or a
 * visitor's search (`q`, `where`). Sends only the keys the board takes
 * (`boardFeedSearchParams`: never `scope`, `view` or a filter that needs an
 * account). `search.pending`: ask again for the rest.
 */
export const getBoardFeed = async (query: FeedQuery = {}): Promise<BoardFeedResponse> => {
  const response = await publicAxiosInstance.get<BoardFeedResponse>(
    withQuery(`${JOB_BOARD_API}/feed`, boardFeedSearchParams(query))
  );
  return response.data;
};

/** The board's search words (repeated `q`) and Location (`where`) as query params. */
const boardSearchParams = ({ q, where }: { q?: string[]; where?: string }): URLSearchParams => {
  const params = new URLSearchParams();
  for (const word of q ?? []) params.append("q", word);
  if (where) params.set("where", where);
  return params;
};

/**
 * GET /job-board/feed/facets: value counts over the board's jobs (the latest, or the search's). `remote` is the
 * list's remote filter, so the facets search what the list searches.
 */
export const getBoardFeedFacets = async (
  search: { q?: string[]; where?: string; remote?: "true" | "false" } = {}
): Promise<FeedFacets> => {
  const params = boardSearchParams(search);
  if (search.remote) params.set("remote", search.remote);
  const response = await publicAxiosInstance.get<FeedFacets>(withQuery(`${JOB_BOARD_API}/feed/facets`, params));
  return response.data;
};

/** GET /job-board/salary-options: as the dashboard's, the default currency from the first `where` country. */
export const getBoardSalaryOptions = async (
  params: { currency?: string; period?: SalaryFilterPeriod; where?: string } = {}
): Promise<SalaryOptions> => {
  const query = new URLSearchParams();
  if (params.currency) query.set("currency", params.currency);
  if (params.period) query.set("period", params.period);
  if (params.where) query.set("where", params.where);
  const response = await publicAxiosInstance.get<SalaryOptions>(withQuery(`${JOB_BOARD_API}/salary-options`, query));
  return response.data;
};

/** GET /job-board/stats: the board's open jobs and companies; may reject with 503 STATS_UNAVAILABLE. */
export const getBoardStats = async (): Promise<BoardStats> => {
  const response = await publicAxiosInstance.get<BoardStats>(`${JOB_BOARD_API}/stats`);
  return response.data;
};

/** GET /job-board/postings/:postingId (full description); may reject with 404 JOB_NOT_FOUND. */
export const getBoardPosting = async (postingId: string): Promise<FeedItem> => {
  const response = await publicAxiosInstance.get<{ item: FeedItem }>(
    `${JOB_BOARD_API}/postings/${encodeURIComponent(postingId)}`
  );
  return response.data.item;
};

/** GET /jobs/:source/:jobId (full description) */
export const getPublicJob = async (
  source: string,
  jobId: string
): Promise<JobListing> => {
  const response = await publicAxiosInstance.get<JobDetailResponse>(
    jobPath(JOBS_PUBLIC_API, source, jobId)
  );
  return response.data.job;
};
