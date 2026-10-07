import { axiosInstance, publicAxiosInstance } from "./client";
import type {
  BuiltQueries,
  CreateSavedSearchRequest,
  DashboardSearchRequest,
  JobDetailResponse,
  JobListing,
  JobRef,
  JobSearchResponse,
  MatchEstimate,
  MatchRequest,
  MatchResponse,
  PublicJobSearchParams,
  PublicJobSearchResponse,
  SavedJob,
  SavedJobSearch,
  SearchStatus,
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

// Send only the ref fields: the backend rejects unknown keys (forbidNonWhitelisted).
const toRefs = (jobs: JobRef[]): JobRef[] =>
  jobs.map(({ source, jobId }) => ({ source, jobId }));

// ==================== DASHBOARD (JWT) ====================

/** GET /dashboard/jobs/search-status */
export const getSearchStatus = async (): Promise<SearchStatus> => {
  const response = await axiosInstance.get<SearchStatus>(
    `${JOBS_DASHBOARD_API}/search-status`
  );
  return response.data;
};

/** POST /dashboard/jobs/queries/build (free) */
export const buildQueries = async (): Promise<BuiltQueries> => {
  const response = await axiosInstance.post<BuiltQueries>(
    `${JOBS_DASHBOARD_API}/queries/build`
  );
  return response.data;
};

/** POST /dashboard/jobs/queries/suggest (billed, may reject with 402) */
export const suggestQueries = async (
  existingQueries: string[]
): Promise<SuggestQueriesResponse> => {
  const response = await axiosInstance.post<SuggestQueriesResponse>(
    `${JOBS_DASHBOARD_API}/queries/suggest`,
    { existingQueries }
  );
  return response.data;
};

/** POST /dashboard/jobs/search (free) */
export const searchJobs = async (
  request: DashboardSearchRequest
): Promise<JobSearchResponse> => {
  const response = await axiosInstance.post<JobSearchResponse>(
    `${JOBS_DASHBOARD_API}/search`,
    request
  );
  return response.data;
};

/** POST /dashboard/jobs/match/estimate (no LLM call, no charge) */
export const estimateMatch = async (jobs: JobRef[]): Promise<MatchEstimate> => {
  const response = await axiosInstance.post<MatchEstimate>(
    `${JOBS_DASHBOARD_API}/match/estimate`,
    { jobs: toRefs(jobs) }
  );
  return response.data;
};

/**
 * POST /dashboard/jobs/match (billed unless free; may reject with 402 or 409). Do not retry.
 * With `expectFree: true` the backend never falls back to a paid match: it
 * rejects with 409 FREE_MATCH_UNAVAILABLE before any LLM call.
 */
export const matchJobs = async (
  jobs: JobRef[],
  options: Pick<MatchRequest, "expectFree"> = {}
): Promise<MatchResponse> => {
  const body: MatchRequest = { jobs: toRefs(jobs) };
  if (options.expectFree !== undefined) body.expectFree = options.expectFree;
  const response = await axiosInstance.post<MatchResponse>(
    `${JOBS_DASHBOARD_API}/match`,
    body
  );
  return response.data;
};

/** POST /dashboard/jobs/:source/:jobId/hide (204, idempotent) */
export const hideJob = async (source: string, jobId: string): Promise<void> => {
  await axiosInstance.post(`${jobPath(JOBS_DASHBOARD_API, source, jobId)}/hide`);
};

/** DELETE /dashboard/jobs/:source/:jobId/hide (204, idempotent) */
export const unhideJob = async (
  source: string,
  jobId: string
): Promise<void> => {
  await axiosInstance.delete(
    `${jobPath(JOBS_DASHBOARD_API, source, jobId)}/hide`
  );
};

/** POST /dashboard/jobs/:source/:jobId/tailor (201) */
export const tailorCv = async (
  source: string,
  jobId: string,
  body: TailorCvRequest
): Promise<TailorCvResponse> => {
  const response = await axiosInstance.post<TailorCvResponse>(
    `${jobPath(JOBS_DASHBOARD_API, source, jobId)}/tailor`,
    body
  );
  return response.data;
};

// ==================== SAVED SEARCHES ====================

/** GET /dashboard/jobs/saved-searches */
export const listSavedSearches = async (): Promise<SavedJobSearch[]> => {
  const response = await axiosInstance.get<SavedJobSearch[]>(
    `${JOBS_DASHBOARD_API}/saved-searches`
  );
  return response.data;
};

/** POST /dashboard/jobs/saved-searches (201, upsert by name; may reject with 409) */
export const createSavedSearch = async (
  body: CreateSavedSearchRequest
): Promise<SavedJobSearch> => {
  const response = await axiosInstance.post<SavedJobSearch>(
    `${JOBS_DASHBOARD_API}/saved-searches`,
    body
  );
  return response.data;
};

/** DELETE /dashboard/jobs/saved-searches/:id (204) */
export const deleteSavedSearch = async (id: string): Promise<void> => {
  await axiosInstance.delete(
    `${JOBS_DASHBOARD_API}/saved-searches/${encodeURIComponent(id)}`
  );
};

// ==================== SAVED JOBS ====================

/** GET /dashboard/jobs/saved-jobs */
export const listSavedJobs = async (): Promise<SavedJob[]> => {
  const response = await axiosInstance.get<SavedJob[]>(
    `${JOBS_DASHBOARD_API}/saved-jobs`
  );
  return response.data;
};

/** POST /dashboard/jobs/saved-jobs (201, idempotent; may reject with 404 or 409) */
export const saveJob = async (ref: JobRef): Promise<SavedJob> => {
  const response = await axiosInstance.post<SavedJob>(
    `${JOBS_DASHBOARD_API}/saved-jobs`,
    { source: ref.source, jobId: ref.jobId }
  );
  return response.data;
};

/** DELETE /dashboard/jobs/saved-jobs/:source/:jobId (204) */
export const unsaveJob = async (
  source: string,
  jobId: string
): Promise<void> => {
  await axiosInstance.delete(
    jobPath(`${JOBS_DASHBOARD_API}/saved-jobs`, source, jobId)
  );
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
