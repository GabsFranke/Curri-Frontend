/**
 * Jobs For You: shared API contract types.
 *
 * Mirrors the backend DTOs in `src/jobs/dto/*.ts` (plan section 3.1). Field
 * names are camelCase on the wire. Money is in USD cents (up to 4 decimals),
 * times are ISO 8601 strings.
 *
 * Type-only module: `@/types` is not mapped in Jest, so runtime helpers live
 * in `lib/jobs/jobUtils.ts`.
 */

// ==================== SHARED TYPES (contract 3.1) ====================

export type MatchTier = 'strong' | 'moderate' | 'weak'; // strong >= 80, moderate >= 60, weak < 60
export type JobSort = 'relevance' | 'date' | 'match';

export interface JobListing {
  id: string;                 // provider's external job id (URL-encode when used in a path)
  source: string;             // lowercase provider id: 'jsearch' | 'fixture'
  title: string;
  company: string;
  description: string;        // list endpoints: plain-text snippet <= 500 chars; detail endpoint: full plain text <= 12000 chars
  url: string;                // posting/apply URL, '' when unknown
  location: string;
  isRemote?: boolean;
  employmentType?: string;    // provider value, e.g. 'FULLTIME' | 'PARTTIME' | 'CONTRACTOR' | 'INTERN'
  salaryMin?: number;         // annualized (YEAR) amount
  salaryMax?: number;         // annualized (YEAR) amount
  salaryCurrency?: string;    // ISO 4217, e.g. 'USD'
  postedDate: string;         // ISO 8601
  sourceTags?: string[];      // all sources this listing was merged from
}

export interface JobRef { source: string; jobId: string; }

export interface JobSearchFilters {
  remote?: boolean;
  salaryMin?: number;         // annual, integer >= 0
  sources?: string[];         // subset of SearchStatus.providers
  matchTier?: MatchTier;      // requires stored match results; unscored jobs are excluded while set
}

/** Why a provider/query call failed; details stay in the server logs. */
export type ProviderFailureReason = 'timeout' | 'rate_limited' | 'unavailable' | 'not_configured';

export interface ProviderFailure { provider: string; query: string; reason: ProviderFailureReason; }

export type MatchBreakdownKey = 'mustHaveSkills' | 'niceToHaveSkills' | 'experience' | 'domain' | 'roleFit';

export interface MatchBreakdownItem {
  key: MatchBreakdownKey;
  label: string;              // 'Must-have skills' | 'Nice-to-have skills' | 'Experience' | 'Domain' | 'Role fit'
  weight: number;             // 0.5 | 0.15 | 0.15 | 0.1 | 0.1
  maxPoints: number;          // 50 | 15 | 15 | 10 | 10
  score: number;              // sub-score 0-100 (integer)
  points: number;             // score * weight, rounded to 1 decimal; sum of points ~= overall
}

export interface JobMatchScore {
  jobId: string;
  source: string;
  jobTitle: string;
  company: string;
  overall: number;            // 0-100 integer
  tier: MatchTier;
  mustHaveSkills: number;     // 0-100
  niceToHaveSkills: number;   // 0-100
  experience: number;         // 0-100
  domain: number;             // 0-100
  roleFit: number;            // 0-100
  breakdown: MatchBreakdownItem[];   // always 5 items in the order of MatchBreakdownKey above
  matchedMustHaveSkills: string[];
  missingMustHaveSkills: string[];
  matchedNiceToHaveSkills: string[];
  missingNiceToHaveSkills: string[];
  fitInsight: string;         // exactly one sentence, <= 240 chars
  scoredAt: string;           // ISO 8601
}

export interface JobSearchResponse {
  jobs: JobListing[];         // description = snippet
  total: number;              // after hidden-job exclusion and filters, before pagination
  page: number;               // 1-based
  limit: number;
  hasMore: boolean;
  degraded: boolean;          // true when at least one provider/query call failed
  failures: ProviderFailure[];
  matches: Record<string, JobMatchScore>;  // key `${source}:${jobId}`; only jobs on this page that have a stored result
  searchedAt: string;
}

export interface PublicJobSearchResponse {
  jobs: JobListing[];         // description = snippet
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  degraded: boolean;
  message?: string;           // present when q is empty ("Enter a keyword to search jobs.") or no results ("No jobs found. Try a broader search.")
  providers: string[];        // registered sources, for the public source filter (critic fix C9)
}

export interface JobDetailResponse { job: JobListing; }  // description = full text

export interface SearchStatus {
  freeMatchAvailable: boolean;   // !freeMatchUsed && profileSectionsFilled >= profileSectionsRequired
  freeMatchUsed: boolean;
  profileSectionsFilled: number; // distinct ACTIVE SectionType values (0-10)
  profileSectionsRequired: number; // 3
  freeMatchJobLimit: number;     // 25
  paidMatchJobLimit: number;     // 50
  savedSearchesCount: number;
  savedJobsCount: number;
  hasPreviousSearch: boolean;    // lastSearch !== null
  lastSearch: { queries: string[]; filters: JobSearchFilters; searchedAt: string } | null;
  providers: string[];           // registered sources, e.g. ['jsearch'] or ['fixture']
}

export interface BuiltQueries {
  queries: string[];          // profileQueries then aiQueries, deduped case-insensitively, max 7
  profileQueries: string[];   // deterministic, from profile
  aiQueries: string[];        // 0-3 fast-model suggestions (only generated in the first-time flow, see 3.4)
}

export interface ChargeSummary {
  free: boolean;
  costCents: number;          // 0 when free
  promptTokens: number;
  completionTokens: number;
}

export interface SuggestQueriesResponse { suggestions: string[]; charge: ChargeSummary; }  // 0-3 suggestions, none duplicating existingQueries

export interface MatchEstimate {
  totalJobs: number;          // distinct refs received
  cachedJobs: number;         // requirements already extracted (no extraction cost)
  uncachedJobs: number;       // need LLM extraction (refs missing from the listing cache count here)
  alreadyScoredJobs: number;  // have a stored result; scoring again overwrites it
  free: boolean;              // this request would consume the one-time free match
  freeMatchUsed: boolean;
  freeMatchEligible: boolean; // profileSectionsFilled >= 3
  profileSectionsFilled: number;
  maxJobs: number;            // 25 when free, else 50
  estimatedCostCents: number; // 0 when free
  balanceCents: number;
  sufficientBalance: boolean; // true when free
}

export interface MatchCharge extends ChargeSummary { jobsMatched: number; cachedJobs: number; }

export interface MatchResponse {
  matches: JobMatchScore[];   // sorted by overall desc
  skipped: Array<{ source: string; jobId: string; reason: 'NOT_FOUND' | 'EXTRACTION_FAILED' }>;
  charge: MatchCharge;
}

export interface SavedJobSearch {
  id: string;                 // uuid
  name: string;
  queries: string[];
  filters: JobSearchFilters | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavedJob {
  id: string;                 // uuid
  source: string;
  jobId: string;
  job: JobListing;            // snapshot at save time (full description)
  savedAt: string;
  match: JobMatchScore | null;
}

export interface TailorCvResponse {
  cvId: string;
  cvName: string;
  created: boolean;           // true = new CV created from template, false = existing CV updated
  job: { jobTitle: string; companyName: string; jobDescription: string; jobPostUrl: string };
}

export type JobsErrorCode =
  | 'JOB_NOT_FOUND'           // 404
  | 'UNKNOWN_SOURCE'          // 400
  | 'PROVIDER_UNAVAILABLE'    // 503
  | 'MATCH_LIMIT_EXCEEDED'    // 400, details: { maxJobs }
  | 'MATCH_IN_PROGRESS'       // 409
  | 'SAVED_SEARCHES_LIMIT'    // 409, max 20 per user
  | 'SAVED_SEARCH_NOT_FOUND'  // 404
  | 'SAVED_JOBS_LIMIT'        // 409, max 200 per user
  | 'TAILOR_TARGET_INVALID'   // 400, exactly one of templateId / cvId required
  | 'FREE_MATCH_UNAVAILABLE'  // 409, expectFree was set but the free match cannot be granted (critic fix C6)
  | 'PROVIDER_BUDGET_EXCEEDED' // 429, too many provider calls for this user in a short window
  | 'TEMPLATE_NOT_FOUND'      // 404, tailor templateId is missing or not visible to the user
  | 'HIDDEN_JOBS_LIMIT';      // 409, max 2000 hidden jobs per user

// ==================== ERROR ENVELOPE (contract 3.2) ====================

/** Body produced by the backend `AllExceptionsFilter`; object errors are nested under `message`. */
export interface JobsApiErrorBody {
  statusCode: number;
  timestamp: string;
  path: string;               // e.g. '/api/v1/dashboard/jobs/match'
  message: string | {
    statusCode?: number;
    message: string | string[];
    error?: string;
    code?: JobsErrorCode;
    details?: Record<string, unknown>;
  };
}

// ==================== PUBLIC QUERY PARAMS (contract 3.3) ====================

/** Query params of `GET /api/v1/jobs/search`. */
export interface PublicJobSearchParams {
  q?: string;                 // trimmed, max 200
  page?: number;              // int 1..50, default 1
  limit?: number;             // int 1..50, default 20
  remote?: boolean;           // sent as 'true' | 'false'
  source?: string;            // registered source id
}

// ==================== REQUEST BODIES (contract 3.4) ====================

export interface SuggestQueriesRequest {
  existingQueries: string[];  // 0..20 items, each trimmed 1..200 chars
}

export interface DashboardSearchRequest {
  queries: string[];          // 1..10 items, each trimmed 2..200 chars; case-insensitive duplicates collapsed server-side
  filters?: JobSearchFilters; // nested DTO, validated (matchTier IsIn, sources each matches ^[a-z][a-z0-9-]{0,31}$, salaryMin int >= 0)
  sort?: JobSort;             // default 'relevance' (provider order); 'date' = postedDate desc; 'match' = stored overall desc, unscored last
  page?: number;              // int 1..50, default 1
  limit?: number;             // int 1..50, default 20
  refresh?: boolean;          // true bypasses the 15-minute per-(provider, query) cache
}

export interface MatchRequest {
  jobs: JobRef[];             // 1..50 refs, each source matches ^[a-z][a-z0-9-]{0,31}$, jobId 1..512 chars
  expectFree?: boolean;       // true: 409 FREE_MATCH_UNAVAILABLE instead of a paid fallback (critic fix C6)
}

export interface TailorCvRequest {
  templateId?: string;        // uuid: create a NEW CV from this template
  cvId?: string;              // uuid: write job fields onto this EXISTING CV
  cvName?: string;            // 1..120 chars, only used with templateId; default `${title} at ${company}` truncated to 120
}

export interface CreateSavedSearchRequest {
  name: string;               // trimmed 1..80; upsert by (user, name): same name overwrites queries/filters
  queries: string[];          // 1..10 items, each 2..200
  filters?: JobSearchFilters;
}
