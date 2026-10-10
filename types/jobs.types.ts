/**
 * Jobs For You: shared API contract types (v2, persistent job inbox).
 *
 * Mirrors the backend DTOs in `src/jobs/dto` and the `dto` folders under
 * `src/jobs/dashboard` (v2 plan sections 3.1 and 3.2). Field names are
 * camelCase on the wire. Money is in USD cents (up to 4 decimals), times
 * are ISO 8601 strings.
 *
 * Type-only module: `@/types` is not mapped in Jest, so runtime helpers live
 * in `lib/jobs/jobUtils.ts` and `lib/jobs/feedUrlState.ts`.
 */

// ==================== UNCHANGED FROM V1 (contract 3.1) ====================

export type MatchTier = 'strong' | 'moderate' | 'weak'; // strong >= 80, moderate >= 60, weak < 60

export interface JobListing {
  id: string;                 // provider external id (public URLs /jobs/[source]/[externalId])
  source: string;             // 'jsearch' | 'fixture'
  title: string;
  company: string;
  description: string;        // lists: plain-text snippet <= 500 chars; detail: full plain text <= 12000 chars
  url: string;                // http(s) or ''
  location: string;
  isRemote?: boolean;
  employmentType?: string;    // provider value, e.g. 'FULLTIME' | 'PARTTIME' | 'CONTRACTOR' | 'INTERN'
  salaryMin?: number;         // annualized
  salaryMax?: number;         // annualized
  salaryCurrency?: string;    // ISO 4217, e.g. 'USD'
  salaryPeriod?: SalaryPeriod | null;  // the period as posted (amounts stay annualized); null = yearly
  salaryMinUsd?: number | null;  // salaryMin as annual USD (daily exchange rates); null when it cannot be converted
  salaryMaxUsd?: number | null;  // salaryMax likewise
  postedDate: string;         // ISO 8601, '' when unknown
  sourceTags?: string[];
  seniority?: Seniority | null;          // derived from the title; absent in public search results
  minYearsExperience?: number | null;    // smallest years of experience the posting asks for, null when it states none
  // Location contract 1.6 (optional on the client: older responses and fixtures may lack them).
  locationRestrictions?: string[];       // ISO 3166-1 alpha-2 codes a remote posting is open to
  timezoneRestrictions?: number[];       // UTC offsets in hours (half hours allowed), e.g. [-3, 5.5]
  remoteScope?: RemoteScope | null;      // null = on-site
  expiresAt?: string | null;             // ISO 8601; an expired posting counts as stale
  attribution?: JobAttribution | null;   // set when the provider requires a visible credit (L4)
  syndicationAllowed?: boolean;          // false = no JobPosting JSON-LD and noindex on the public page
  descriptionComplete?: boolean;         // false = the description is only the source's short excerpt (Careerjet)
}

/**
 * Who can apply to a posting (L3): `worldwide` = remote, no restriction listed;
 * `restricted` = remote, open to `locationRestrictions` only; `unknown` = remote
 * without data (legacy rows).
 */
export type RemoteScope = 'worldwide' | 'restricted' | 'unknown';

/** Period a salary was posted for; `salaryMin`/`salaryMax` are annualized from it (hour x2080, day x260, week x52, month x12). */
export type SalaryPeriod = 'hour' | 'day' | 'week' | 'month' | 'year';

/** Period of the salary filter amount. */
export type SalaryFilterPeriod = 'month' | 'year';

/** Provider credit: "View on {name}" links to `url` (the provider's job page). */
export interface JobAttribution { name: string; url: string; }

// ==================== FILTERS (filters contract section 1) ====================

export type EmploymentType = 'FULLTIME' | 'PARTTIME' | 'CONTRACTOR' | 'INTERN';

export type Seniority = 'intern' | 'entry' | 'mid' | 'senior' | 'lead' | 'director';

/** Posted within 1, 3, 7, 14 or 30 days, or no limit. Absent = the view default (see `JobSearchFilters.datePosted`). */
export type DatePosted = 'day' | '3days' | 'week' | '2weeks' | 'month' | 'any';

/** `unscored` = no stored score. */
export type MatchTierFilter = MatchTier | 'unscored';

/**
 * Stored in the draft, saved searches and search runs; flattened into the
 * `GET feed` query. Every field is optional (absent = no filter). Free-text
 * lists: each item trimmed with whitespace collapsed, 1..60 chars, at most 20
 * items, deduplicated case-insensitively; empty lists are never stored.
 * Terms match whole words, case-insensitively.
 */
export interface JobSearchFilters {
  remote?: boolean;                  // true = remote only, false = on-site only
  employmentTypes?: EmploymentType[];
  seniorities?: Seniority[];
  maxYearsExperience?: number;       // int 0..20; postings that state no years are kept
  salaryMin?: number;                // integer >= 0 in salaryCurrency per salaryPeriod; postings without a convertible salary are kept
  salaryCurrency?: string;           // ISO 4217 with a known rate; absent = USD (only with salaryMin)
  salaryPeriod?: SalaryFilterPeriod; // absent = year (only with salaryMin)
  salaryRequired?: boolean;          // true = only postings that list a salary
  datePosted?: DatePosted;           // absent: view all keeps the last 60 days (and undated), other views any age
  hideStale?: boolean;               // true = drop "may be closed" postings
  hideViewed?: boolean;              // true = drop seen postings (view all only)
  hideApplied?: boolean;             // true = drop applied postings (view all only)
  matchTiers?: MatchTierFilter[];
  titleIncludes?: string[];          // title matches ANY term
  titleExcludes?: string[];          // title matches NO term
  keywordIncludes?: string[];        // title or description matches ANY term
  keywordExcludes?: string[];        // neither title nor description matches any term
  companies?: string[];              // company matches ANY term
  excludeCompanies?: string[];       // company matches NO term
  locations?: string[];              // location matches ANY term
  eligibleCountries?: string[];      // ISO codes, max 10: remote jobs open to them, worldwide jobs, on-site jobs there
  excludeWorldwide?: boolean;        // true = drop jobs open worldwide
  sources?: string[];                // API only (no UI, no URL key); each ^[a-z][a-z0-9-]{0,31}$
}

/**
 * Why a provider/query call failed; details stay in the server logs. A
 * source that is not set up (`not_configured`) is a fault of ours: it is
 * logged and never sent.
 */
export type ProviderFailureReason = 'timeout' | 'rate_limited' | 'unavailable';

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
  jobId: string;              // provider external id (as v1)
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
  breakdown: MatchBreakdownItem[];   // 5 items, MatchBreakdownKey order
  matchedMustHaveSkills: string[];
  missingMustHaveSkills: string[];
  matchedNiceToHaveSkills: string[];
  missingNiceToHaveSkills: string[];
  fitInsight: string;         // one sentence <= 240 chars (provisional deterministic text until the run's insight call finishes)
  limitedDescription?: boolean; // true = scored from a short excerpt of the description
  scoredAt: string;
}

export interface ChargeSummary {
  free: boolean;
  costCents: number;          // 0 when free
  promptTokens: number;
  completionTokens: number;
}

export interface MatchCharge extends ChargeSummary {
  jobsMatched: number;
  cachedJobs: number;
  freeMatchUsed?: boolean;    // this run consumed the one-time free match; false for paid runs and a released free claim; absent from older backends
}

export interface BuiltQueries {
  queries: string[];          // profileQueries then aiQueries, deduped case-insensitively
  profileQueries: string[];   // deterministic, from profile
  aiQueries: string[];        // fast-model suggestions (generated once while the free match is unused)
}

export interface MatchEstimate {
  totalJobs: number;          // distinct postingIds received that are in the user's feed
  cachedJobs: number;         // requirements already in JobRequirementsCache (fresh, not keyword fallback)
  uncachedJobs: number;
  alreadyScoredJobs: number;  // have a stored score; scoring again overwrites it
  free: boolean;              // this request would consume the one-time free match
  freeMatchUsed: boolean;
  freeMatchEligible: boolean; // profileSectionsFilled >= 3
  profileSectionsFilled: number;
  maxJobs: number;            // 25 when free, else 50
  estimatedCostCents: number; // 0 when free
  balanceCents: number;
  sufficientBalance: boolean; // true when free
}

export interface PublicJobSearchResponse {
  jobs: JobListing[];         // description = snippet
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  degraded: boolean;          // some source failed (a source that is not set up does not count)
  unavailable: boolean;       // every source failed and no job was returned: an outage, not "no results"
  message?: string;           // present when q is empty or there are no results
  providers: string[];        // registered sources, for the public source filter
}

export interface JobDetailResponse { job: JobListing; }  // description = full text

// ==================== NEW IN V2 (contract 3.1) ====================

/**
 * found = newest found first (default), posted = newest posted first,
 * match = best match first (unscored last), relevance = latest run first, in provider order.
 */
export type FeedSort = 'found' | 'posted' | 'match' | 'relevance';

export type FeedView = 'all' | 'saved' | 'applied' | 'hidden';

export interface JobState {
  firstFoundAt: string;
  lastFoundAt: string;
  seenAt: string | null;
  savedAt: string | null;
  hiddenAt: string | null;
  appliedAt: string | null;
  tailoredCvId: string | null;   // null when never tailored or that CV no longer exists
  hasCustomDescription?: boolean; // the user pasted the full description (scoring and tailoring use it)
}

export interface FeedItem {
  postingId: string;             // job_postings.id (uuid): the dashboard identity (D4)
  job: JobListing;               // feed: snippet description; detail: full description
  state: JobState;
  isNew: boolean;                // D11: entered the feed with the latest completed/partial run, not seen, not hidden
  isStale: boolean;              // D12 "May be closed"
  providerLastSeenAt: string;    // job_postings.last_seen_at
  match: JobMatchScore | null;
  scoreOutdated: boolean;        // D13; always false when match is null
  customDescription?: string | null;   // posting detail only: the full description the user pasted
}

export interface FeedCounts { new: number; saved: number; applied: number; hidden: number; }

export interface FeedResponse {
  items: FeedItem[];
  total: number;                 // rows matching view + filters, before paging
  page: number;                  // 1-based
  limit: number;
  hasMore: boolean;
  counts: FeedCounts;            // independent of filters and view
}

/** item.job.description = full text; the pasted description may come on the response or on the item. */
export interface PostingDetailResponse { item: FeedItem; customDescription?: string | null; }

export interface FeedFacetValue { value: string; count: number; }

/** `GET feed/facets?view=`: counts over the rows of one view (view condition only, no filters, no date rule). */
export interface FeedFacets {
  total: number;
  workplace: { remote: number; onsite: number };
  employmentTypes: Record<EmploymentType, number>;   // every key present, 0 allowed
  seniorities: Record<Seniority, number>;            // unclassified rows counted as 'mid'
  withSalary: number;
  matchTiers: Record<MatchTierFilter, number>;
  companies: FeedFacetValue[];   // top 100 by count desc, then value asc; '' excluded
  locations: FeedFacetValue[];   // top 100 likewise; '', 'Remote', 'Location not specified' excluded
  countries: FeedFacetValue[];   // ISO codes: restricted postings per listed country plus on-site postings per country; top 100
  worldwide: number;             // remote postings open worldwide
  reachUnknown: number;          // remote postings that do not say who can apply
}

export interface JobStateResponse { postingId: string; state: JobState; }

export interface SearchDraft {
  queries: string[];             // 0..10, deduped case-insensitively
  locations: string[];           // "Location": 0..3 ISO 3166-1 alpha-2 codes (uppercase); a search run needs one
  filters: JobSearchFilters;
  sort: FeedSort;
  aiQueryKeys: string[];         // queryKey() of queries that came from AI (suggest or initial build)
  updatedAt: string | null;      // null when the user never saved a draft
  providerRequests: number;      // D16: queries x locations x registered providers not fresh in the query log
}

export interface BuildQueriesResponse { built: BuiltQueries; draft: SearchDraft; }

export interface SuggestQueriesResponse { suggestions: string[]; charge: ChargeSummary; draft: SearchDraft; }

/**
 * Terminal states: `failed` = no source answered (every request failed, or
 * none is set up); `partial` = some requests failed and at least one source
 * answered, with or without jobs (0 postings possible); `completed` otherwise.
 */
export type SearchRunStatus = 'queued' | 'running' | 'completed' | 'partial' | 'failed';

export type MatchRunStatus = 'queued' | 'running' | 'completed' | 'failed';

/** `INTERRUPTED` = the worker stopped (lease lapsed), `INTERNAL` = an unexpected server error. */
export type RunErrorCode = 'INTERRUPTED' | 'INTERNAL';

export interface FreeMatchOutcome {
  status: 'requested' | 'started' | 'unavailable' | 'no_results';
  matchRunId: string | null;     // set when status = 'started'
  postingIds: string[];          // postings chosen for the free match (top N of this run by relevance, not hidden)
  reason: 'FREE_MATCH_UNAVAILABLE' | 'MATCH_IN_PROGRESS' | null;
}

export interface SearchRun {
  id: string;
  status: SearchRunStatus;
  queries: string[];
  locations: string[];           // snapshot of the draft's Location (ISO codes)
  filters: JobSearchFilters;
  refresh: boolean;
  providerCalls: number;         // provider requests made (query-log misses)
  postingsFound: number;         // distinct postings returned by this run (after dedup)
  newPostings: number;           // postings that entered the user's feed with this run
  failures: ProviderFailure[];
  error: RunErrorCode | null;
  freeMatch: FreeMatchOutcome | null;   // null unless autoFreeMatch was requested
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface SearchRunSummary {
  id: string;
  status: 'completed' | 'partial';
  startedAt: string;
  finishedAt: string;
  postingsFound: number;
  newPostings: number;
}

export interface SkippedPosting { postingId: string; reason: 'NOT_FOUND' | 'EXTRACTION_FAILED'; }

export interface MatchRun {
  id: string;
  status: MatchRunStatus;
  free: boolean;
  postingIds: string[];
  total: number;                 // postings to score (postingIds.length)
  scored: number;                // monotonic
  skipped: SkippedPosting[];     // monotonic
  charge: MatchCharge | null;    // null until terminal; free runs: costCents 0
  error: RunErrorCode | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface LatestSearchRunResponse { run: SearchRun | null; }

export interface ActiveMatchRunResponse { run: MatchRun | null; }

export interface SearchStatus {
  freeMatchAvailable: boolean;   // !freeMatchUsed && profileSectionsFilled >= profileSectionsRequired
  freeMatchUsed: boolean;
  profileSectionsFilled: number;
  profileSectionsRequired: number;   // 3
  freeMatchJobLimit: number;         // 25
  paidMatchJobLimit: number;         // 50
  savedSearchesCount: number;
  hasPreviousSearch: boolean;        // a completed or partial search run exists
  lastCompletedRun: SearchRunSummary | null;   // "Updated <relative time>" (D16)
  providers: string[];
}

export interface SavedJobSearch {
  id: string;                 // uuid
  name: string;
  queries: string[];
  locations: string[];        // ISO codes; empty = running it keeps the current draft's Location
  filters: JobSearchFilters | null;
  sort: FeedSort | null;
  aiQueryKeys: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TailorCvResponse {
  cvId: string;
  cvName: string;
  created: boolean;           // true = new CV from template
  reused: boolean;            // true = existing tailored CV returned, nothing written (D8)
  job: { jobTitle: string; companyName: string; jobDescription: string; jobPostUrl: string };
}

export type JobsErrorCode =
  | 'JOB_NOT_FOUND'            // 404: posting not in the user's feed; public: unknown job
  | 'UNKNOWN_SOURCE'           // 400: public endpoints only
  | 'PROVIDER_UNAVAILABLE'     // 503: public detail provider fallback failed
  | 'PROVIDER_BUDGET_EXCEEDED' // 429: details.retryAfterSeconds (search-run start)
  | 'MATCH_LIMIT_EXCEEDED'     // 400: details.maxJobs
  | 'MATCH_IN_PROGRESS'        // 409: an active match run (details.runId) or a billed suggestion is running
  | 'FREE_MATCH_UNAVAILABLE'   // 409: expectFree could not be honoured; never falls back to paid
  | 'SEARCH_IN_PROGRESS'       // 409: details.runId of the active search run
  | 'DRAFT_EMPTY'              // 400: search run or saved search with no draft queries
  | 'LOCATION_REQUIRED'        // 400: search run with no draft locations
  | 'UNKNOWN_CURRENCY'         // 400: salary filter or salary options in a currency without an exchange rate
  | 'RUN_NOT_FOUND'            // 404: run id unknown or owned by another user
  | 'TAILOR_IN_PROGRESS'       // 409: another tailor for the same posting is running
  | 'SAVED_SEARCHES_LIMIT'     // 409: max 20
  | 'SAVED_SEARCH_NOT_FOUND'   // 404
  | 'TAILOR_TARGET_INVALID'    // 400: exactly one of templateId / cvId
  | 'TEMPLATE_NOT_FOUND'       // 404
  | 'CV_NOT_FOUND'             // 404: tailor onto a cvId that is not the user's
  | 'ACCOUNT_NOT_FOUND';       // 404: no account row for the signed-in user

// ==================== ERROR ENVELOPE (v1 contract 3.2, unchanged) ====================

/** Body produced by the backend `AllExceptionsFilter`; object errors are nested under `message`. */
export interface JobsApiErrorBody {
  statusCode: number;
  timestamp: string;
  path: string;               // e.g. '/api/v1/dashboard/jobs/match-runs'
  message: string | {
    statusCode?: number;
    message: string | string[];
    error?: string;
    code?: JobsErrorCode;
    details?: Record<string, unknown>;
  };
}

// ==================== PUBLIC QUERY PARAMS (unchanged) ====================

/** Query params of `GET /api/v1/jobs/search`. */
export interface PublicJobSearchParams {
  q?: string;                 // trimmed, max 200
  page?: number;              // int 1..50, default 1
  limit?: number;             // int 1..50, default 20
  remote?: boolean;           // sent as 'true' | 'false'
  source?: string;            // registered source id
}

// ==================== REQUEST BODIES AND QUERY PARAMS (contract 3.2) ====================
// The backend rejects unknown keys with 400 (`forbidNonWhitelisted`).

/**
 * Query string of `GET /dashboard/jobs/feed` (wire form): the flattened
 * `JobSearchFilters`. Enum lists and `sources` are comma-joined; free-text
 * lists go out as repeated keys (`?titleExcludes=Senior&titleExcludes=Lead`)
 * because company names contain commas.
 */
export interface FeedQuery {
  view?: FeedView;            // default 'all'
  sort?: FeedSort;            // default 'found'
  page?: number;              // int 1..50, default 1
  limit?: number;             // int 1..50, default 20
  remote?: 'true' | 'false';  // parsed with toBooleanFlag
  employmentTypes?: string;   // comma-separated EmploymentType
  seniorities?: string;       // comma-separated Seniority
  maxYearsExperience?: number;   // int 0..20
  salaryMin?: number;         // int >= 0, in salaryCurrency per salaryPeriod
  salaryCurrency?: string;    // ISO 4217, default USD
  salaryPeriod?: SalaryFilterPeriod;   // default 'year'
  salaryRequired?: 'true' | 'false';
  datePosted?: DatePosted;
  hideStale?: 'true' | 'false';
  hideViewed?: 'true' | 'false';
  hideApplied?: 'true' | 'false';
  matchTiers?: string;        // comma-separated MatchTierFilter
  sources?: string;           // comma-separated, each ^[a-z][a-z0-9-]{0,31}$, max 10
  titleIncludes?: string[];   // repeated keys
  titleExcludes?: string[];
  keywordIncludes?: string[];
  keywordExcludes?: string[];
  companies?: string[];
  excludeCompanies?: string[];
  locations?: string[];
  eligibleCountries?: string; // comma-separated ISO codes, max 10
  excludeWorldwide?: 'true' | 'false';
}

export interface PutSearchDraftRequest {
  queries: string[];          // 0..10 items, each trimmed 2..200 chars
  locations?: string[];       // 0..3 ISO codes; default: keep current
  filters?: JobSearchFilters; // default {}
  sort?: FeedSort;            // default: keep current
}

export interface BuildQueriesRequest { mode?: 'seed' | 'replace'; }   // default 'seed'

export interface StartSearchRunRequest { refresh?: boolean; autoFreeMatch?: boolean; }

export interface MatchEstimateRequest { postingIds: string[]; }        // 1..50 uuids

export interface StartMatchRunRequest { postingIds: string[]; expectFree?: boolean; }   // 1..50 uuids, deduped server-side

export interface TailorCvRequest {
  templateId?: string;        // uuid: create a NEW CV from this template
  cvId?: string;              // uuid: write the job fields onto this EXISTING CV
  cvName?: string;            // 1..120, templateId only; default `${title} at ${company}`
  forceNew?: boolean;         // true = skip the D8 reuse check
}

export interface CreateSavedSearchRequest { name: string; }   // trimmed 1..80; snapshot of the server draft

/**
 * `GET dashboard/jobs/salary-options?currency=&period=`: currencies with a
 * rate (USD first) and 5 rounded amounts in `currency` per `period` (the
 * default currency when none was asked).
 */
export interface SalaryOptions {
  defaultCurrency: string;    // currency of the first draft Location, else USD
  currencies: string[];
  suggestions: number[];
}

/** `PUT postings/:postingId/description`: trimmed, control characters removed, 200..12000 chars. */
export interface PutPostingDescriptionRequest { text: string; }
