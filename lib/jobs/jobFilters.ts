/**
 * Jobs For You filters (filters contract sections 1 and 3.3): allowed values
 * and their labels, defensive normalization of stored filters, the categories
 * of the filters dialog and the removable chips of the active filters (one
 * per value, and grouped per field for the toolbar).
 *
 * Pure (no React): shared by the URL state, the draft mirroring, the filter
 * bar, the filters dialog and the saved search summaries.
 */
import type {
  DatePosted,
  EmploymentType,
  FeedSort,
  FeedView,
  JobListing,
  JobRequirements,
  JobSearchFilters,
  MatchTierFilter,
  SalaryFilterPeriod,
  Seniority,
} from "@/types/jobs.types";
import { COUNTRY_CODES, countryName, normalizeCountryCodes, sortByCountryName } from "./countries";
import { MATCH_TIER_THRESHOLDS, formatSalaryFloor, toSchemaOrgEmploymentType } from "./jobUtils";

// ==================== VALUES AND LABELS ====================

export const EMPLOYMENT_TYPES: readonly EmploymentType[] = ["FULLTIME", "PARTTIME", "CONTRACTOR", "INTERN"];
export const SENIORITIES: readonly Seniority[] = ["intern", "entry", "mid", "senior", "lead", "director"];
export const DATE_POSTED_VALUES: readonly DatePosted[] = ["day", "3days", "week", "2weeks", "month", "any"];
export const MATCH_TIER_FILTERS: readonly MatchTierFilter[] = ["strong", "moderate", "weak", "unscored"];
export const SORT_VALUES: readonly FeedSort[] = ["found", "posted", "match", "relevance"];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULLTIME: "Full-time",
  PARTTIME: "Part-time",
  CONTRACTOR: "Contract",
  INTERN: "Internship",
};

export const SENIORITY_LABELS: Record<Seniority, string> = {
  intern: "Intern",
  entry: "Entry level",
  mid: "Mid level",
  senior: "Senior",
  lead: "Lead / Staff / Principal",
  director: "Director / Executive",
};

export const DATE_POSTED_LABELS: Record<DatePosted, string> = {
  day: "Past 24 hours",
  "3days": "Past 3 days",
  week: "Past week",
  "2weeks": "Past 2 weeks",
  month: "Past month",
  any: "Any time",
};

export const MATCH_TIER_FILTER_LABELS: Record<MatchTierFilter, string> = {
  strong: "Strong match",
  moderate: "Moderate match",
  weak: "Weak match",
  unscored: "Not scored",
};

/** Score range of each tier, e.g. `80+` (`MATCH_TIER_THRESHOLDS`). */
export const MATCH_TIER_RANGES: Record<Exclude<MatchTierFilter, "unscored">, string> = {
  strong: `${MATCH_TIER_THRESHOLDS.strong}+`,
  moderate: `${MATCH_TIER_THRESHOLDS.moderate}-${MATCH_TIER_THRESHOLDS.strong - 1}`,
  weak: `under ${MATCH_TIER_THRESHOLDS.moderate}`,
};

export const SORT_LABELS: Record<FeedSort, string> = {
  found: "Recently found",
  posted: "Recently posted",
  match: "Best match",
  relevance: "Search relevance",
};

/** Limits of every free-text list, the same as the backend's. */
export const MAX_FILTER_TERMS = 20;
export const MAX_FILTER_TERM_LENGTH = 60;
export const MAX_YEARS_EXPERIENCE = 20;
/** Limit of `eligibleCountries`, the same as the backend's. */
export const MAX_ELIGIBLE_COUNTRIES = 10;

/** Chip label of `maxYearsExperience`. */
export function formatMaxYears(years: number): string {
  return years === 0 ? "No experience required" : `Up to ${years} yrs experience`;
}

const hasKey = (record: object, key: string) => Object.prototype.hasOwnProperty.call(record, key);

/**
 * "Senior · 5+ years experience" for a posting, from the stored seniority and
 * minimum years; null when neither is known.
 */
export function describeExperience(
  job: Pick<JobListing, "seniority" | "minYearsExperience">
): string | null {
  const parts: string[] = [];
  if (typeof job.seniority === "string" && hasKey(SENIORITY_LABELS, job.seniority)) {
    parts.push(SENIORITY_LABELS[job.seniority]);
  }
  const years = job.minYearsExperience;
  if (typeof years === "number" && Number.isInteger(years) && years >= 0) {
    parts.push(years === 0 ? "No experience required" : `${years}+ ${years === 1 ? "year" : "years"} experience`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Labels of the seniority levels of extracted requirements (`JobRequirements.seniority`). */
export const REQUIRED_SENIORITY_LABELS: Record<JobRequirements["seniority"], string> = {
  entry: "Entry level",
  junior: "Junior",
  mid: "Mid level",
  senior: "Senior",
  lead: "Lead / Staff / Principal",
  executive: "Director / Executive",
};

/**
 * "Senior · 5+ years experience" from a job's extracted requirements: their
 * seniority, and their years when they state any (above 0), else the
 * listing's. A listing's 0 years ("No experience required") is left out
 * next to a seniority above entry level, which it would contradict. Null
 * without requirements (use `describeExperience`).
 */
export function describeRequiredExperience(
  requirements: Pick<JobRequirements, "seniority" | "minYearsExperience"> | null | undefined,
  job: Pick<JobListing, "minYearsExperience">
): string | null {
  if (!requirements) return null;
  const parts: string[] = [];
  const seniority = hasKey(REQUIRED_SENIORITY_LABELS, requirements.seniority) ? requirements.seniority : null;
  if (seniority) parts.push(REQUIRED_SENIORITY_LABELS[seniority]);
  const years = requirements.minYearsExperience > 0 ? requirements.minYearsExperience : job.minYearsExperience;
  if (typeof years === "number" && Number.isInteger(years) && years > 0) {
    parts.push(`${years}+ ${years === 1 ? "year" : "years"} experience`);
  } else if (years === 0 && (seniority === null || seniority === "entry")) {
    parts.push("No experience required");
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Seniorities a job's experience chip names when the posting states no years (mid level says nothing). */
const CHIP_SENIORITIES: readonly Seniority[] = ["intern", "entry", "senior", "lead", "director"];

/**
 * The experience chip of a posting: "5+ yrs" for its minimum years, "No
 * experience" for 0, else the seniority label (not for mid level); null when
 * neither is known. `describeExperience` gives the full text.
 */
export function formatExperienceChip(
  job: Pick<JobListing, "seniority" | "minYearsExperience">
): string | null {
  const years = job.minYearsExperience;
  if (typeof years === "number" && Number.isInteger(years) && years >= 0) {
    return years === 0 ? "No experience" : `${years}+ yrs`;
  }
  const { seniority } = job;
  return typeof seniority === "string" && CHIP_SENIORITIES.includes(seniority) ? SENIORITY_LABELS[seniority] : null;
}

const SCHEMA_ORG_EMPLOYMENT_TYPES: Record<string, EmploymentType> = {
  FULL_TIME: "FULLTIME",
  PART_TIME: "PARTTIME",
  CONTRACTOR: "CONTRACTOR",
  INTERN: "INTERN",
};

/**
 * A provider employment type (`FULLTIME`, `full-time`, `Contract`,
 * `INTERNSHIP`, ...) as one of the filter's types, or null for any other
 * type (temporary, volunteer, ...) and a missing one.
 */
export function toEmploymentType(employmentType: string | undefined): EmploymentType | null {
  const type = toSchemaOrgEmploymentType(employmentType);
  return type && hasKey(SCHEMA_ORG_EMPLOYMENT_TYPES, type) ? SCHEMA_ORG_EMPLOYMENT_TYPES[type] : null;
}

/** Labels of the schema.org employment types the filter does not offer. */
const OTHER_EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  TEMPORARY: "Temporary",
  VOLUNTEER: "Volunteer",
  PER_DIEM: "Per diem",
  OTHER: "Other",
};

/**
 * A provider employment type for display: the filter's label for its four
 * types ("Full-time", "Part-time", "Contract", "Internship"), else
 * "Temporary", "Volunteer", "Per diem" or "Other"; null for a missing or
 * unknown type.
 */
export function formatEmploymentType(employmentType: string | undefined): string | null {
  const type = toEmploymentType(employmentType);
  if (type) return EMPLOYMENT_TYPE_LABELS[type];
  const schemaType = toSchemaOrgEmploymentType(employmentType);
  return schemaType && hasKey(OTHER_EMPLOYMENT_TYPE_LABELS, schemaType) ? OTHER_EMPLOYMENT_TYPE_LABELS[schemaType] : null;
}

/** Who can apply to a remote posting (L3); see `getEligibility`. */
export type Eligibility =
  | { scope: "worldwide" }
  | { scope: "restricted"; countries: string[] }   // English names, alphabetical
  | { scope: "unknown" };

/**
 * Who can apply, from `remoteScope` and `locationRestrictions`: anyone
 * (worldwide), candidates in the listed countries (restricted), or not stated
 * (unknown, also a restricted posting without a valid code). Null for on-site
 * postings and listings without the field.
 */
export function getEligibility(
  job: Pick<JobListing, "remoteScope" | "locationRestrictions">
): Eligibility | null {
  switch (job.remoteScope) {
    case "worldwide":
      return { scope: "worldwide" };
    case "restricted": {
      const codes = normalizeCountryCodes(job.locationRestrictions, COUNTRY_CODES.length);
      return codes.length > 0
        ? { scope: "restricted", countries: sortByCountryName(codes).map(countryName) }
        : { scope: "unknown" };
    }
    case "unknown":
      return { scope: "unknown" };
    default:
      return null;
  }
}

const MINUTES_PER_DAY = 24 * 60;

/** A posting whose time zones cover this much of the 24 h clock accepts any time zone. */
export const ANY_TIME_ZONE_MINUTES = 23 * 60;

/** "UTC-3", "UTC+5:30", "UTC+0". */
export function formatUtcOffset(offset: number): string {
  const sign = offset < 0 ? "-" : "+";
  const totalMinutes = Math.round(Math.abs(offset) * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `UTC${sign}${hours}${minutes > 0 ? `:${String(minutes).padStart(2, "0")}` : ""}`;
}

/** Clock position of an offset on the 24 h circle, in minutes 0..1439 (UTC+14 and UTC-10 share one). */
const clockMinutes = (offset: number) =>
  ((Math.round(offset * 60) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;

/** The conventional offsets (-12..+14) at a clock position: one, or two between UTC+12 and UTC+14. */
const offsetsAt = (minutes: number) =>
  [minutes / 60, minutes / 60 - 24].filter((offset) => offset >= -12 && offset <= 14);

/**
 * Time zones a remote posting accepts (`timezoneRestrictions`), as the
 * smallest arc of the 24 h clock that holds every offset: the arc starts after
 * the largest gap between neighbouring offsets (the wrap from UTC+14 to UTC-12
 * included). "Any time zone" when the arc covers 23 h or more; one offset
 * reads "UTC-3"; otherwise "UTC-10 to UTC-2". Each end is written in the
 * conventional -12..+14 range, choosing, in order: a reading where the start
 * is not after the end, then the offsets the posting lists. An arc across the
 * date line that has no such reading keeps it, e.g. "UTC+10 to UTC-9".
 * Null without valid offsets.
 */
export function formatTimeZones(offsets: readonly number[] | undefined): string | null {
  const valid = new Set(
    (offsets ?? []).filter((value) => typeof value === "number" && value >= -12 && value <= 14)
  );
  if (valid.size === 0) return null;
  const positions = Array.from(new Set(Array.from(valid, clockMinutes))).sort((a, b) => a - b);

  // The arc is the circle minus its largest gap; it starts right after that gap.
  let startIndex = 0;
  let largestGap = positions[0] + MINUTES_PER_DAY - positions[positions.length - 1];
  for (let index = 1; index < positions.length; index += 1) {
    const gap = positions[index] - positions[index - 1];
    if (gap > largestGap) {
      largestGap = gap;
      startIndex = index;
    }
  }
  const arc = MINUTES_PER_DAY - largestGap;
  if (arc >= ANY_TIME_ZONE_MINUTES) return "Any time zone";
  const start = positions[startIndex];
  const end = positions[(startIndex + positions.length - 1) % positions.length];

  let best: { from: number; to: number; score: number } | null = null;
  for (const from of offsetsAt(start)) {
    for (const to of offsetsAt(end)) {
      const span = Math.round((to - from) * 60);
      // Only readings of this arc: in order (span = arc) or across the date line.
      if (span !== arc && span !== arc - MINUTES_PER_DAY) continue;
      const score = (span === arc ? 4 : 0) + (valid.has(from) ? 1 : 0) + (valid.has(to) ? 1 : 0);
      if (!best || score > best.score) best = { from, to, score };
    }
  }
  if (!best) return null;
  return arc === 0 ? formatUtcOffset(best.from) : `${formatUtcOffset(best.from)} to ${formatUtcOffset(best.to)}`;
}

// ==================== NORMALIZATION ====================

/** Free-text filter lists (sent as repeated query keys). */
export type TermListKey =
  | "titleIncludes"
  | "titleExcludes"
  | "keywordIncludes"
  | "keywordExcludes"
  | "companies"
  | "excludeCompanies"
  | "locations";

export const TERM_LIST_KEYS: readonly TermListKey[] = [
  "titleIncludes",
  "titleExcludes",
  "keywordIncludes",
  "keywordExcludes",
  "companies",
  "excludeCompanies",
  "locations",
];

const SOURCE_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/** Currency and period the salary filter means when they are absent (the backend's defaults). */
export const DEFAULT_SALARY_CURRENCY = "USD";
export const DEFAULT_SALARY_PERIOD: SalaryFilterPeriod = "year";
const MAX_SOURCES = 10;

/** Trims and collapses whitespace. */
export function normalizeTerm(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

/**
 * A free-text list as the backend stores it: strings only, each normalized
 * and 1..60 chars long, case-insensitive duplicates dropped (first spelling
 * kept), at most 20 items.
 */
export function normalizeTerms(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const term = normalizeTerm(item);
    const key = term.toLowerCase();
    if (term.length === 0 || term.length > MAX_FILTER_TERM_LENGTH || seen.has(key)) continue;
    seen.add(key);
    terms.push(term);
    if (terms.length === MAX_FILTER_TERMS) break;
  }
  return terms;
}

/** The allowed values present in `raw`, once each, in their canonical order. */
function pickValues<T extends string>(allowed: readonly T[], raw: unknown): T[] {
  if (!Array.isArray(raw)) return [];
  return allowed.filter((value) => raw.includes(value));
}

const isIntegerIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;

/**
 * A well-formed copy of stored or untrusted filters (draft, saved search, URL):
 * unknown keys and invalid values dropped, enum lists deduplicated in their
 * canonical order, free-text lists normalized, empty lists and `false` flags
 * left out (`remote: false` stays: it means on-site only). A legacy
 * `matchTier: 'strong'` reads as `matchTiers: ['strong']`. Keys always come
 * out in the same order, so two results compare as JSON. `eligibleCountries`
 * keeps valid uppercase ISO codes in their order (at most 10).
 */
export function normalizeFilters(raw: unknown): JobSearchFilters {
  const input =
    raw !== null && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const filters: JobSearchFilters = {};

  if (typeof input.remote === "boolean") filters.remote = input.remote;

  const employmentTypes = pickValues(EMPLOYMENT_TYPES, input.employmentTypes);
  if (employmentTypes.length > 0) filters.employmentTypes = employmentTypes;

  const seniorities = pickValues(SENIORITIES, input.seniorities);
  if (seniorities.length > 0) filters.seniorities = seniorities;

  if (isIntegerIn(input.maxYearsExperience, 0, MAX_YEARS_EXPERIENCE)) {
    filters.maxYearsExperience = input.maxYearsExperience;
  }
  if (isIntegerIn(input.salaryMin, 0, Number.MAX_SAFE_INTEGER)) {
    filters.salaryMin = input.salaryMin;
    // Currency and period only qualify an amount; their defaults (USD, year) are left out.
    const currency = typeof input.salaryCurrency === "string" ? input.salaryCurrency.trim().toUpperCase() : "";
    if (CURRENCY_PATTERN.test(currency) && currency !== DEFAULT_SALARY_CURRENCY) filters.salaryCurrency = currency;
    if (input.salaryPeriod === "month") filters.salaryPeriod = "month";
  }
  if (input.salaryRequired === true) filters.salaryRequired = true;

  if (typeof input.datePosted === "string" && (DATE_POSTED_VALUES as readonly string[]).includes(input.datePosted)) {
    filters.datePosted = input.datePosted as DatePosted;
  }
  if (input.hideStale === true) filters.hideStale = true;
  if (input.hideViewed === true) filters.hideViewed = true;
  if (input.hideApplied === true) filters.hideApplied = true;

  const tiers = input.matchTiers !== undefined ? input.matchTiers : [input.matchTier];
  const matchTiers = pickValues(MATCH_TIER_FILTERS, tiers);
  if (matchTiers.length > 0) filters.matchTiers = matchTiers;

  for (const key of TERM_LIST_KEYS) {
    const terms = normalizeTerms(input[key]);
    if (terms.length > 0) filters[key] = terms;
  }

  const eligibleCountries = normalizeCountryCodes(input.eligibleCountries, MAX_ELIGIBLE_COUNTRIES);
  if (eligibleCountries.length > 0) filters.eligibleCountries = eligibleCountries;
  if (input.excludeWorldwide === true) filters.excludeWorldwide = true;

  if (Array.isArray(input.sources)) {
    const sources = input.sources.filter(
      (source): source is string => typeof source === "string" && SOURCE_PATTERN.test(source)
    );
    const unique = Array.from(new Set(sources)).slice(0, MAX_SOURCES);
    if (unique.length > 0) filters.sources = unique;
  }

  return filters;
}

/** Same filters once both are normalized (term spelling counts, list order of enums does not). */
export function filtersEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalizeFilters(a)) === JSON.stringify(normalizeFilters(b));
}

// ==================== CATEGORIES ====================

export type FilterGroupId = "results" | "role" | "location" | "pay" | "company";

export const FILTER_GROUPS: ReadonlyArray<{ id: FilterGroupId; label: string }> = [
  { id: "results", label: "Results" },
  { id: "role", label: "Role" },
  { id: "location", label: "Location" },
  { id: "pay", label: "Pay" },
  { id: "company", label: "Company" },
];

export type FilterCategoryId =
  | "datePosted"
  | "exclude"
  | "matchScore"
  | "jobTitle"
  | "keywords"
  | "experience"
  | "jobType"
  | "workplace"
  | "location"
  | "salary"
  | "company";

/** Filter keys with a UI (`sources` is API only). */
export type FilterKey = Exclude<keyof JobSearchFilters, "sources">;

export interface FilterCategory {
  id: FilterCategoryId;
  label: string;
  group: FilterGroupId;
  /** The filter keys this category owns, in chip order. */
  keys: readonly FilterKey[];
  /** More words the dialog's "Search filters" input matches. */
  keywords: string;
}

/** Dialog navigation order (D8); chips follow it too. */
export const FILTER_CATEGORIES: readonly FilterCategory[] = [
  {
    id: "datePosted",
    label: "Date posted",
    group: "results",
    keys: ["datePosted"],
    keywords: "age recent new days week month",
  },
  {
    id: "exclude",
    label: "Exclude jobs",
    group: "results",
    keys: ["hideStale", "hideViewed", "hideApplied"],
    keywords: "hide closed stale viewed seen applied",
  },
  {
    id: "matchScore",
    label: "Match score",
    group: "results",
    keys: ["matchTiers"],
    keywords: "tier strong moderate weak scored",
  },
  {
    id: "jobTitle",
    label: "Job title",
    group: "role",
    keys: ["titleIncludes", "titleExcludes"],
    keywords: "role position name exclude",
  },
  {
    id: "keywords",
    label: "Keywords and skills",
    group: "role",
    keys: ["keywordIncludes", "keywordExcludes"],
    keywords: "tech technology stack tools description mentions exclude",
  },
  {
    id: "experience",
    label: "Experience",
    group: "role",
    keys: ["seniorities", "maxYearsExperience"],
    keywords: "seniority level years junior entry mid senior lead staff director",
  },
  {
    id: "jobType",
    label: "Job type",
    group: "role",
    keys: ["employmentTypes"],
    keywords: "employment commitment full-time part-time contract internship",
  },
  { id: "workplace", label: "Workplace", group: "location", keys: ["remote"], keywords: "remote on-site onsite office" },
  {
    id: "location",
    label: "Location",
    group: "location",
    keys: ["eligibleCountries", "excludeWorldwide", "locations"],
    keywords: "city country countries region place where worldwide anywhere eligible open candidates",
  },
  {
    id: "salary",
    label: "Salary",
    group: "pay",
    keys: ["salaryMin", "salaryCurrency", "salaryPeriod", "salaryRequired"],
    keywords: "pay compensation money currency monthly yearly",
  },
  {
    id: "company",
    label: "Company",
    group: "company",
    keys: ["companies", "excludeCompanies"],
    keywords: "employer organization exclude hide",
  },
];

const CATEGORY_BY_ID = new Map(FILTER_CATEGORIES.map((category) => [category.id, category]));
const GROUP_LABELS = new Map(FILTER_GROUPS.map((group) => [group.id, group.label]));

export function getFilterCategory(id: FilterCategoryId): FilterCategory {
  return CATEGORY_BY_ID.get(id) ?? FILTER_CATEGORIES[0];
}

/**
 * Categories whose label, group or keywords contain every word of `query`
 * (case-insensitive); all of them for a blank query.
 */
export function searchFilterCategories(query: string): FilterCategory[] {
  const words = normalizeTerm(query).toLowerCase().split(" ").filter(Boolean);
  if (words.length === 0) return [...FILTER_CATEGORIES];
  return FILTER_CATEGORIES.filter((category) => {
    const text = `${category.label} ${GROUP_LABELS.get(category.group) ?? ""} ${category.keywords}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

// ==================== CHIPS ====================

export interface FilterChip {
  /** Unique within one `describeFilters` result, stable across renders. */
  key: string;
  /** The filter key the value belongs to. */
  field: FilterKey;
  category: FilterCategoryId;
  label: string;
  /** The (normalized) filters without this value. */
  remove: () => JobSearchFilters;
}

const TERM_LABEL_PREFIXES: Record<TermListKey, string> = {
  titleIncludes: "Title",
  titleExcludes: "Title not",
  keywordIncludes: "Keyword",
  keywordExcludes: "Without",
  companies: "Company",
  excludeCompanies: "Hide company",
  locations: "Location",
};

const FLAG_LABELS = {
  excludeWorldwide: "No worldwide jobs",
  salaryRequired: "Salary listed",
  hideStale: "Hide possibly closed",
  hideViewed: "Hide viewed",
  hideApplied: "Hide applied",
} as const;

function withoutKeys(filters: JobSearchFilters, keys: readonly (keyof JobSearchFilters)[]): JobSearchFilters {
  const next = { ...filters };
  for (const key of keys) delete next[key];
  return next;
}

function withoutValue<K extends keyof JobSearchFilters>(
  filters: JobSearchFilters,
  key: K,
  value: string
): JobSearchFilters {
  const rest = ((filters[key] as string[] | undefined) ?? []).filter((item) => item !== value);
  return rest.length > 0 ? { ...filters, [key]: rest } : withoutKeys(filters, [key]);
}

type ChipDraft = Omit<FilterChip, "category" | "field">;

function listChips<T extends string>(
  filters: JobSearchFilters,
  key: FilterKey,
  values: readonly T[] | undefined,
  label: (value: T) => string
): ChipDraft[] {
  return (values ?? []).map((value) => ({
    key: `${key}:${value}`,
    label: label(value),
    remove: () => withoutValue(filters, key, value),
  }));
}

function singleChip(filters: JobSearchFilters, key: FilterKey, label: string): ChipDraft[] {
  return [{ key, label, remove: () => withoutKeys(filters, [key]) }];
}

function chipsOf(filters: JobSearchFilters, key: FilterKey): ChipDraft[] {
  switch (key) {
    case "remote":
      return filters.remote === undefined ? [] : singleChip(filters, key, filters.remote ? "Remote" : "On-site");
    case "employmentTypes":
      return listChips(filters, key, filters.employmentTypes, (value) => EMPLOYMENT_TYPE_LABELS[value]);
    case "seniorities":
      return listChips(filters, key, filters.seniorities, (value) => SENIORITY_LABELS[value]);
    case "maxYearsExperience":
      return filters.maxYearsExperience === undefined
        ? []
        : singleChip(filters, key, formatMaxYears(filters.maxYearsExperience));
    case "salaryMin":
      // One chip for the amount with its currency and period; removing it drops all three.
      return filters.salaryMin === undefined
        ? []
        : [
            {
              key,
              label: formatSalaryFloor(filters.salaryMin, filters.salaryCurrency, filters.salaryPeriod),
              remove: () => withoutKeys(filters, ["salaryMin", "salaryCurrency", "salaryPeriod"]),
            },
          ];
    case "salaryCurrency":
    case "salaryPeriod":
      return [];
    case "datePosted":
      return filters.datePosted === undefined ? [] : singleChip(filters, key, DATE_POSTED_LABELS[filters.datePosted]);
    case "matchTiers":
      return listChips(filters, key, filters.matchTiers, (value) => MATCH_TIER_FILTER_LABELS[value]);
    case "eligibleCountries":
      return listChips(filters, key, filters.eligibleCountries, (code) => `Open to: ${countryName(code)}`);
    case "excludeWorldwide":
    case "salaryRequired":
    case "hideStale":
    case "hideViewed":
    case "hideApplied":
      return filters[key] ? singleChip(filters, key, FLAG_LABELS[key]) : [];
    default:
      return listChips(filters, key, filters[key], (value) => `${TERM_LABEL_PREFIXES[key]}: ${value}`);
  }
}

/**
 * One removable chip per active value, in category order (D8), e.g.
 * "Past week", "Title not: Senior", "Remote", "Open to: Argentina",
 * "No worldwide jobs", "ARS 2M+/month". `sources` has no chip.
 * Reads the filters through `normalizeFilters`, so stored legacy shapes work.
 */
export function describeFilters(raw: unknown): FilterChip[] {
  const filters = normalizeFilters(raw);
  return FILTER_CATEGORIES.flatMap((category) =>
    category.keys.flatMap((key) =>
      chipsOf(filters, key).map((chip) => ({ ...chip, field: key, category: category.id }))
    )
  );
}

/** One chip per filter field of the toolbar, made from that field's value chips (`groupFilterChips`). */
export interface FilterChipGroup {
  /** The field: unique within one `groupFilterChips` result. */
  key: FilterKey;
  field: FilterKey;
  category: FilterCategoryId;
  /** The value's own label for one value; "Title not: Senior, Lead +6" or "Full-time, Contract" for several. */
  label: string;
  /** What the values are, e.g. "Title not" or "Job type" (accessible names and the list of values). */
  name: string;
  /** The value chips, in order (`removeFilterChip` drops one, `removeFilterField` all of them). */
  chips: FilterChip[];
  /** Each value without the field's prefix ("Senior" for "Title not: Senior"), aligned with `chips`. */
  values: string[];
}

/**
 * The (normalized) filters without any value of `field`; for the salary
 * amount, without its currency and period too. Reads `raw` itself (e.g. the
 * latest filters), not the filters a chip was made from.
 */
export function removeFilterField(raw: unknown, field: FilterKey): JobSearchFilters {
  const keys: FilterKey[] = field === "salaryMin" ? ["salaryMin", "salaryCurrency", "salaryPeriod"] : [field];
  return withoutKeys(normalizeFilters(raw), keys);
}

/**
 * The (normalized) `raw` filters without the value of `chip`: one value of a
 * list, or the whole field for a single-value chip (see `removeFilterField`).
 */
export function removeFilterChip(raw: unknown, chip: Pick<FilterChip, "key" | "field">): JobSearchFilters {
  if (chip.key === chip.field) return removeFilterField(raw, chip.field);
  // List chips are keyed "<field>:<value>".
  return withoutValue(normalizeFilters(raw), chip.field, chip.key.slice(chip.field.length + 1));
}

/** Fields whose chip labels start with "<prefix>: ". */
const GROUP_PREFIXES: Partial<Record<FilterKey, string>> = { ...TERM_LABEL_PREFIXES, eligibleCountries: "Open to" };

/** Lists whose values describe themselves ("Full-time", "Senior"): no prefix on their labels. */
const GROUP_NAMES: Partial<Record<FilterKey, string>> = {
  employmentTypes: "Job type",
  seniorities: "Seniority",
  matchTiers: "Match score",
};

/**
 * The toolbar chips (B2): the value chips of `describeFilters` (or
 * `describeFiltersInView`) grouped by field, in their order. A field with one
 * value keeps its chip's label; several read "Title not: Senior, Lead +6"
 * (prefixed fields) or "Full-time, Contract +1" (self-describing lists).
 */
export function groupFilterChips(chips: readonly FilterChip[]): FilterChipGroup[] {
  const byField = new Map<FilterKey, FilterChip[]>();
  for (const chip of chips) byField.set(chip.field, [...(byField.get(chip.field) ?? []), chip]);

  return Array.from(byField, ([field, fieldChips]) => {
    const prefix = GROUP_PREFIXES[field];
    const values = fieldChips.map((chip) =>
      prefix && chip.label.startsWith(`${prefix}: `) ? chip.label.slice(prefix.length + 2) : chip.label
    );
    const name = prefix ?? GROUP_NAMES[field] ?? getFilterCategory(fieldChips[0].category).label;
    const [first] = fieldChips;
    const base = { key: field, field, category: first.category, name, chips: fieldChips, values };
    if (fieldChips.length === 1) return { ...base, label: first.label };

    const shown = `${values[0]}, ${values[1]}${values.length > 2 ? ` +${values.length - 2}` : ""}`;
    return { ...base, label: prefix ? `${prefix}: ${shown}` : shown };
  });
}

/** Number of active filter values (the "Filters" badge). */
export function countActiveValues(raw: unknown): number {
  return describeFilters(raw).length;
}

/** Number of active values of one category (its nav badge). */
export function countCategoryValues(raw: unknown, category: FilterCategoryId): number {
  return describeFilters(raw).filter((chip) => chip.category === category).length;
}

/** Categories with at least one active value, in navigation order. */
export function activeCategories(raw: unknown): FilterCategoryId[] {
  const active = new Set(describeFilters(raw).map((chip) => chip.category));
  return FILTER_CATEGORIES.filter((category) => active.has(category.id)).map((category) => category.id);
}

/** The (normalized) filters without any value of `category`. */
export function clearCategory(raw: unknown, category: FilterCategoryId): JobSearchFilters {
  return withoutKeys(normalizeFilters(raw), getFilterCategory(category).keys);
}

// ==================== PER VIEW ====================

/** Filters the backend applies to the All view only. */
export const ALL_VIEW_ONLY_KEYS: readonly FilterKey[] = ["hideViewed", "hideApplied"];

const appliesTo = (view: FeedView, field: FilterKey) => view === "all" || !ALL_VIEW_ONLY_KEYS.includes(field);

/**
 * The chips of the values that filter `view`: outside All, "Hide viewed" and
 * "Hide applied" are left out (the backend ignores them there). Each chip's
 * `remove` still keeps every other value, including the ignored ones.
 */
export function describeFiltersInView(raw: unknown, view: FeedView): FilterChip[] {
  return describeFilters(raw).filter((chip) => appliesTo(view, chip.field));
}

/** "Clear all" for `view`: drops every value that filters it and keeps the ones it ignores. */
export function clearFiltersInView(raw: unknown, view: FeedView): JobSearchFilters {
  const filters = normalizeFilters(raw);
  const kept: JobSearchFilters = {};
  for (const key of ALL_VIEW_ONLY_KEYS) {
    if (!appliesTo(view, key) && filters[key] !== undefined) Object.assign(kept, { [key]: filters[key] });
  }
  return kept;
}
