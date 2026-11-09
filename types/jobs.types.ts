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

export type MatchTier = 'strong' | 'moderate' | 'weak'; // strong >= 80, moderate >= 60, weak < 60 (the judge's anchors)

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
  syndicationAllowed?: boolean;          // true = the source's terms allow syndication or say nothing: the public page is indexed with JobPosting JSON-LD when the description is complete and the job is not "May be closed" (isIndexableJob)
  country?: string;                      // ISO 3166-1 alpha-2 code of an on-site posting's country, when known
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
  hideViewed?: boolean;              // true = drop seen postings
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
  includeUnknownReach?: boolean;     // true = with eligibleCountries, also keep remote jobs that don't say who can apply
  sources?: string[];                // API only (no UI, no URL key); each ^[a-z][a-z0-9-]{0,31}$
}

/**
 * Why a provider/query call failed; details stay in the server logs. A
 * source that is not set up (`not_configured`) is a fault of ours: it is
 * logged and never sent.
 */
export type ProviderFailureReason = 'timeout' | 'rate_limited' | 'unavailable';

export interface ProviderFailure { provider: string; query: string; reason: ProviderFailureReason; }

export type MatchRequirementKind = 'must' | 'nice';

/** One requirement of the posting, as the judge read it against the whole profile. */
export interface MatchRequirement {
  text: string;               // the requirement as extracted
  kind: MatchRequirementKind;
  met: boolean;
  evidence: string | null;    // the judge's evidence from the profile, if any
}

/** The judge's verdict on the experience the posting asks for. */
export type ExperienceVerdict = 'meets' | 'close' | 'below' | 'above' | 'not_stated';

export interface MatchExperience {
  verdict: ExperienceVerdict;
  note: string;               // the judge's note
  candidateYears: number | null;
  candidateLevel: string | null;
  requiredYears: number | null;
  requiredLevel: string | null;
}

/** The judge's verdict on how the role fits the candidate's main kind of work. */
export type RoleVerdict = 'match' | 'adjacent' | 'different';

export interface MatchRole {
  verdict: RoleVerdict;
  note: string;               // the judge's note
  category: string | null;    // the job's role category key, e.g. 'frontend', 'ml_ai'
}

export interface JobMatchScore {
  jobId: string;              // provider external id (as v1)
  source: string;
  jobTitle: string;
  company: string;
  overall: number;            // 0..100, the judge's score
  tier: MatchTier;
  requirements: MatchRequirement[];   // must first, then nice; [] for an older score
  experience: MatchExperience | null;
  role: MatchRole | null;
  summary: string;            // the judge's one-sentence reason (an older score's is not shown: its outdated chip says it)
  scoredAt: string;
}

/**
 * Why a score is outdated: `profile` = the profile changed since; `description`
 * = the content scored changed (a pasted description); `scorer` = an older
 * scorer made it, or it is in the old format.
 */
export type ScoreOutdatedReason = 'profile' | 'description' | 'scorer';

export interface ChargeSummary {
  free: boolean;
  costCents: number;          // 0 when free
  promptTokens: number;
  completionTokens: number;
}

export interface MatchCharge extends ChargeSummary {
  jobsMatched: number;
  cachedJobs: number;
  freeMatchUsed?: boolean;    // a free run that scored at least one job; false for paid runs; absent from older backends
  freeScoresUsed?: number;    // free scores this run took and kept (the jobs it did not score went back); absent from older backends
}

export interface BuiltQueries {
  queries: string[];          // the AI's list from the whole profile, at most 7
  aiQueries: string[];
}

export interface MatchEstimate {
  totalJobs: number;          // distinct postingIds received that are in the user's feed
  cachedJobs: number;         // requirements already in JobRequirementsCache (fresh, not keyword fallback)
  uncachedJobs: number;
  alreadyScoredJobs: number;  // have a stored score; scoring again overwrites it
  free: boolean;              // this request would use free scores (a run is all free or all paid)
  freeScoresLeft?: number;    // free scores left before this request; absent from older backends
  freeMatchUsed: boolean;     // no free score left
  freeMatchEligible: boolean; // the profile has at least one filled section
  profileSectionsFilled: number;
  maxJobs: number;            // the free scores left when free, else 50 for ids and 200 for filters/top
  estimatedCostCents: number; // 0 when free
  balanceCents: number;
  sufficientBalance: boolean; // true when free
}

/**
 * Jobs to score, resolved on the server: `ids` (1..50, request order; scored
 * jobs are scored again), `filters` (every unscored job of the feed with these
 * filters and view, best relevance first, at most 200) or `top` (the first
 * `n` of those, 1..200; filters default to none and view to `all`).
 * `matchTiers` is ignored. `outdated`: the scored, scorable jobs of the feed
 * with these filters and view (absent: no filters, view `all`; `matchTiers`
 * applies, since the rows are scored) whose score is outdated for one of
 * `reasons` (absent = `profile` and `scorer`), best relevance first, capped
 * like the others. `stacks`: every unscored job of these company stacks
 * (`FeedStack.key`, 1..50) in the `all` view with these filters, loaded on
 * screen or not, ordered by the keys then `sort`, left out and capped like
 * `filters`. It is a normal run the user starts: priced like any
 * other, and it may use the free match like any other.
 */
export type ScoreSelection =
  | { kind: 'ids'; postingIds: string[] }
  | { kind: 'filters'; filters: JobSearchFilters; view: FeedView }
  | { kind: 'top'; n: number; filters?: JobSearchFilters; view?: FeedView }
  | { kind: 'outdated'; reasons?: OutdatedSelectionReason[]; filters?: JobSearchFilters; view?: FeedView }
  | { kind: 'stacks'; stackKeys: string[]; filters: JobSearchFilters; view: 'all'; sort: FeedSort };

/**
 * The outdated reasons an "Outdated scores" run can re-score (a changed
 * description needs the user to paste the description first).
 */
export type OutdatedSelectionReason = Exclude<ScoreOutdatedReason, 'description'>;

export type ScoreSelectionKind = ScoreSelection['kind'];

/**
 * `POST match-runs/estimate` for a selection: the `MatchEstimate` fields over
 * the jobs a start would queue now (`totalJobs` = `selectedJobs`).
 */
export interface ScoreEstimate extends MatchEstimate {
  selectionKind: ScoreSelectionKind;
  selectedJobs: number;       // what a start would queue now
  matchingJobs: number;       // ids: distinct ids in the feed; filters/top: unscored jobs passing filters and view, before dedupe and cap
  alreadyQueuedJobs: number;  // waiting or scoring in the user's active runs: excluded, never charged twice
  unscorableJobs: number;     // not scorable (only a short description, or too little description): left out of every selection kind at no cost
  cap: number;                // 50 ids, 200 filters/top, the free scores left when free (== maxJobs)
  capped: boolean;            // more matched than the cap or n
  reservedCents: number;      // estimated cost of the user's queued and running paid runs
  availableCents: number;     // balance minus reservations, floored at 0
  affordableJobs: number;     // largest relevance-order prefix whose estimate fits availableCents
  queueAhead: { runs: number; jobs: number };   // bulk-lane work a new run would wait behind
}

/** `GET score-settings`: auto-score after each search, within a per-search limit. */
export interface ScoreSettings {
  autoScore: boolean;
  limitCents: number;         // per-search estimated spend cap
  minLimitCents: number;      // 10
  maxLimitCents: number;      // 500
  maxJobsPerSearch: number;   // 200
  updatedAt: string | null;   // null until the user saves the settings once
}

/** `PUT score-settings`: at least one field. */
export interface PutScoreSettingsRequest { autoScore?: boolean; limitCents?: number; }

/** `PUT score-settings` answer: queued paid auto runs cancelled (AUTO_SCORE_OFF) when auto-score was turned off. */
export interface PutScoreSettingsResponse extends ScoreSettings { cancelledRunIds: string[]; }

/** The structured requirements extracted from a posting (the requirements cache); fresh rows only. */
export interface JobRequirements {
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  minYearsExperience: number;   // 0 = not stated
  seniority: 'entry' | 'junior' | 'mid' | 'senior' | 'lead' | 'executive';
}

/** A posting's place in the user's scoring queue: in a queued run, or in the running run and not done yet. */
export type PostingScoringState = 'queued' | 'scoring';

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
  isNew: boolean;                // D11: entered the feed with the latest completed/partial run, not seen, not hidden, not applied
  isStale: boolean;              // D12 "May be closed"
  match: JobMatchScore | null;
  scoreOutdated: boolean;        // D13; always false when match is null
  outdatedReason: ScoreOutdatedReason | null;   // null when the score is not outdated
  scorable?: boolean;            // false: only the source's short description and none pasted, or too little description; every Score refuses it (422 DESCRIPTION_TOO_SHORT), selections leave it out. Absent from older responses: read as scorable (check `=== false`)
  customDescription?: string | null;   // posting detail only: the full description the user pasted
  // Scoring control (optional on the client: older responses and fixtures may lack them).
  requirements?: JobRequirements | null;      // skills and years from the requirements cache; null whenever no fresh extraction is cached (it can turn null again)
  scoring?: PostingScoringState | null;       // null: not waiting to be scored
  scoringRunId?: string | null;               // the match run that holds it while `scoring` is set
}

export interface FeedCounts { new: number; saved: number; applied: number; hidden: number; }

/**
 * One company's jobs on a stacked feed page (`stack=true`). A stack sits
 * where its best job falls under the sort, and its jobs keep that order.
 */
export interface FeedStack {
  key: string;                   // the company key (case, accents and trailing legal words folded), or `posting:<postingId>` for a job never stacked
  company: string;               // the first job's company as posted
  total: number;                 // every job of the stack matching view + filters
  postingIds: string[];          // the jobs of the stack this page holds (the first 5), in order; their items are in `items`
}

export interface FeedResponse {
  items: FeedItem[];             // stacked: every held job of the page, each stack's jobs together and in order
  total: number;                 // rows matching view + filters, before paging (jobs, also when stacked)
  page: number;                  // 1-based
  limit: number;                 // stacked: stacks per page
  hasMore: boolean;              // stacked: more stacks after this page
  counts: FeedCounts;            // independent of filters and view
  stacks?: FeedStack[];          // stacked pages only: the page's stacks, in order
  stackTotal?: number;           // stacked pages only: stacks matching view + filters (the pages are over stacks)
}

/** How a visitor's search went (`GET job-board/feed`); all false for the latest jobs. */
export interface BoardSearchState {
  pending: boolean;              // some job site is still being asked: ask again for the rest
  degraded: boolean;             // nothing pending, and some job site failed
  unavailable: boolean;          // nothing pending, a job site failed and none answered
}

/** A public board feed page: a `FeedResponse` without `counts` (a visitor has no saved, applied or hidden jobs). */
export interface BoardFeedResponse extends Omit<FeedResponse, 'counts'> {
  counts?: FeedCounts;
  search?: BoardSearchState;
  baseCapped?: boolean;          // the base set hit its cap (the newest 2,000 jobs): `total` counts within it; absent = false
  baseTotal?: number;            // jobs in the base set the list draws from (deduplicated, before filters); absent from older backends
}

/** `GET job-board/stats`: what a visitor can find on the board, recomputed every 30 minutes. */
export interface BoardStats {
  jobs: number;                  // open jobs that pass the board's rule
  companies: number;             // distinct companies among them (names folded, placeholders left out)
  checkedAt: string | null;      // the oldest last run among the company job board sites; null before any
  computedAt: string;
  ageHistogram?: number[];       // exactly 60 counts: index d = open jobs d days old; absent from older backends
  countries?: Record<string, number>; // open jobs per country: uppercase alpha-2 code to a whole count; absent from older backends
  placeless?: number;            // open jobs with no place on the map; absent from older backends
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
  aiQueryReasons: Record<string, string>;   // queryKey() -> why the AI suggested it; server-owned (PUT never sends it)
  updatedAt: string | null;      // null when the user never saved a draft
  providerRequests: number;      // D16: queries x locations x registered providers not fresh in the query log
}

/**
 * `POST queries/build`: `charge` in the suggest response's shape, null when
 * nothing was charged (the free match unused, a cached list that still
 * matches the profile, or no call).
 */
export interface BuildQueriesResponse { built: BuiltQueries; draft: SearchDraft; charge: ChargeSummary | null; }

export interface SuggestQueriesResponse { suggestions: string[]; charge: ChargeSummary; draft: SearchDraft; }

/**
 * Terminal states: `failed` = no source answered (every request failed, or
 * none is set up); `partial` = some requests failed and at least one source
 * answered, with or without jobs (0 postings possible); `completed` otherwise.
 */
export type SearchRunStatus = 'queued' | 'running' | 'completed' | 'partial' | 'failed';

export type MatchRunStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

/** `INTERRUPTED` = the worker stopped (lease lapsed), `INTERNAL` = an unexpected server error. */
export type RunErrorCode = 'INTERRUPTED' | 'INTERNAL';

/**
 * Why a match run failed or was cancelled: the search run codes, plus
 * `INSUFFICIENT_BALANCE` (nothing affordable when it started), `COST_LIMIT`
 * (nothing fit the cost the user agreed to), `CANCELLED` (by the user),
 * `AUTO_SCORE_OFF` (a queued auto run when auto-score was turned off) and
 * `EXPIRED` (queued too long).
 */
export type MatchRunErrorCode =
  | RunErrorCode
  | 'INSUFFICIENT_BALANCE'
  | 'COST_LIMIT'
  | 'CANCELLED'
  | 'AUTO_SCORE_OFF'
  | 'EXPIRED';

/**
 * `manual` = the Score dialog, `card` = a job's own Score button, `auto` =
 * after a search run, `refresh` = the page's refresh of outdated scores
 * (newer backends; older ones report it as `manual`).
 */
export type MatchRunOrigin = 'manual' | 'card' | 'auto' | 'refresh';

/** Runs of a lane go one at a time in order; the two lanes run side by side. */
export type MatchRunLane = 'bulk' | 'single';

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
  freeMatch: FreeMatchOutcome | null;   // null unless the free match was requested (or started by auto-score)
  autoScore?: AutoScoreOutcome | null;  // null when auto-score was off at start or the run predates it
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

/**
 * What auto-score did after a search run (`status: requested` until stored).
 * Counts add up: `candidates = inOtherRuns + queued + leftUnscored`. "Only in
 * other runs" is reported as `skipped`/`no_candidates` with `inOtherRuns > 0`.
 * `remainingSelection` scores what was left (top unscored jobs of the run's
 * filters); null for `disabled` and `profile_incomplete`.
 */
export interface AutoScoreOutcome {
  status: 'requested' | 'queued' | 'skipped' | 'not_started';
  skipReason:
    | 'disabled'
    | 'no_candidates'
    | 'insufficient_balance'
    | 'limit_too_low'
    | 'queue_full'
    | 'profile_incomplete'
    | null;
  matchRunId: string | null;
  limitCents: number;            // the limit applied
  candidates: number;            // found by this run, unscored, pass the filters, not hidden, scorable
  inOtherRuns: number;           // of those, already waiting or scoring (the free match included)
  unscorable: number;            // cannot be scored: only a short description from the source, or too little description
  queued: number;                // put in the auto run
  leftUnscored: number;
  stoppedBy: 'cost_limit' | 'balance' | 'job_cap' | 'queue_cap' | null;
  estimatedCostCents: number;
  requiredCents: number | null;  // estimate of the first candidate (insufficient_balance, limit_too_low)
  balanceCents: number | null;
  availableCents: number | null; // balance minus reservations, floored at 0
  remainingSelection: { kind: 'top'; n: number; filters: JobSearchFilters; view: 'all' } | null;
  run: { status: MatchRunStatus; scored: number; skipped: number; costCents: number | null } | null;
}

export type SkippedReason =
  | 'NOT_FOUND'
  | 'EXTRACTION_FAILED'
  | 'INSUFFICIENT_BALANCE'
  | 'HIDDEN'
  | 'COST_LIMIT'
  | 'SHORT_DESCRIPTION';         // no longer scorable when its run started (its pasted full description was removed)

export interface SkippedPosting { postingId: string; reason: SkippedReason; }

export interface MatchRun {
  id: string;
  status: MatchRunStatus;
  origin: MatchRunOrigin;
  lane: MatchRunLane;
  queuePosition: number | null;  // 1-based among the queued runs of its lane; null unless queued
  estimatedCostCents: number | null;   // balance reserved while queued or running; null when free
  searchRunId: string | null;    // the search run that queued an auto run
  free: boolean;
  postingIds: string[];
  total: number;                 // postings to score (postingIds.length)
  scored: number;                // monotonic
  skipped: SkippedPosting[];     // monotonic
  charge: MatchCharge | null;    // null until terminal (also set when cancelled); free runs: costCents 0
  error: MatchRunErrorCode | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface LatestSearchRunResponse { run: SearchRun | null; }

/**
 * `GET match-runs/active`: `runs` = every queued or running run, the bulk
 * lane first, then the single lane, each the running run then queue order;
 * `run` = the running bulk run, else the running single run, else the first queued.
 */
export interface ActiveMatchRunResponse { run: MatchRun | null; runs: MatchRun[]; }

/** `POST postings/:postingId/score` (202): the posting's place in the run that holds it. */
export interface PostingScoreResponse { postingId: string; scoring: PostingScoringState; run: MatchRun; }

/**
 * `POST postings/manual` (202): the card's answer, or no run (`scoring` and
 * `run` null) when the same text was pasted and scored before and that score
 * is current: nothing was queued or charged.
 */
export interface ManualPostingScoreResponse {
  postingId: string;
  scoring: PostingScoringState | null;
  run: MatchRun | null;
}

export interface SearchStatus {
  freeScoresLeft?: number;       // 0..freeScoresTotal: any Score uses them first; absent from older backends
  freeScoresTotal?: number;      // 25
  freeMatchAvailable: boolean;   // freeScoresLeft > 0 && profileSectionsFilled >= profileSectionsRequired
  freeMatchUsed: boolean;        // freeScoresLeft === 0
  profileSectionsFilled: number;
  profileSectionsRequired: number;   // 1: a score needs a profile to compare with
  freeMatchJobLimit: number;         // 25 (freeScoresTotal)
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
  | 'MATCH_IN_PROGRESS'        // 409: suggest only, another query suggestion is in flight (older backends: an active match run, details.runId)
  | 'FREE_MATCH_UNAVAILABLE'   // 409: expectFree could not be honoured; never falls back to paid
  | 'MATCH_QUEUE_FULL'         // 409: details { maxRuns, maxJobs } waiting or scoring per user
  | 'NOTHING_TO_SCORE'         // 409: details { alreadyQueued, runId?, unscorable? }: every job is already waiting or scoring, or cannot be scored
  | 'ESTIMATE_CHANGED'         // 409: details.estimatedCostCents differs from the maxCostCents sent
  | 'RUN_NOT_CANCELLABLE'      // 409: details.status; only queued runs can be cancelled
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
  | 'ACCOUNT_NOT_FOUND'        // 404: no account row for the signed-in user
  | 'DESCRIPTION_TOO_SHORT'    // 422: the card's Score of a job that only has a short description (FeedItem.scorable false)
  | 'MANUAL_POSTINGS_LIMIT'    // 409: details.maxPostings; the user keeps that many pasted jobs and this text is not one of them
  | 'PROFILE_EMPTY';           // 422: a score with no filled profile section (a score compares the job with the profile), or a suggestion with nothing described and nothing in the profile to suggest from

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
  includeUnknownReach?: 'true' | 'false';
  stack?: boolean;            // one page of company stacks (`FeedResponse.stacks`); honored only in the all view without `companies`
  stackKey?: string;          // all view only: the jobs of one stack (`FeedStack.key`), a flat page (never with `stack`)
  // Client only, never sent: which list the query is for (SWR keys of the inbox and the public board differ).
  scope?: 'member' | 'board';
  // Public board only: its search words (repeated keys) and Location (comma-separated ISO codes).
  q?: string[];
  where?: string;
}

export interface PutSearchDraftRequest {
  queries: string[];          // 0..10 items, each trimmed 2..200 chars
  locations?: string[];       // 0..3 ISO codes; default: keep current
  filters?: JobSearchFilters; // default {}
  sort?: FeedSort;            // default: keep current
}

export interface BuildQueriesRequest { mode?: 'seed' | 'replace'; }   // default 'seed'

export interface StartSearchRunRequest { refresh?: boolean; }

/**
 * `POST feed/board-import`: the public board's search whose jobs join the
 * inbox (words, Location as ISO codes, and the filters the board takes);
 * an empty body brings the board's latest jobs.
 */
export interface BoardImportRequest extends Omit<JobSearchFilters, 'hideViewed' | 'matchTiers' | 'sources'> {
  q?: string[];
  where?: string[];
}

/** `POST feed/board-import` answer: the jobs added to the inbox (jobs already there are left as they are). */
export interface BoardImportResponse { added: number; }

export interface MatchEstimateRequest { selection: ScoreSelection; }

/**
 * `maxCostCents` is the consent guard: the raw `estimatedCostCents` of the
 * estimate the user confirmed (never a rounded value); a higher cost, or a
 * paid estimate that turned free, answers 409 ESTIMATE_CHANGED.
 */
export interface StartMatchRunRequest { selection: ScoreSelection; expectFree?: boolean; maxCostCents?: number; }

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

/**
 * `POST postings/manual`: a job the user pasted on the New CV page. Strings are
 * trimmed and stripped of control characters; description 200..12000 chars,
 * title and company at most 300, url at most 2048 (kept only when http(s)).
 * `score: false` only stores the posting: no run is queued (`run` null).
 */
export interface ScoreManualPostingRequest {
  title?: string;
  company?: string;
  description: string;
  url?: string;
  /** Default true. */
  score?: boolean;
}
