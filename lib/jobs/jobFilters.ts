/**
 * Jobs For You filters (filters contract sections 1 and 3.3): allowed values
 * and their labels, defensive normalization of stored filters, the groups and
 * categories of the filters panel and the removable chips of the active
 * filters (one per value, and grouped per field for the toolbar).
 *
 * Pure (no React): shared by the URL state, the draft mirroring, the filter
 * bar, the filters panel and the saved search summaries.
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
import { COUNTRY_CODES, countryNameIn, normalizeCountryCodes, sortByCountryName } from "./countries";
import { MATCH_TIER_THRESHOLDS, formatSalaryFloor, toSchemaOrgEmploymentType } from "./jobUtils";
import { englishText, type JobsText } from "./jobsText";

// ==================== VALUES AND LABELS ====================

export const EMPLOYMENT_TYPES: readonly EmploymentType[] = ["FULLTIME", "PARTTIME", "CONTRACTOR", "INTERN"];
export const SENIORITIES: readonly Seniority[] = ["intern", "entry", "mid", "senior", "lead", "director"];
export const DATE_POSTED_VALUES: readonly DatePosted[] = ["day", "3days", "week", "2weeks", "month", "any"];
export const MATCH_TIER_FILTERS: readonly MatchTierFilter[] = ["strong", "moderate", "weak", "unscored"];
export const SORT_VALUES: readonly FeedSort[] = ["found", "posted", "match", "relevance"];

/**
 * The labels of each value, in the site locale. The `*_LABELS` constants below are the English ones, for
 * callers that were not given the locale; code with a `text` uses these.
 */
export const employmentTypeLabels = ({ t }: JobsText): Record<EmploymentType, string> => ({
  FULLTIME: t("employmentType.FULLTIME"),
  PARTTIME: t("employmentType.PARTTIME"),
  CONTRACTOR: t("employmentType.CONTRACTOR"),
  INTERN: t("employmentType.INTERN"),
});

export const seniorityLabels = ({ t }: JobsText): Record<Seniority, string> => ({
  intern: t("seniority.intern"),
  entry: t("seniority.entry"),
  mid: t("seniority.mid"),
  senior: t("seniority.senior"),
  lead: t("seniority.lead"),
  director: t("seniority.director"),
});

export const datePostedLabels = ({ t }: JobsText): Record<DatePosted, string> => ({
  day: t("datePosted.day"),
  "3days": t("datePosted.3days"),
  week: t("datePosted.week"),
  "2weeks": t("datePosted.2weeks"),
  month: t("datePosted.month"),
  any: t("datePosted.any"),
});

export const matchTierFilterLabels = ({ t }: JobsText): Record<MatchTierFilter, string> => ({
  strong: t("matchTier.strong"),
  moderate: t("matchTier.moderate"),
  weak: t("matchTier.weak"),
  unscored: t("matchTier.unscored"),
});

/** Score range of each tier, e.g. `80+` (`MATCH_TIER_THRESHOLDS`). */
export const matchTierRanges = ({ t }: JobsText): Record<Exclude<MatchTierFilter, "unscored">, string> => ({
  strong: t("matchTierRange.strong", { min: MATCH_TIER_THRESHOLDS.strong }),
  moderate: t("matchTierRange.moderate", {
    min: MATCH_TIER_THRESHOLDS.moderate,
    max: MATCH_TIER_THRESHOLDS.strong - 1,
  }),
  weak: t("matchTierRange.weak", { max: MATCH_TIER_THRESHOLDS.moderate }),
});

export const sortLabels = ({ t }: JobsText): Record<FeedSort, string> => ({
  found: t("sort.found"),
  posted: t("sort.posted"),
  match: t("sort.match"),
  relevance: t("sort.relevance"),
});

export const EMPLOYMENT_TYPE_LABELS = employmentTypeLabels(englishText);
export const SENIORITY_LABELS = seniorityLabels(englishText);
export const DATE_POSTED_LABELS = datePostedLabels(englishText);
export const MATCH_TIER_FILTER_LABELS = matchTierFilterLabels(englishText);
export const MATCH_TIER_RANGES = matchTierRanges(englishText);
export const SORT_LABELS = sortLabels(englishText);

/** Limits of every free-text list, the same as the backend's. */
export const MAX_FILTER_TERMS = 20;
export const MAX_FILTER_TERM_LENGTH = 60;
export const MAX_YEARS_EXPERIENCE = 20;
/** Limit of `eligibleCountries`, the same as the backend's. */
export const MAX_ELIGIBLE_COUNTRIES = 10;

/** Chip label of `maxYearsExperience`. */
export function formatMaxYears(years: number, { t } = englishText): string {
  return years === 0 ? t("experience.none") : t("experience.upToYears", { years });
}

const hasKey = (record: object, key: string) => Object.prototype.hasOwnProperty.call(record, key);

/**
 * "Senior · 5+ years experience" for a posting, from the stored seniority and
 * minimum years; null when neither is known.
 */
export function describeExperience(
  job: Pick<JobListing, "seniority" | "minYearsExperience">,
  text: JobsText = englishText
): string | null {
  const { t } = text;
  const parts: string[] = [];
  if (typeof job.seniority === "string" && hasKey(SENIORITY_LABELS, job.seniority)) {
    parts.push(seniorityLabels(text)[job.seniority]);
  }
  const years = job.minYearsExperience;
  if (typeof years === "number" && Number.isInteger(years) && years >= 0) {
    parts.push(years === 0 ? t("experience.none") : t("experience.years", { years }));
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Labels of the seniority levels of extracted requirements (`JobRequirements.seniority`). */
export const requiredSeniorityLabels = ({ t }: JobsText): Record<JobRequirements["seniority"], string> => ({
  entry: t("requiredSeniority.entry"),
  junior: t("requiredSeniority.junior"),
  mid: t("requiredSeniority.mid"),
  senior: t("requiredSeniority.senior"),
  lead: t("requiredSeniority.lead"),
  executive: t("requiredSeniority.executive"),
});

export const REQUIRED_SENIORITY_LABELS = requiredSeniorityLabels(englishText);

/**
 * "Senior · 5+ years experience" from a job's extracted requirements: their
 * seniority, and their years when they state any (above 0), else the
 * listing's. A listing's 0 years ("No experience required") is left out
 * next to a seniority above entry level, which it would contradict. Null
 * without requirements (use `describeExperience`).
 */
export function describeRequiredExperience(
  requirements: Pick<JobRequirements, "seniority" | "minYearsExperience"> | null | undefined,
  job: Pick<JobListing, "minYearsExperience">,
  text: JobsText = englishText
): string | null {
  if (!requirements) return null;
  const { t } = text;
  const parts: string[] = [];
  const seniority = hasKey(REQUIRED_SENIORITY_LABELS, requirements.seniority) ? requirements.seniority : null;
  if (seniority) parts.push(requiredSeniorityLabels(text)[seniority]);
  const years = requirements.minYearsExperience > 0 ? requirements.minYearsExperience : job.minYearsExperience;
  if (typeof years === "number" && Number.isInteger(years) && years > 0) {
    parts.push(t("experience.years", { years }));
  } else if (years === 0 && (seniority === null || seniority === "entry")) {
    parts.push(t("experience.none"));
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
  job: Pick<JobListing, "seniority" | "minYearsExperience">,
  text: JobsText = englishText
): string | null {
  const years = job.minYearsExperience;
  if (typeof years === "number" && Number.isInteger(years) && years >= 0) {
    return years === 0 ? text.t("experience.chipNone") : text.t("experience.chipYears", { years });
  }
  const { seniority } = job;
  return typeof seniority === "string" && CHIP_SENIORITIES.includes(seniority)
    ? seniorityLabels(text)[seniority]
    : null;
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

/** The schema.org employment types the filter does not offer, which have a label. */
const OTHER_EMPLOYMENT_TYPES = ["TEMPORARY", "VOLUNTEER", "PER_DIEM", "OTHER"] as const;

/**
 * A provider employment type for display: the filter's label for its four
 * types ("Full-time", "Part-time", "Contract", "Internship"), else
 * "Temporary", "Volunteer", "Per diem" or "Other"; null for a missing or
 * unknown type.
 */
export function formatEmploymentType(employmentType: string | undefined, { t } = englishText): string | null {
  const type = toEmploymentType(employmentType);
  if (type) return t(`employmentType.${type}`);
  const schemaType = toSchemaOrgEmploymentType(employmentType);
  return schemaType && (OTHER_EMPLOYMENT_TYPES as readonly string[]).includes(schemaType)
    ? t(`employmentType.${schemaType as (typeof OTHER_EMPLOYMENT_TYPES)[number]}`)
    : null;
}

/** Who can apply to a remote posting (L3); see `getEligibility`. */
export type Eligibility =
  | { scope: "worldwide" }
  | { scope: "restricted"; countries: string[] }   // Names in the site locale, alphabetical
  | { scope: "unknown" };

/**
 * Who can apply, from `remoteScope` and `locationRestrictions`: anyone
 * (worldwide), candidates in the listed countries (restricted), or not stated
 * (unknown, also a restricted posting without a valid code). Null for on-site
 * postings and listings without the field.
 */
export function getEligibility(
  job: Pick<JobListing, "remoteScope" | "locationRestrictions">,
  { locale } = englishText
): Eligibility | null {
  switch (job.remoteScope) {
    case "worldwide":
      return { scope: "worldwide" };
    case "restricted": {
      const codes = normalizeCountryCodes(job.locationRestrictions, COUNTRY_CODES.length);
      return codes.length > 0
        ? { scope: "restricted", countries: sortByCountryName(codes, locale).map((code) => countryNameIn(code, locale)) }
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
export function formatTimeZones(offsets: readonly number[] | undefined, { t } = englishText): string | null {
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
  if (arc >= ANY_TIME_ZONE_MINUTES) return t("timeZones.any");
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
  return arc === 0
    ? formatUtcOffset(best.from)
    : t("timeZones.range", { from: formatUtcOffset(best.from), to: formatUtcOffset(best.to) });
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
  if (input.includeUnknownReach === true) filters.includeUnknownReach = true;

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

export const filterGroups = ({ t }: JobsText): ReadonlyArray<{ id: FilterGroupId; label: string }> => [
  { id: "results", label: t("filters.groups.results") },
  { id: "role", label: t("filters.groups.role") },
  { id: "location", label: t("filters.groups.location") },
  { id: "pay", label: t("filters.groups.pay") },
  { id: "company", label: t("filters.groups.company") },
];

export const FILTER_GROUPS = filterGroups(englishText);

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
}

/** The filters panel's order (D8), group by group; chips follow it too. */
export const filterCategories = ({ t }: JobsText): readonly FilterCategory[] => [
  { id: "datePosted", label: t("filters.categories.datePosted"), group: "results", keys: ["datePosted"] },
  { id: "exclude", label: t("filters.categories.exclude"), group: "results", keys: ["hideStale", "hideViewed"] },
  { id: "matchScore", label: t("filters.categories.matchScore"), group: "results", keys: ["matchTiers"] },
  { id: "jobTitle", label: t("filters.categories.jobTitle"), group: "role", keys: ["titleIncludes", "titleExcludes"] },
  { id: "keywords", label: t("filters.categories.keywords"), group: "role", keys: ["keywordIncludes", "keywordExcludes"] },
  { id: "experience", label: t("filters.categories.experience"), group: "role", keys: ["seniorities", "maxYearsExperience"] },
  { id: "jobType", label: t("filters.categories.jobType"), group: "role", keys: ["employmentTypes"] },
  { id: "workplace", label: t("filters.categories.workplace"), group: "location", keys: ["remote"] },
  {
    id: "location",
    label: t("filters.categories.location"),
    group: "location",
    keys: ["eligibleCountries", "excludeWorldwide", "includeUnknownReach", "locations"],
  },
  {
    id: "salary",
    label: t("filters.categories.salary"),
    group: "pay",
    keys: ["salaryMin", "salaryCurrency", "salaryPeriod", "salaryRequired"],
  },
  { id: "company", label: t("filters.categories.company"), group: "company", keys: ["companies", "excludeCompanies"] },
];

export const FILTER_CATEGORIES = filterCategories(englishText);

export function getFilterCategory(id: FilterCategoryId, text: JobsText = englishText): FilterCategory {
  const categories = text === englishText ? FILTER_CATEGORIES : filterCategories(text);
  return categories.find((category) => category.id === id) ?? categories[0];
}

// ==================== CHIPS ====================

export interface FilterChip {
  /** Unique within one `describeFilters` result, stable across renders. */
  key: string;
  /** The filter key the value belongs to. */
  field: FilterKey;
  category: FilterCategoryId;
  label: string;
  /** The words before the value in a prefixed label ("Title not" for "Title not: Senior"), and the value itself. */
  prefix?: string;
  value?: string;
  /** The (normalized) filters without this value. */
  remove: () => JobSearchFilters;
}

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

/** Chips of a list whose labels read "<prefix>: <value>" (`value` and `prefix` kept for the grouped chip). */
function prefixedChips(
  filters: JobSearchFilters,
  key: FilterKey,
  values: readonly string[] | undefined,
  prefix: string,
  valueLabel: (value: string) => string,
  { t }: JobsText
): ChipDraft[] {
  return (values ?? []).map((value) => {
    const shown = valueLabel(value);
    return {
      key: `${key}:${value}`,
      label: t("filters.chipWithPrefix", { prefix, value: shown }),
      prefix,
      value: shown,
      remove: () => withoutValue(filters, key, value),
    };
  });
}

function singleChip(filters: JobSearchFilters, key: FilterKey, label: string): ChipDraft[] {
  return [{ key, label, remove: () => withoutKeys(filters, [key]) }];
}

function chipsOf(filters: JobSearchFilters, key: FilterKey, text: JobsText): ChipDraft[] {
  const { t, locale } = text;
  switch (key) {
    case "remote":
      return filters.remote === undefined
        ? []
        : singleChip(filters, key, filters.remote ? t("filters.remote") : t("filters.onSite"));
    case "employmentTypes":
      return listChips(filters, key, filters.employmentTypes, (value) => employmentTypeLabels(text)[value]);
    case "seniorities":
      return listChips(filters, key, filters.seniorities, (value) => seniorityLabels(text)[value]);
    case "maxYearsExperience":
      return filters.maxYearsExperience === undefined
        ? []
        : singleChip(filters, key, formatMaxYears(filters.maxYearsExperience, text));
    case "salaryMin":
      // One chip for the amount with its currency and period; removing it drops all three.
      return filters.salaryMin === undefined
        ? []
        : [
            {
              key,
              label: formatSalaryFloor(filters.salaryMin, filters.salaryCurrency, filters.salaryPeriod, text),
              remove: () => withoutKeys(filters, ["salaryMin", "salaryCurrency", "salaryPeriod"]),
            },
          ];
    case "salaryCurrency":
    case "salaryPeriod":
      return [];
    case "datePosted":
      return filters.datePosted === undefined
        ? []
        : singleChip(filters, key, datePostedLabels(text)[filters.datePosted]);
    case "matchTiers":
      return listChips(filters, key, filters.matchTiers, (value) => matchTierFilterLabels(text)[value]);
    case "eligibleCountries":
      return prefixedChips(
        filters,
        key,
        filters.eligibleCountries,
        t("filters.prefix.eligibleCountries"),
        (code) => countryNameIn(code, locale),
        text
      );
    case "excludeWorldwide":
    case "includeUnknownReach":
    case "salaryRequired":
    case "hideStale":
    case "hideViewed":
      return filters[key] ? singleChip(filters, key, t(`filters.flags.${key}`)) : [];
    default:
      return prefixedChips(filters, key, filters[key], t(`filters.prefix.${key}`), (value) => value, text);
  }
}

/**
 * One removable chip per active value, in category order (D8), e.g.
 * "Past week", "Title not: Senior", "Remote", "Open to: Argentina",
 * "No worldwide jobs", "ARS 2M+/month". `sources` has no chip.
 * Reads the filters through `normalizeFilters`, so stored legacy shapes work.
 */
export function describeFilters(raw: unknown, text: JobsText = englishText): FilterChip[] {
  const filters = normalizeFilters(raw);
  return FILTER_CATEGORIES.flatMap((category) =>
    category.keys.flatMap((key) =>
      chipsOf(filters, key, text).map((chip) => ({ ...chip, field: key, category: category.id }))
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

/** Lists whose values describe themselves ("Full-time", "Senior"): no prefix on their labels. */
const GROUP_NAME_KEYS = ["employmentTypes", "seniorities", "matchTiers"] as const;

const isGroupNameKey = (field: FilterKey): field is (typeof GROUP_NAME_KEYS)[number] =>
  (GROUP_NAME_KEYS as readonly string[]).includes(field);

/**
 * The toolbar chips (B2): the value chips of `describeFilters` (or
 * `describeFiltersInView`) grouped by field, in their order. A field with one
 * value keeps its chip's label; several read "Title not: Senior, Lead +6"
 * (prefixed fields) or "Full-time, Contract +1" (self-describing lists).
 */
export function groupFilterChips(chips: readonly FilterChip[], text: JobsText = englishText): FilterChipGroup[] {
  const { t } = text;
  const byField = new Map<FilterKey, FilterChip[]>();
  for (const chip of chips) byField.set(chip.field, [...(byField.get(chip.field) ?? []), chip]);

  return Array.from(byField, ([field, fieldChips]) => {
    const [first] = fieldChips;
    const prefix = first.prefix;
    const values = fieldChips.map((chip) => chip.value ?? chip.label);
    const name =
      prefix ??
      (isGroupNameKey(field) ? t(`filters.groupNames.${field}`) : getFilterCategory(first.category, text).label);
    const base = { key: field, field, category: first.category, name, chips: fieldChips, values };
    if (fieldChips.length === 1) return { ...base, label: first.label };

    const shown =
      values.length > 2
        ? t("filters.moreValues", { first: values[0], second: values[1], count: values.length - 2 })
        : t("filters.twoValues", { first: values[0], second: values[1] });
    return { ...base, label: prefix ? t("filters.chipWithPrefix", { prefix, value: shown }) : shown };
  });
}

/** Number of active filter values (the "Filters" badge). */
export function countActiveValues(raw: unknown): number {
  return describeFilters(raw).length;
}

/** Number of active values of one group (its count in the filters panel). */
export function countGroupValues(raw: unknown, group: FilterGroupId): number {
  return describeFilters(raw).filter((chip) => getFilterCategory(chip.category).group === group).length;
}

// ==================== PER VIEW ====================

/**
 * The (normalized) filters that narrow `view`: all of them in All, none in
 * Saved, Applied and Hidden, which always list every job they hold. The
 * filters themselves are kept for All.
 */
export function filtersInView(raw: unknown, view: FeedView): JobSearchFilters {
  return view === "all" ? normalizeFilters(raw) : {};
}

/** The chips of the values that filter `view` (`filtersInView`): none outside All. */
export function describeFiltersInView(raw: unknown, view: FeedView, text: JobsText = englishText): FilterChip[] {
  return describeFilters(filtersInView(raw, view), text);
}
