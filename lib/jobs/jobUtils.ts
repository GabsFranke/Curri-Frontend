/**
 * Jobs For You runtime helpers (keys, tiers, formatting, error parsing,
 * degraded notices, run status, URL checks and encoding, schema.org JSON-LD).
 *
 * Dependency-free on purpose: it is imported by client components and by
 * server components (JSON-LD slot), so it must not pull in the axios client.
 */
import type {
  FeedItem,
  JobListing,
  JobMatchScore,
  JobsErrorCode,
  MatchRun,
  MatchTier,
  ProviderFailure,
  ProviderFailureReason,
  SearchRun,
} from "@/types/jobs.types";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// ==================== KEYS ====================

type JobKeySource =
  | Pick<JobListing, "source" | "id">
  | { source: string; jobId: string };

/**
 * Stable provider key `${source}:${jobId}` (public board list keys).
 * Accepts a `JobListing` (uses `id`) or anything carrying `jobId`
 * (`JobMatchScore`; `jobId` wins over a row `id`).
 */
export function jobKey(item: JobKeySource): string {
  const jobId = "jobId" in item ? item.jobId : item.id;
  return `${item.source}:${jobId}`;
}

/**
 * Case- and whitespace-insensitive query identity, the same as the backend
 * `queryKey` (`SearchDraft.aiQueryKeys` holds these).
 */
export function queryKey(query: string): string {
  return query.replace(/\s+/g, " ").trim().toLowerCase();
}

// ==================== RUN STATUS ====================

/** True while a search run is `queued` or `running` (keep polling). */
export function isSearchRunActive(
  run: Pick<SearchRun, "status"> | null | undefined
): boolean {
  return run?.status === "queued" || run?.status === "running";
}

/** True while a match run is `queued` or `running` (keep polling). */
export function isMatchRunActive(
  run: Pick<MatchRun, "status"> | null | undefined
): boolean {
  return run?.status === "queued" || run?.status === "running";
}

/**
 * Relative time for the toolbar's "Updated <relative time>": `just now`,
 * `1 minute ago`, `5 minutes ago`, `2 hours ago`, `3 days ago`. Future times
 * (clock skew) read as `just now`. Returns null for a missing or unparseable time.
 */
export function formatUpdatedAgo(
  iso: string | null | undefined,
  now: Date = new Date()
): string | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return null;

  const elapsed = Math.max(0, now.getTime() - time);
  const plural = (count: number, unit: string) =>
    `${count} ${unit}${count === 1 ? "" : "s"} ago`;

  if (elapsed < MINUTE_MS) return "just now";
  if (elapsed < HOUR_MS) return plural(Math.floor(elapsed / MINUTE_MS), "minute");
  if (elapsed < DAY_MS) return plural(Math.floor(elapsed / HOUR_MS), "hour");
  return plural(Math.floor(elapsed / DAY_MS), "day");
}

// ==================== MATCH TIERS ====================

/** Lower bounds (inclusive) of each tier; anything below `moderate` is weak. */
export const MATCH_TIER_THRESHOLDS = { strong: 80, moderate: 60 } as const;

/** Note under a description that is only the source's short excerpt. */
export const SHORT_DESCRIPTION_NOTE = "Short description: open the posting for full details";

/** Note in the match area of a job scored from a short excerpt. */
export const SHORT_DESCRIPTION_SCORE_NOTE = "Score based on a short description";

/** Whether the listing's description is only the source's short excerpt. */
export function hasShortDescription(job: Pick<JobListing, "descriptionComplete">): boolean {
  return job.descriptionComplete === false;
}

/**
 * Whether a match was scored from a short excerpt of the job's description.
 * A score made from a full description the user pasted is not.
 */
export function isScoreFromShortDescription(
  job: Pick<JobListing, "descriptionComplete">,
  match: Pick<JobMatchScore, "limitedDescription">,
  hasCustomDescription = false
): boolean {
  return match.limitedDescription === true || (hasShortDescription(job) && !hasCustomDescription);
}

/** Length limits of a pasted full description (as `cleanPastedDescription` leaves it), the same as the backend's. */
export const CUSTOM_DESCRIPTION_MIN_LENGTH = 200;
export const CUSTOM_DESCRIPTION_MAX_LENGTH = 12000;

/** C0 controls except tab and newline, plus DEL and the C1 block (the backend's set). */
const CONTROL_CHARACTERS = /[\x00-\x08\x0B-\x1F\x7F-\x9F]/g;

/**
 * A pasted description as the backend stores it (`sanitizeUntrustedText`):
 * CRLF and lone CR as newlines, control characters removed, three or more
 * newlines collapsed to two, trimmed. Its length is what the limits count.
 */
export function cleanPastedDescription(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_CHARACTERS, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Whether a job shows only a short excerpt and the user has not pasted its full description. */
export function needsFullDescription(item: Pick<FeedItem, "job" | "state">): boolean {
  return hasShortDescription(item.job) && item.state.hasCustomDescription !== true;
}

export function toMatchTier(overall: number): MatchTier {
  if (overall >= MATCH_TIER_THRESHOLDS.strong) return "strong";
  if (overall >= MATCH_TIER_THRESHOLDS.moderate) return "moderate";
  return "weak";
}

// ==================== POSTING AGE ====================

export interface AgeBucket {
  color: "success" | "warning" | "error";
  label: string;
}

/**
 * Age badge for a posting: under 7 days `success`, 7 to 20 days `warning`,
 * 21 days or more `error`. Labels: `Today`, `3d ago`, `2w ago`, `2mo ago`.
 * Future dates (clock skew) count as today. Returns null for an unparseable date.
 */
export function getAgeBucket(
  postedDate: string,
  now: Date = new Date()
): AgeBucket | null {
  const posted = new Date(postedDate).getTime();
  if (Number.isNaN(posted)) return null;

  const days = Math.max(0, Math.floor((now.getTime() - posted) / DAY_MS));
  const color = days < 7 ? "success" : days < 21 ? "warning" : "error";

  let label: string;
  if (days === 0) label = "Today";
  else if (days < 7) label = `${days}d ago`;
  else if (days < 30) label = `${Math.floor(days / 7)}w ago`;
  else label = `${Math.floor(days / 30)}mo ago`;

  return { color, label };
}

// ==================== SALARY ====================

const toPositiveAmount = (value: number | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;

function formatCompactAmount(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(amount);
  } catch {
    // Unknown ISO 4217 code: fall back to "<CODE> 120K".
    const value = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(amount);
    return `${currency} ${value}`;
  }
}

/**
 * Annual salary range in compact notation, e.g. `$120K - $150K/yr`,
 * `From $90K/yr`, `Up to $150K/yr`. Returns null when neither bound is set.
 */
export function formatSalaryRange(
  min: number | undefined,
  max: number | undefined,
  currency: string = "USD"
): string | null {
  const low = toPositiveAmount(min);
  const high = toPositiveAmount(max);
  const code = currency.trim().toUpperCase() || "USD";

  if (low !== null && high !== null) {
    const lowText = formatCompactAmount(Math.min(low, high), code);
    const highText = formatCompactAmount(Math.max(low, high), code);
    return lowText === highText
      ? `${lowText}/yr`
      : `${lowText} - ${highText}/yr`;
  }
  if (low !== null) return `From ${formatCompactAmount(low, code)}/yr`;
  if (high !== null) return `Up to ${formatCompactAmount(high, code)}/yr`;
  return null;
}

/** Minimum annual salary filter label in compact notation, e.g. `$100K+`. */
export function formatSalaryFloor(amount: number, currency: string = "USD"): string {
  return `${formatCompactAmount(Math.max(0, amount), currency)}+`;
}

/** Credit the exchange rate terms require wherever converted amounts are used. */
export const EXCHANGE_RATES_CREDIT = { label: "Rates By Exchange Rate API", href: "https://www.exchangerate-api.com" } as const;

type ConvertibleSalary = Pick<
  JobListing,
  "salaryMin" | "salaryMax" | "salaryCurrency" | "salaryMinUsd" | "salaryMaxUsd"
>;

/**
 * Whether the listing's salary was converted to USD: USD amounts exist and
 * the currency is not USD. Without a currency (the provider's default was
 * used), USD amounts that differ from the listed ones count as converted.
 */
export function isConvertedSalary(job: ConvertibleSalary): boolean {
  const minUsd = toPositiveAmount(job.salaryMinUsd ?? undefined);
  const maxUsd = toPositiveAmount(job.salaryMaxUsd ?? undefined);
  if (minUsd === null && maxUsd === null) return false;
  const currency = (job.salaryCurrency ?? "").trim().toUpperCase();
  if (currency) return currency !== "USD";
  return minUsd !== toPositiveAmount(job.salaryMin) || maxUsd !== toPositiveAmount(job.salaryMax);
}

/**
 * The USD equivalent of a converted salary, e.g. "about $15K to $20K USD a
 * year", "from about $15K USD a year"; null when the salary was not converted.
 */
export function formatConvertedSalary(job: ConvertibleSalary): string | null {
  if (!isConvertedSalary(job)) return null;
  const low = toPositiveAmount(job.salaryMinUsd ?? undefined);
  const high = toPositiveAmount(job.salaryMaxUsd ?? undefined);
  if (low !== null && high !== null) {
    const lowText = formatCompactAmount(Math.min(low, high), "USD");
    const highText = formatCompactAmount(Math.max(low, high), "USD");
    return lowText === highText ? `about ${lowText} USD a year` : `about ${lowText} to ${highText} USD a year`;
  }
  if (low !== null) return `from about ${formatCompactAmount(low, "USD")} USD a year`;
  return high !== null ? `up to about ${formatCompactAmount(high, "USD")} USD a year` : null;
}

// ==================== API ERRORS ====================
// `AllExceptionsFilter` nests object errors under `message`, so the axios
// interceptor's `ApiError.message` reads "[object Object]" for 402 and jobs
// domain errors. These helpers read `ApiError.errorData` instead (duck typed,
// so this module does not import the axios client).

type UnknownRecord = Record<string, unknown>;

const asRecord = (value: unknown): UnknownRecord | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;

function readApiError(err: unknown): {
  status: number | null;
  body: UnknownRecord | null;
  nested: UnknownRecord | null;
} {
  const error = asRecord(err);
  const body = asRecord(error?.errorData);
  const nested = asRecord(body?.message);
  const rawStatus = error?.statusCode ?? body?.statusCode;
  return {
    status: typeof rawStatus === "number" ? rawStatus : null,
    body,
    nested,
  };
}

const JOBS_ERROR_CODES: Record<JobsErrorCode, true> = {
  JOB_NOT_FOUND: true,
  UNKNOWN_SOURCE: true,
  PROVIDER_UNAVAILABLE: true,
  PROVIDER_BUDGET_EXCEEDED: true,
  MATCH_LIMIT_EXCEEDED: true,
  MATCH_IN_PROGRESS: true,
  FREE_MATCH_UNAVAILABLE: true,
  SEARCH_IN_PROGRESS: true,
  DRAFT_EMPTY: true,
  LOCATION_REQUIRED: true,
  RUN_NOT_FOUND: true,
  TAILOR_IN_PROGRESS: true,
  SAVED_SEARCHES_LIMIT: true,
  SAVED_SEARCH_NOT_FOUND: true,
  TAILOR_TARGET_INVALID: true,
  TEMPLATE_NOT_FOUND: true,
};

/** HTTP status of an API error (network errors arrive as 503), or null for any other error. */
export function getApiErrorStatus(err: unknown): number | null {
  return readApiError(err).status;
}

export function isJobsErrorCode(value: unknown): value is JobsErrorCode {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(JOBS_ERROR_CODES, value)
  );
}

/** The jobs domain `code` of an API error, or null for any other error. */
export function getJobsErrorCode(err: unknown): JobsErrorCode | null {
  const { body, nested } = readApiError(err);
  const code = nested?.code ?? body?.code;
  return isJobsErrorCode(code) ? code : null;
}

/** `details` of a jobs domain error, e.g. `{ maxJobs }` for MATCH_LIMIT_EXCEEDED. */
export function getJobsErrorDetails(err: unknown): UnknownRecord | null {
  const { body, nested } = readApiError(err);
  return asRecord(nested?.details) ?? asRecord(body?.details);
}

/**
 * A network error, 5xx or non-API error carries no jobs domain code: the
 * request may have taken effect server side after its response was lost, so
 * its outcome is unknown.
 */
export function isOutcomeUnknown(err: unknown): boolean {
  if (getJobsErrorCode(err) !== null) return false;
  const status = getApiErrorStatus(err);
  return status === null || status >= 500;
}

export interface InsufficientFundsInfo {
  /** Null when the backend did not send the amount. */
  requiredCents: number | null;
  availableCents: number | null;
  shortfallCents: number | null;
}

const toFiniteNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/**
 * Reads a 402 `InsufficientFundsException`. Returns null when `err` is not a
 * 402. Amounts come from `errorData.message.details` (current filter shape)
 * or `errorData.details` (flat shape); a missing shortfall is derived.
 */
export function parseInsufficientFunds(
  err: unknown
): InsufficientFundsInfo | null {
  const { status } = readApiError(err);
  if (status !== 402) return null;

  const details = getJobsErrorDetails(err);
  const requiredCents = toFiniteNumber(details?.requiredCents);
  const availableCents = toFiniteNumber(details?.availableCents);
  let shortfallCents = toFiniteNumber(details?.shortfallCents);
  if (shortfallCents === null && requiredCents !== null && availableCents !== null) {
    shortfallCents = Math.max(0, requiredCents - availableCents);
  }
  return { requiredCents, availableCents, shortfallCents };
}

const OBJECT_MESSAGE = "[object Object]";

function readMessage(value: unknown): string | null {
  if (typeof value === "string") {
    const text = value.trim();
    return text && text !== OBJECT_MESSAGE ? text : null;
  }
  if (Array.isArray(value)) {
    const text = value
      .filter((item): item is string => typeof item === "string")
      .join(" ")
      .trim();
    return text || null;
  }
  return null;
}

/** What a search without a Location needs (400 LOCATION_REQUIRED, or caught before the request). */
export const LOCATION_REQUIRED_MESSAGE = "Add the country you can work from under Location, then search.";

/** Codes whose backend text is replaced with a message written for users. */
const FRIENDLY_ERROR_MESSAGES: Partial<Record<JobsErrorCode, string>> = {
  PROVIDER_BUDGET_EXCEEDED:
    "You have run a lot of job searches in a short time. Please wait a few minutes and try again.",
  TEMPLATE_NOT_FOUND: "That template is no longer available. Choose another template.",
  SEARCH_IN_PROGRESS:
    "A search is already running. Its results will appear here when it finishes.",
  DRAFT_EMPTY: "Add at least one search query first.",
  LOCATION_REQUIRED: LOCATION_REQUIRED_MESSAGE,
  RUN_NOT_FOUND: "That search or scoring run could not be found. Please reload the page.",
  TAILOR_IN_PROGRESS:
    "A CV is already being tailored for this job. Please wait a moment and try again.",
};

/**
 * Human-readable message for any API error (never "[object Object]").
 * Some jobs domain codes get a friendly message; any other 429 gets a
 * friendly retry message instead of the throttler text.
 */
export function getJobsErrorMessage(
  err: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  const code = getJobsErrorCode(err);
  const friendly = code ? FRIENDLY_ERROR_MESSAGES[code] : undefined;
  if (friendly) return friendly;

  const { status, body, nested } = readApiError(err);
  if (status === 429) {
    return "Too many requests. Please wait a moment and try again.";
  }
  return (
    readMessage(nested?.message) ??
    readMessage(body?.message) ??
    readMessage(asRecord(err)?.message) ??
    fallback
  );
}

// ==================== DEGRADED RESULTS ====================

const DEGRADED_MESSAGES: Record<ProviderFailureReason, string> = {
  timeout:
    "Some job sources took too long to respond, so results may be incomplete. Try Refresh in a minute.",
  rate_limited:
    "Some job sources are getting too many requests, so results may be incomplete. Try Refresh in a few minutes.",
  unavailable:
    "Some job sources are unavailable right now, so results may be incomplete. Try Refresh later.",
  not_configured: "Some job sources are not available yet, so results may be incomplete.",
};

const DEGRADED_FALLBACK =
  "Some job sources did not respond, so results may be incomplete. Try Refresh in a minute.";

/**
 * Notice for a degraded search: specific when every failure has the same
 * known reason, generic for mixed, unknown or missing reasons.
 */
export function getDegradedMessage(failures: readonly ProviderFailure[]): string {
  const reasons = new Set<string>(failures.map((failure) => failure.reason));
  if (reasons.size !== 1) return DEGRADED_FALLBACK;
  const [reason] = reasons;
  return Object.prototype.hasOwnProperty.call(DEGRADED_MESSAGES, reason)
    ? DEGRADED_MESSAGES[reason as ProviderFailureReason]
    : DEGRADED_FALLBACK;
}

// ==================== URLS ====================

/** True only for absolute http(s) URLs. Provider URLs are untrusted: never open anything else. */
export function isHttpUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

/** Public detail page path; both segments are URL-encoded (JSearch ids contain `=` and `/`). */
export function getPublicJobPath(ref: JobKeySource): string {
  const jobId = "jobId" in ref ? ref.jobId : ref.id;
  return `/jobs/${encodeURIComponent(ref.source)}/${encodeURIComponent(jobId)}`;
}

/**
 * Defensive decode of a `[jobId]` route param: decodes only when it still
 * contains `%`, and returns the raw value when it is not valid percent-encoding.
 */
export function decodeJobIdParam(param: string): string {
  if (!param.includes("%")) return param;
  try {
    return decodeURIComponent(param);
  } catch {
    return param;
  }
}

// ==================== SCHEMA.ORG JSON-LD ====================

const EMPLOYMENT_TYPES: Record<string, string> = {
  FULLTIME: "FULL_TIME",
  PARTTIME: "PART_TIME",
  CONTRACTOR: "CONTRACTOR",
  CONTRACT: "CONTRACTOR",
  INTERN: "INTERN",
  INTERNSHIP: "INTERN",
  TEMPORARY: "TEMPORARY",
  TEMP: "TEMPORARY",
  VOLUNTEER: "VOLUNTEER",
  PERDIEM: "PER_DIEM",
  OTHER: "OTHER",
};

/** Provider employment type (`FULLTIME`, `full-time`, ...) to schema.org (`FULL_TIME`). */
export function toSchemaOrgEmploymentType(
  employmentType: string | undefined
): string | undefined {
  if (!employmentType) return undefined;
  const normalized = employmentType.toUpperCase().replace(/[^A-Z]/g, "");
  return EMPLOYMENT_TYPES[normalized];
}

/** schema.org `JobPosting` for the public detail page. */
export function buildJobPostingJsonLd(
  job: JobListing,
  canonicalUrl: string
): Record<string, unknown> {
  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: job.description,
    datePosted: job.postedDate,
    hiringOrganization: { "@type": "Organization", name: job.company },
  };

  const employmentType = toSchemaOrgEmploymentType(job.employmentType);
  if (employmentType) jsonLd.employmentType = employmentType;

  if (job.location) {
    jsonLd.jobLocation = { "@type": "Place", address: job.location };
  }
  if (job.isRemote) jsonLd.jobLocationType = "TELECOMMUTE";

  const minValue = toPositiveAmount(job.salaryMin);
  const maxValue = toPositiveAmount(job.salaryMax);
  if (minValue !== null || maxValue !== null) {
    const value: Record<string, unknown> = {
      "@type": "QuantitativeValue",
      unitText: "YEAR",
    };
    if (minValue !== null) value.minValue = minValue;
    if (maxValue !== null) value.maxValue = maxValue;
    jsonLd.baseSalary = {
      "@type": "MonetaryAmount",
      ...(job.salaryCurrency ? { currency: job.salaryCurrency } : {}),
      value,
    };
  }

  jsonLd.url = canonicalUrl;
  return jsonLd;
}

/**
 * JSON for an inline `<script type="application/ld+json">`. Escapes every `<`
 * so third-party job text cannot close the script tag (`</script>`).
 */
export function serializeJsonLd(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}
