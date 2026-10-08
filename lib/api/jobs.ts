import { axiosInstance, publicAxiosInstance } from "./client";
import type {
  ActiveMatchRunResponse,
  BuildQueriesRequest,
  BuildQueriesResponse,
  ChargeSummary,
  CreateSavedSearchRequest,
  FeedItem,
  FeedQuery,
  FeedResponse,
  JobDetailResponse,
  JobListing,
  JobMatchScore,
  JobSearchFilters,
  JobStateResponse,
  LatestSearchRunResponse,
  MatchCharge,
  MatchEstimate,
  MatchRun,
  PostingDetailResponse,
  ProviderFailure,
  PublicJobSearchParams,
  PublicJobSearchResponse,
  PutSearchDraftRequest,
  SavedJobSearch,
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

const jobPath = (base: string, source: string, jobId: string) =>
  `${base}/${encodeURIComponent(source)}/${encodeURIComponent(jobId)}`;

const postingPath = (postingId: string) =>
  `${JOBS_DASHBOARD_API}/postings/${encodeURIComponent(postingId)}`;

/** Every key of the feed query string; the backend rejects any other key. */
const FEED_QUERY_KEYS: Record<keyof FeedQuery, true> = {
  view: true,
  sort: true,
  page: true,
  limit: true,
  remote: true,
  salaryMin: true,
  sources: true,
  matchTier: true,
  age: true,
};

/** Only the `FeedQuery` keys, without undefined or empty values. */
const toFeedParams = (query: FeedQuery): FeedQuery => {
  const params: Record<string, string | number> = {};
  for (const key of Object.keys(FEED_QUERY_KEYS) as Array<keyof FeedQuery>) {
    const value = query[key];
    if (value !== undefined && value !== "") params[key] = value;
  }
  return params as FeedQuery;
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
 * `FeedQuery` keys; `sources` is the comma-joined list (see `toFeedQuery`).
 */
export const getFeed = async (query: FeedQuery = {}): Promise<FeedResponse> => {
  const response = await axiosInstance.get<FeedResponse>(
    `${JOBS_DASHBOARD_API}/feed`,
    { params: toFeedParams(query) }
  );
  return response.data;
};

/** GET /dashboard/jobs/postings/:postingId (full description; may reject with 404 JOB_NOT_FOUND) */
export const getPosting = async (postingId: string): Promise<FeedItem> => {
  const response = await axiosInstance.get<PostingDetailResponse>(
    postingPath(postingId)
  );
  return response.data.item;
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

// ==================== DASHBOARD (JWT): DRAFT AND QUERIES ====================

/** GET /dashboard/jobs/search-draft (defaults when the user never saved one) */
export const getSearchDraft = async (): Promise<SearchDraft> => {
  const response = await axiosInstance.get<SearchDraft>(
    `${JOBS_DASHBOARD_API}/search-draft`
  );
  return response.data;
};

/**
 * PUT /dashboard/jobs/search-draft (last write wins). Sends only the request
 * keys, so passing a whole `SearchDraft` cannot trip `forbidNonWhitelisted`.
 */
export const putSearchDraft = async (
  body: PutSearchDraftRequest
): Promise<SearchDraft> => {
  const request: PutSearchDraftRequest = { queries: body.queries };
  if (body.filters !== undefined) request.filters = body.filters;
  if (body.sort !== undefined) request.sort = body.sort;
  const response = await axiosInstance.put<SearchDraft>(
    `${JOBS_DASHBOARD_API}/search-draft`,
    request
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/search-draft/suggest (billed; may reject with 402,
 * 409 MATCH_IN_PROGRESS or 503). The suggestions are already in `draft`. Do not retry.
 */
export const suggestDraftQueries = async (): Promise<SuggestQueriesResponse> => {
  const response = await axiosInstance.post<SuggestQueriesResponse>(
    `${JOBS_DASHBOARD_API}/search-draft/suggest`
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
 * background). May reject with 400 DRAFT_EMPTY, 409 SEARCH_IN_PROGRESS
 * (`details.runId`) or 429 PROVIDER_BUDGET_EXCEEDED.
 */
export const startSearchRun = async (
  options: StartSearchRunRequest = {}
): Promise<SearchRun> => {
  const body: StartSearchRunRequest = {};
  if (options.refresh !== undefined) body.refresh = options.refresh;
  if (options.autoFreeMatch !== undefined) body.autoFreeMatch = options.autoFreeMatch;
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

/** POST /dashboard/jobs/match-runs/estimate (no LLM call, no charge) */
export const estimateMatchRun = async (
  postingIds: string[]
): Promise<MatchEstimate> => {
  const response = await axiosInstance.post<MatchEstimate>(
    `${JOBS_DASHBOARD_API}/match-runs/estimate`,
    { postingIds }
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/match-runs (202, scores in the background; billed
 * unless free). May reject with 400, 402, 404 or 409 (MATCH_IN_PROGRESS with
 * `details.runId`, FREE_MATCH_UNAVAILABLE). Do not retry. With
 * `expectFree: true` the backend never falls back to a paid match.
 */
export const startMatchRun = async (
  postingIds: string[],
  options: Pick<StartMatchRunRequest, "expectFree"> = {}
): Promise<MatchRun> => {
  const body: StartMatchRunRequest = { postingIds };
  if (options.expectFree !== undefined) body.expectFree = options.expectFree;
  const response = await axiosInstance.post<MatchRun>(
    `${JOBS_DASHBOARD_API}/match-runs`,
    body
  );
  return response.data;
};

/** GET /dashboard/jobs/match-runs/active */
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

// ==================== LEGACY V1 DASHBOARD ROUTES ====================
// The v2 backend no longer serves these routes. They stay only while v1 hooks
// and components (owned by FE-v2-2, FE-v2-4 and FE-v2-5) still import them;
// delete this section, with its v1 shapes, together with the last importer.

interface LegacyJobRef { source: string; jobId: string; }

interface LegacyDashboardSearchRequest {
  queries: string[];
  filters?: JobSearchFilters;
  sort?: "relevance" | "date" | "match";
  page?: number;
  limit?: number;
  refresh?: boolean;
}

interface LegacyJobSearchResponse {
  jobs: JobListing[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  degraded: boolean;
  failures: ProviderFailure[];
  matches: Record<string, JobMatchScore>;
  searchedAt: string;
}

interface LegacyMatchResponse {
  matches: JobMatchScore[];
  skipped: Array<{ source: string; jobId: string; reason: "NOT_FOUND" | "EXTRACTION_FAILED" }>;
  charge: MatchCharge;
}

interface LegacySavedJob {
  id: string;
  source: string;
  jobId: string;
  job: JobListing;
  savedAt: string;
  match: JobMatchScore | null;
}

// Send only the ref fields: the backend rejects unknown keys (forbidNonWhitelisted).
const toRefs = (jobs: LegacyJobRef[]): LegacyJobRef[] =>
  jobs.map(({ source, jobId }) => ({ source, jobId }));

/** @deprecated v1 `POST /dashboard/jobs/queries/suggest`; use `suggestDraftQueries`. */
export const suggestQueries = async (
  existingQueries: string[]
): Promise<{ suggestions: string[]; charge: ChargeSummary }> => {
  const response = await axiosInstance.post<{ suggestions: string[]; charge: ChargeSummary }>(
    `${JOBS_DASHBOARD_API}/queries/suggest`,
    { existingQueries }
  );
  return response.data;
};

/** @deprecated v1 `POST /dashboard/jobs/search`; use `startSearchRun` and `getFeed`. */
export const searchJobs = async (
  request: LegacyDashboardSearchRequest
): Promise<LegacyJobSearchResponse> => {
  const response = await axiosInstance.post<LegacyJobSearchResponse>(
    `${JOBS_DASHBOARD_API}/search`,
    request
  );
  return response.data;
};

/** @deprecated v1 `POST /dashboard/jobs/match/estimate`; use `estimateMatchRun`. */
export const estimateMatch = async (jobs: LegacyJobRef[]): Promise<MatchEstimate> => {
  const response = await axiosInstance.post<MatchEstimate>(
    `${JOBS_DASHBOARD_API}/match/estimate`,
    { jobs: toRefs(jobs) }
  );
  return response.data;
};

/** @deprecated v1 `POST /dashboard/jobs/match`; use `startMatchRun`. */
export const matchJobs = async (
  jobs: LegacyJobRef[],
  options: { expectFree?: boolean } = {}
): Promise<LegacyMatchResponse> => {
  const body: { jobs: LegacyJobRef[]; expectFree?: boolean } = { jobs: toRefs(jobs) };
  if (options.expectFree !== undefined) body.expectFree = options.expectFree;
  const response = await axiosInstance.post<LegacyMatchResponse>(
    `${JOBS_DASHBOARD_API}/match`,
    body
  );
  return response.data;
};

/** @deprecated v1 `POST /dashboard/jobs/:source/:jobId/hide`; use `hidePosting`. */
export const hideJob = async (source: string, jobId: string): Promise<void> => {
  await axiosInstance.post(`${jobPath(JOBS_DASHBOARD_API, source, jobId)}/hide`);
};

/** @deprecated v1 `DELETE /dashboard/jobs/:source/:jobId/hide`; use `unhidePosting`. */
export const unhideJob = async (
  source: string,
  jobId: string
): Promise<void> => {
  await axiosInstance.delete(
    `${jobPath(JOBS_DASHBOARD_API, source, jobId)}/hide`
  );
};

/** @deprecated v1 `POST /dashboard/jobs/:source/:jobId/tailor`; use `tailorPosting`. */
export const tailorCv = async (
  source: string,
  jobId: string,
  body: TailorCvRequest
): Promise<Omit<TailorCvResponse, "reused">> => {
  const response = await axiosInstance.post<Omit<TailorCvResponse, "reused">>(
    `${jobPath(JOBS_DASHBOARD_API, source, jobId)}/tailor`,
    body
  );
  return response.data;
};

/** @deprecated v1 `GET /dashboard/jobs/saved-jobs`; use `getFeed({ view: "saved" })`. */
export const listSavedJobs = async (): Promise<LegacySavedJob[]> => {
  const response = await axiosInstance.get<LegacySavedJob[]>(
    `${JOBS_DASHBOARD_API}/saved-jobs`
  );
  return response.data;
};

/** @deprecated v1 `POST /dashboard/jobs/saved-jobs`; use `savePosting`. */
export const saveJob = async (ref: LegacyJobRef): Promise<LegacySavedJob> => {
  const response = await axiosInstance.post<LegacySavedJob>(
    `${JOBS_DASHBOARD_API}/saved-jobs`,
    { source: ref.source, jobId: ref.jobId }
  );
  return response.data;
};

/** @deprecated v1 `DELETE /dashboard/jobs/saved-jobs/:source/:jobId`; use `unsavePosting`. */
export const unsaveJob = async (
  source: string,
  jobId: string
): Promise<void> => {
  await axiosInstance.delete(
    jobPath(`${JOBS_DASHBOARD_API}/saved-jobs`, source, jobId)
  );
};
