/**
 * Jobs For You runtime helpers (keys, tiers, formatting, description
 * structure, error parsing, run status, URL checks and
 * encoding, schema.org JSON-LD).
 *
 * Dependency-free on purpose: it is imported by client components and by
 * server components (JSON-LD slot), so it must not pull in the axios client.
 */
import type {
  FeedItem,
  JobListing,
  JobMatchScore,
  JobRequirements,
  JobsErrorCode,
  ExperienceVerdict,
  MatchExperience,
  MatchRole,
  MatchRun,
  MatchTier,
  RoleVerdict,
  SalaryFilterPeriod,
  ScoreOutdatedReason,
  SalaryPeriod,
  SearchRun,
} from "@/types/jobs.types";

import { countryName } from "./countries";
import { englishText, type JobsText } from "./jobsText";
import { intlLocale } from "@/lib/i18n/format";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// ==================== KEYS ====================

type JobKeySource =
  | Pick<JobListing, "source" | "id">
  | { source: string; jobId: string };

/**
 * Case- and whitespace-insensitive query identity, the same as the backend
 * `queryKey` (`SearchDraft.aiQueryKeys` holds these).
 */
export function queryKey(query: string): string {
  return query.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Limits of the search words (`PutSearchDraftRequest.queries`, the board's `q`): 0..10 items, each 2..200 chars. */
export const MAX_QUERIES = 10;
export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 200;

/** Limit of the search Location (`SearchDraft.locations`, the board's `where`): ISO country codes. */
export const MAX_LOCATIONS = 3;

/** A search word as stored: trimmed, inner whitespace collapsed. */
export const normalizeQuery = (raw: string) => raw.trim().replace(/\s+/g, " ");

/** Trims, collapses whitespace, drops invalid and case-insensitive duplicates, caps at 10. */
export function normalizeQueries(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const query = normalizeQuery(item);
    const key = queryKey(query);
    if (query.length < MIN_QUERY_LENGTH || query.length > MAX_QUERY_LENGTH || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(query);
    if (result.length === MAX_QUERIES) break;
  }
  return result;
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
 * Relative time for the search bar's "Last searched <relative time>": `just now`,
 * `1 minute ago`, `5 minutes ago`, `2 hours ago`, `3 days ago`. Future times
 * (clock skew) read as `just now`. Returns null for a missing or unparseable time.
 */
export function formatUpdatedAgo(
  iso: string | null | undefined,
  now: Date = new Date(),
  { t } = englishText
): string | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return null;

  const elapsed = Math.max(0, now.getTime() - time);
  if (elapsed < MINUTE_MS) return t("updatedAgo.justNow");
  if (elapsed < HOUR_MS) return t("updatedAgo.minutes", { count: Math.floor(elapsed / MINUTE_MS) });
  if (elapsed < DAY_MS) return t("updatedAgo.hours", { count: Math.floor(elapsed / HOUR_MS) });
  return t("updatedAgo.days", { count: Math.floor(elapsed / DAY_MS) });
}

// ==================== MATCH TIERS ====================

/** Lower bounds (inclusive) of each tier; anything below `moderate` is weak. */
export const MATCH_TIER_THRESHOLDS = { strong: 80, moderate: 60 } as const;

// ==================== SCORE CHECKLIST ====================

/** Keys of the role categories a posting is filed under (the backend's `ROLE_CATEGORIES`). */
const ROLE_CATEGORY_KEYS = [
  "frontend",
  "backend",
  "fullstack",
  "mobile",
  "data",
  "ml_ai",
  "devops_platform",
  "security",
  "qa",
  "design",
  "product",
  "engineering_management",
  "other",
] as const;

const isRoleCategory = (category: string): category is (typeof ROLE_CATEGORY_KEYS)[number] =>
  (ROLE_CATEGORY_KEYS as readonly string[]).includes(category);

/** A role category's name: a known key's label, else the key with spaces for underscores. */
export function formatRoleCategory(category: string, { t } = englishText): string {
  if (isRoleCategory(category)) return t(`roleCategory.${category}`);
  const spaced = category.replace(/_/g, " ").trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : t("roleCategory.other");
}

/** "1 year", "3 years", "2.5 years": whole years as they are, others to one decimal. */
export function formatYears(years: number, { t } = englishText): string {
  return t("experience.duration", { years: Math.round(years * 10) / 10 });
}

/**
 * "You: 3 years, mid. Asks: 5+ years, senior." with only what the score
 * knows (either half may be left out); null when it knows none of it.
 * Years asked of 0 are not stated.
 */
export function describeMatchExperience(
  experience: MatchExperience | null | undefined,
  text: JobsText = englishText
): string | null {
  if (!experience) return null;
  const { t } = text;
  const you = [
    experience.candidateYears !== null ? formatYears(experience.candidateYears, text) : null,
    experience.candidateLevel,
  ].filter(Boolean);
  const asked = [
    experience.requiredYears !== null && experience.requiredYears > 0
      ? t("experience.askedYears", { years: Math.round(experience.requiredYears * 10) / 10 })
      : null,
    experience.requiredLevel,
  ].filter(Boolean);
  const lines = [
    you.length > 0 ? t("experience.you", { details: you.join(", ") }) : null,
    asked.length > 0 ? t("experience.asks", { details: asked.join(", ") }) : null,
  ];
  return lines.filter(Boolean).join(" ") || null;
}

/** The judge's experience verdict in words. */
export const EXPERIENCE_VERDICT_TEXT: Record<ExperienceVerdict, string> = {
  meets: englishText.t("experienceVerdict.meets"),
  close: englishText.t("experienceVerdict.close"),
  below: englishText.t("experienceVerdict.below"),
  above: englishText.t("experienceVerdict.above"),
  not_stated: englishText.t("experienceVerdict.not_stated"),
};

/** The judge's role verdict in words, after the role's name. */
export const ROLE_VERDICT_TEXT: Record<RoleVerdict, string> = {
  match: englishText.t("roleVerdict.match"),
  adjacent: englishText.t("roleVerdict.adjacent"),
  different: englishText.t("roleVerdict.different"),
};

/** A sentence and the judge's note after it ("Below the experience asked. Has 2 years of the 5 asked."). */
const withNote = (sentence: string, note: string | null | undefined, { t }: JobsText) =>
  note && note.trim() ? t("withNote", { sentence, note: note.trim() }) : t("sentenceEnd", { sentence });

/** The experience line: the verdict in words and the judge's note; null without experience. */
export function describeExperienceVerdict(
  experience: MatchExperience | null | undefined,
  text: JobsText = englishText
): string | null {
  if (!experience) return null;
  const { t } = text;
  const verdict = experience.verdict in EXPERIENCE_VERDICT_TEXT
    ? t(`experienceVerdict.${experience.verdict}`)
    : t("experienceVerdict.fallback");
  return withNote(verdict, experience.note, text);
}

/** The role line: "Frontend: outside your main kind of work." and the judge's note; null without role. */
export function describeRoleVerdict(role: MatchRole | null | undefined, text: JobsText = englishText): string | null {
  if (!role) return null;
  const { t } = text;
  const known = role.verdict in ROLE_VERDICT_TEXT;
  let sentence = "";
  if (role.category) {
    const verdict = known ? t(`roleVerdict.${role.verdict}`) : "";
    sentence = t("roleWithCategory", { category: formatRoleCategory(role.category, text), verdict });
  } else if (known) {
    sentence = t(`roleVerdictAlone.${role.verdict}`);
  }
  return withNote(sentence, role.note, text);
}

/** Why a score may be outdated, for the tooltip of "Score may be outdated". */
export const OUTDATED_REASON_TEXT: Record<ScoreOutdatedReason, string> = {
  profile: englishText.t("outdatedReason.profile"),
  description: englishText.t("outdatedReason.description"),
  scorer: englishText.t("outdatedReason.scorer"),
};

/**
 * The one-sentence summary a scored job shows: the judge's, or none for a
 * score from an earlier version, whose stored sentence only repeats what its
 * "Score may be outdated" chip already says.
 */
export function shownSummary(
  match: Pick<JobMatchScore, "summary"> | null | undefined,
  outdatedReason: ScoreOutdatedReason | null | undefined
): string {
  if (!match || outdatedReason === "scorer") return "";
  return match.summary ?? "";
}

/**
 * What a scored job says about its score: `updating` while a run holds it
 * (queued or scoring), `outdated` ("Score may be outdated" with Re-score)
 * whenever the score is outdated, whatever the reason (re-scoring is always
 * the user's choice), else nothing. Unscored jobs say nothing.
 */
export function scoreNotice(
  item: Pick<FeedItem, "match" | "scoreOutdated" | "scoring">
): "updating" | "outdated" | null {
  if (!item.match) return null;
  if (item.scoring) return "updating";
  return item.scoreOutdated ? "outdated" : null;
}

/** Note under a description that is only the source's short excerpt. */
export const SHORT_DESCRIPTION_NOTE = englishText.t("shortDescriptionNote");

/**
 * The card's note under a job that only has the source's short description
 * and no pasted full description: such a job is never scored.
 */
export const SHORT_DESCRIPTION_NOT_SCORED_NOTE = englishText.t("shortDescriptionNotScored");

/** The card's Score of a job that only has a short description (422 `DESCRIPTION_TOO_SHORT`). */
export const DESCRIPTION_TOO_SHORT_MESSAGE = englishText.t("errors.descriptionTooShort");

/** Whether the listing's description is only the source's short excerpt. */
export function hasShortDescription(job: Pick<JobListing, "descriptionComplete">): boolean {
  return job.descriptionComplete === false;
}

/** Length limits of a pasted full description (`pastedDescriptionLength`), the same as the backend's. */
export const CUSTOM_DESCRIPTION_MIN_LENGTH = 200;
export const CUSTOM_DESCRIPTION_MAX_LENGTH = 12000;

/** C0 controls except tab and newline, plus DEL and the C1 block (the backend's set). */
const CONTROL_CHARACTERS = /[\x00-\x08\x0B-\x1F\x7F-\x9F]/g;

/** Bidi embedding, override and isolate controls (the backend removes them too). */
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g;

/**
 * A pasted description as the backend stores it (`cleanCustomDescription`):
 * bidi controls removed, CRLF and lone CR as newlines, control characters
 * removed, three or more newlines collapsed to two, trimmed.
 */
export function cleanPastedDescription(text: string): string {
  return text
    .replace(BIDI_CONTROLS, "")
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_CHARACTERS, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * The length the limits count, as the backend's validation does
 * (class-validator `Length`): of the cleaned text, with a surrogate pair
 * (an emoji) as one character and variation selectors not counted.
 */
export function pastedDescriptionLength(text: string): number {
  const cleaned = cleanPastedDescription(text);
  const pairs = cleaned.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g)?.length ?? 0;
  const selectors = cleaned.match(/[\uFE0E\uFE0F]/g)?.length ?? 0;
  return cleaned.length - pairs - selectors;
}

/**
 * A description for a card's few clamped lines: every run of blank lines
 * (only whitespace, or the zero-width space, non-joiner and joiner, U+200B
 * to U+200D) between paragraphs collapses into one line break, so none
 * spends a line; single line breaks stay, and the ends are trimmed.
 */
export function collapseBlankLines(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\n(?:(?:[^\S\n]|[\u200B-\u200D])*\n)+/g, "\n")
    .replace(/^[\s\u200B-\u200D]+|[\s\u200B-\u200D]+$/g, "");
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
  now: Date = new Date(),
  { t } = englishText
): AgeBucket | null {
  const posted = new Date(postedDate).getTime();
  if (Number.isNaN(posted)) return null;

  const days = Math.max(0, Math.floor((now.getTime() - posted) / DAY_MS));
  const color = days < 7 ? "success" : days < 21 ? "warning" : "error";

  let label: string;
  if (days === 0) label = t("age.today");
  else if (days < 7) label = t("age.days", { count: days });
  else if (days < 30) label = t("age.weeks", { count: Math.floor(days / 7) });
  else label = t("age.months", { count: Math.floor(days / 30) });

  return { color, label };
}

/**
 * "Oct 4, 2026" for a posted date (the age's title), in the browser's time
 * zone or the one given; null for an unparseable date.
 */
export function formatPostedDate(postedDate: string, timeZone?: string, { locale } = englishText): string | null {
  const date = new Date(postedDate);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(intlLocale(locale), { year: "numeric", month: "short", day: "numeric", timeZone });
}

/**
 * The listing with the years of experience its extracted requirements ask
 * for, when they state any (above 0), in place of the ones read from its
 * text: the experience chip and the Experience fact prefer them.
 */
export function withRequiredExperience<T extends Pick<JobListing, "minYearsExperience">>(
  job: T,
  requirements: Pick<JobRequirements, "minYearsExperience"> | null | undefined
): T {
  const years = requirements?.minYearsExperience ?? 0;
  return years > 0 && years !== job.minYearsExperience ? { ...job, minYearsExperience: years } : job;
}

/**
 * The Location of a job's key facts: a remote job whose location does not
 * say "remote" reads "Berlin, DE (Remote)", or "Remote" without a location.
 */
export function formatJobLocation(job: Pick<JobListing, "location" | "isRemote">, { t } = englishText): string {
  const location = (job.location || "").trim();
  if (!job.isRemote || /remote/i.test(location)) return location;
  return location ? t("location.withRemote", { location }) : t("location.remote");
}

// ==================== DESCRIPTION ====================

/** A block of a plain-text job description (`parseJobDescription`). */
export type DescriptionBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string }
  | { type: "list"; items: string[] };

/** The marker of a list item: "-" or "*" and a space, or "•" or "·" with or without one. */
const LIST_MARKER = /^(?:[-*]\s|[•·])/;

/** A line with only a marker: its item is on the next line. */
const LONE_MARKER = /^[-*•·]$/;

/** Leading whitespace of a line. */
const INDENT = /^\s*/;

/** A first word of lowercase letters only ("through", not "iOS"). */
const LOWERCASE_WORD = /^\p{Ll}+(?!\p{L})/u;

/** An item that ends a sentence: a lowercase line after it starts something new. */
const SENTENCE_END = /[.!?;:]$/;

/** Lines up to this long can be headings. */
const HEADING_MAX_LENGTH = 60;

/**
 * A short line that ends with ":", or one in capitals ("ABOUT THE ROLE"):
 * at least 4 letters, a word of 2 letters or more and no comma, so a list
 * of acronyms ("AWS, GCP, SQL") stays text.
 */
function isHeadingLine(line: string): boolean {
  if (line.length > HEADING_MAX_LENGTH) return false;
  if (line.endsWith(":")) return line.length > 1;
  return (
    !line.includes(",") &&
    !/\p{Ll}/u.test(line) &&
    /\p{L}{2,}/u.test(line) &&
    (line.match(/\p{Lu}/gu)?.length ?? 0) >= 4
  );
}

/**
 * The structure of a plain-text job description: blank lines split
 * paragraphs, lines that start with "-" or "*" and a space, or with "•" or
 * "·", become list items (blank lines between items keep one list, and the
 * line after a lone marker is its item unless a blank line comes first). A
 * line right after an item continues it when it is indented more than the
 * item's line, or starts with an all lowercase word after an item that does
 * not end a sentence. Short lines that end with ":"
 * or are in capitals become headings (without the colon) when text follows
 * them: a last line such as "US ONLY" heads nothing, so it stays text.
 * Other lines join their paragraph as line breaks. The text is never read as
 * HTML: tags stay text. Each line is read in linear time (no backtracking
 * pattern).
 */
export function parseJobDescription(text: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] | null = null;
  /** A lone marker waits for its item on the next line. */
  let markerWaiting = false;
  /** Indentation of the list item on the previous line, or null when the previous line was no item. */
  let itemIndent: number | null = null;
  const endParagraph = () => {
    if (paragraph.length > 0) blocks.push({ type: "paragraph", text: paragraph.join("\n") });
    paragraph = [];
  };

  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  // A heading needs text after it.
  let lastTextIndex = lines.length - 1;
  while (lastTextIndex >= 0 && !lines[lastTextIndex].trim()) lastTextIndex -= 1;

  for (const [index, rawLine] of lines.entries()) {
    const line = rawLine.trim();
    const indent = INDENT.exec(rawLine)?.[0].length ?? 0;
    if (!line) {
      endParagraph();
      markerWaiting = false;
      itemIndent = null;
      continue;
    }
    if (LONE_MARKER.test(line)) {
      endParagraph();
      markerWaiting = true;
      itemIndent = null;
      continue;
    }
    const marker = LIST_MARKER.exec(line);
    if (marker || markerWaiting) {
      markerWaiting = false;
      endParagraph();
      if (!list) {
        list = [];
        blocks.push({ type: "list", items: list });
      }
      list.push(marker ? line.slice(marker[0].length).trim() : line);
      itemIndent = indent;
      continue;
    }
    if (list && itemIndent !== null) {
      const item = list[list.length - 1];
      if (indent > itemIndent || (LOWERCASE_WORD.test(line) && !SENTENCE_END.test(item))) {
        list[list.length - 1] = `${item} ${line}`;
        continue;
      }
    }
    itemIndent = null;
    list = null;
    if (index < lastTextIndex && isHeadingLine(line)) {
      endParagraph();
      blocks.push({ type: "heading", text: line.replace(/:$/, "").trim() });
    } else {
      paragraph.push(line);
    }
  }
  endParagraph();
  return blocks;
}

// ==================== SALARY ====================

const toPositiveAmount = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;

/** Hours, days, weeks or months in a year, as the backend annualizes posted salaries. */
export const SALARY_PERIOD_MULTIPLIERS: Record<SalaryPeriod, number> = {
  hour: 2080,
  day: 260,
  week: 52,
  month: 12,
  year: 1,
};

const normalizeCurrency = (currency: string | null | undefined) =>
  (currency ?? "").trim().toUpperCase() || "USD";

const toSalaryPeriod = (period: string | null | undefined): SalaryPeriod =>
  period && Object.prototype.hasOwnProperty.call(SALARY_PERIOD_MULTIPLIERS, period)
    ? (period as SalaryPeriod)
    : "year";

/**
 * An amount of money for a salary: up to 2 decimals under 1,000 ("$25.5",
 * "PLN 120"), compact from 1,000 ("$80K", "ARS 1.5M"), or with
 * `significant` digits ("$64K" for an estimate). Unknown ISO 4217 codes read
 * "<CODE> 120K".
 */
interface MoneyFormat {
  /** Compact with this many significant digits (estimates). */
  significant?: number;
  /** Show the currency's minor unit ("$25.50"), for amounts under 1,000. */
  cents?: boolean;
  /** Round down (a minimum must not read higher than it is). */
  floor?: boolean;
}

/** Fraction digits of the currency's minor unit (USD 2, JPY 0); 2 for codes Intl cannot format. */
function currencyFractionDigits(currency: string): number {
  try {
    // The minor unit does not depend on the language.
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/** An amount under 1,000 with a fractional part in cents. */
const hasCents = (amount: number) => amount < 1000 && Math.round(amount * 100) % 100 !== 0;

function formatMoney(
  amount: number,
  currency: string,
  { significant, cents = false, floor = false }: MoneyFormat = {},
  locale = "en"
): string {
  const fraction = currencyFractionDigits(currency);
  const digits: Intl.NumberFormatOptions = significant
    ? { notation: "compact", maximumSignificantDigits: significant }
    : amount >= 1000
      ? { notation: "compact", maximumFractionDigits: 1 }
      : { minimumFractionDigits: cents ? fraction : 0, maximumFractionDigits: fraction };
  if (floor) digits.roundingMode = "floor";
  try {
    return new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency, ...digits }).format(amount);
  } catch {
    return `${currency} ${new Intl.NumberFormat(intlLocale(locale), digits).format(amount)}`;
  }
}

/**
 * "$80K - $120K", or "PLN 120 - 180" for a currency written as its code (the
 * code once). Equal bounds read as one amount; when either bound has cents,
 * both show them ("$25.50 - $28.85").
 */
function formatMoneyRange(low: number, high: number, currency: string, significant?: number, locale = "en"): string {
  const cents = !significant && (hasCents(low) || hasCents(high));
  const lowText = formatMoney(Math.min(low, high), currency, { significant, cents }, locale);
  const highText = formatMoney(Math.max(low, high), currency, { significant, cents }, locale);
  if (lowText === highText) return lowText;
  const prefix = new RegExp(`^${currency}\\s*`);
  const shownHigh = prefix.test(lowText) ? highText.replace(prefix, "") : highText;
  return `${lowText} - ${shownHigh}`;
}

/**
 * A salary as posted, from its annualized bounds and the posted `period`
 * (null reads as yearly): "$80K - $120K/yr", "PLN 120 - 180/hour", "ARS 1.5M
 * - 2M/month", "From $90K/yr", "Up to $25/hour". Null when neither bound is set.
 */
export function formatSalaryRange(
  min: number | undefined,
  max: number | undefined,
  currency: string = "USD",
  period?: SalaryPeriod | null,
  { t, locale } = englishText
): string | null {
  const salaryPeriod = toSalaryPeriod(period);
  const divisor = SALARY_PERIOD_MULTIPLIERS[salaryPeriod];
  const low = toPositiveAmount(min);
  const high = toPositiveAmount(max);
  const code = normalizeCurrency(currency);
  const perPeriod = (amount: string) => t(`salary.perPeriod.${salaryPeriod}`, { amount });

  if (low !== null && high !== null) return perPeriod(formatMoneyRange(low / divisor, high / divisor, code, undefined, locale));
  if (low !== null) {
    return perPeriod(t("salary.from", { amount: formatMoney(low / divisor, code, { cents: hasCents(low / divisor) }, locale) }));
  }
  if (high !== null) {
    return perPeriod(t("salary.upTo", { amount: formatMoney(high / divisor, code, { cents: hasCents(high / divisor) }, locale) }));
  }
  return null;
}

/** A suggested salary filter amount in compact notation, e.g. "ARS 1.5M", "$50K". */
export function formatSalaryAmount(amount: number, currency: string = "USD", { locale } = englishText): string {
  return formatMoney(Math.max(0, amount), normalizeCurrency(currency), {}, locale);
}

/** Minimum salary filter label, rounded down: "$50K+/yr", "ARS 2M+/month" (2,050,000 too). */
export function formatSalaryFloor(
  amount: number,
  currency: string = "USD",
  period: SalaryFilterPeriod = "year",
  { t, locale } = englishText
): string {
  return t(`salary.perPeriod.${period}`, {
    amount: `${formatMoney(Math.max(0, amount), normalizeCurrency(currency), { floor: true }, locale)}+`,
  });
}

/** Credit the exchange rate terms require wherever converted amounts are used. */
export const EXCHANGE_RATES_CREDIT = { label: englishText.t("salary.ratesCredit"), href: "https://www.exchangerate-api.com" } as const;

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
  const minUsd = toPositiveAmount(job.salaryMinUsd);
  const maxUsd = toPositiveAmount(job.salaryMaxUsd);
  if (minUsd === null && maxUsd === null) return false;
  const currency = (job.salaryCurrency ?? "").trim().toUpperCase();
  if (currency) return currency !== "USD";
  return minUsd !== toPositiveAmount(job.salaryMin) || maxUsd !== toPositiveAmount(job.salaryMax);
}

export interface SalaryEstimate {
  /** E.g. "about $64K - $96K USD a year (full-time estimate)". */
  text: string;
  /** The amounts were converted with the exchange rates (credit them). */
  converted: boolean;
}

/**
 * The yearly USD equivalent shown under a salary that is not posted in USD
 * per year: "about $64K - $96K USD a year", plus "(full-time estimate)" for
 * hourly, daily and weekly pay. Converted salaries use the USD amounts; USD
 * salaries their own annualized ones. Null for yearly USD salaries and when
 * no USD amount is known.
 */
export function formatSalaryEstimate(
  job: ConvertibleSalary & Pick<JobListing, "salaryPeriod">,
  { t, locale } = englishText
): SalaryEstimate | null {
  const period = toSalaryPeriod(job.salaryPeriod);
  const converted = isConvertedSalary(job);
  const inUsd = !converted && normalizeCurrency(job.salaryCurrency) === "USD";
  if ((!converted && !inUsd) || (inUsd && period === "year")) return null;

  const low = toPositiveAmount(converted ? job.salaryMinUsd : job.salaryMin);
  const high = toPositiveAmount(converted ? job.salaryMaxUsd : job.salaryMax);
  let text: string;
  if (low !== null && high !== null) text = t("salary.estimate.range", { amounts: formatMoneyRange(low, high, "USD", 2, locale) });
  else if (low !== null) text = t("salary.estimate.from", { amount: formatMoney(low, "USD", { significant: 2 }, locale) });
  else if (high !== null) text = t("salary.estimate.upTo", { amount: formatMoney(high, "USD", { significant: 2 }, locale) });
  else return null;

  const partTime = period === "hour" || period === "day" || period === "week";
  return { text: partTime ? t("salary.estimate.partTime", { text }) : text, converted };
}

// ==================== ESTIMATES ====================

const centsFormat = (locale: string) =>
  new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/**
 * An estimated cost in words, the one way estimates are written: "about
 * $0.06" (rounded up to the cent), "less than $0.01" for a fraction of a
 * cent, "$0.00" for nothing. Charges and balances keep their exact amounts.
 */
export function formatEstimatedCost(cents: number, { t, locale } = englishText): string {
  // Estimates carry up to 4 decimals: round those first, so 52.0000000001 is not 53.
  const amount = Math.round(cents * 10_000) / 10_000;
  const format = centsFormat(locale);
  if (!(amount > 0)) return format.format(0);
  if (amount < 1) return t("cost.lessThan", { amount: format.format(0.01) });
  return t("cost.about", { amount: format.format(Math.ceil(amount) / 100) });
}

// ==================== API ERRORS ====================
// `AllExceptionsFilter` nests object errors under `message` (`{ message: { message, code } }`).
// The axios interceptor reads the text out of that, so `ApiError.message` is the
// readable text, but the `code` and the other fields live only in `ApiError.errorData`.
// These helpers read `errorData` (duck typed, so this module does not import the axios client).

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
  CV_NOT_FOUND: true,
  UNKNOWN_CURRENCY: true,
  ACCOUNT_NOT_FOUND: true,
  MATCH_QUEUE_FULL: true,
  NOTHING_TO_SCORE: true,
  ESTIMATE_CHANGED: true,
  RUN_NOT_CANCELLABLE: true,
  DESCRIPTION_TOO_SHORT: true,
  MANUAL_POSTINGS_LIMIT: true,
  PROFILE_EMPTY: true,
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

/**
 * No answer from the server: the API client's network error (a 503 without
 * a body) or a 503 whose body is not the API's (e.g. from a proxy).
 */
export function isNoResponse(err: unknown): boolean {
  const { status, body } = readApiError(err);
  return status === 503 && body?.message === undefined;
}

/** What a search without a Location needs (400 LOCATION_REQUIRED, or caught before the request). */
export const LOCATION_REQUIRED_MESSAGE = englishText.t("errors.locationRequired");

/** A posting that is no longer in the user's feed (404 JOB_NOT_FOUND). */
export const JOB_NOT_FOUND_MESSAGE = englishText.t("errors.jobNotFound");

/** No account row for the signed-in user (404 ACCOUNT_NOT_FOUND): nothing works until a new sign-in. */
export const ACCOUNT_NOT_FOUND_MESSAGE = englishText.t("errors.accountNotFound");

/** Every job of a scoring request is already scored or waiting to be scored (409 NOTHING_TO_SCORE). */
export const NOTHING_TO_SCORE_MESSAGE = englishText.t("errors.nothingToScore");

/** Nothing of a scoring request can be scored: the jobs left only have a short description. */
export const NOTHING_SCORABLE_MESSAGE = englishText.t("errors.nothingScorable");

/**
 * Why a scoring request has nothing to score, from its counts (an estimate's
 * `alreadyQueuedJobs` and `unscorableJobs`, or a 409 NOTHING_TO_SCORE's
 * `details.alreadyQueued` and `details.unscorable`): too short descriptions
 * when that is the whole reason, else the "already scored" message.
 */
export function nothingToScoreMessage(alreadyQueued: unknown, unscorable: unknown, { t } = englishText): string {
  const count = (value: unknown) => toFiniteNumber(value) ?? 0;
  return count(alreadyQueued) === 0 && count(unscorable) > 0 ? t("errors.nothingScorable") : t("errors.nothingToScore");
}

/** A score with no filled profile section (422 PROFILE_EMPTY): there is nothing to compare the job with. */
export const PROFILE_EMPTY_MESSAGE = englishText.t("errors.profileEmpty");

/** Where the user fills the profile that scores compare jobs with. */
export const PROFILE_PATH = "/dashboard/profile";

/** The user's scoring queue is full (409 MATCH_QUEUE_FULL). */
export const MATCH_QUEUE_FULL_MESSAGE = englishText.t("errors.matchQueueFull");

/** The cost of a scoring request is no longer the one the user confirmed (409 ESTIMATE_CHANGED). */
export const ESTIMATE_CHANGED_MESSAGE = englishText.t("errors.estimateChanged");

/** The server could not be reached (`isNoResponse`). */
export const NO_RESPONSE_MESSAGE = englishText.t("errors.noResponse");

/** The public board's search failed, or every job source failed (`PublicJobSearchResponse.unavailable`). */
export const PUBLIC_SEARCH_UNAVAILABLE_MESSAGE = englishText.t("errors.publicSearchUnavailable");

/** The message key of each jobs code a user can understand and act on; other codes get the caller's fallback. */
const FRIENDLY_ERROR_KEYS: Partial<Record<JobsErrorCode, FriendlyErrorKey>> = {
  JOB_NOT_FOUND: "jobNotFound",
  // A search run refused because the job sources were asked too often.
  PROVIDER_BUDGET_EXCEEDED: "providerBudgetExceeded",
  TEMPLATE_NOT_FOUND: "templateNotFound",
  CV_NOT_FOUND: "cvNotFound",
  SEARCH_IN_PROGRESS: "searchInProgress",
  DRAFT_EMPTY: "draftEmpty",
  LOCATION_REQUIRED: "locationRequired",
  UNKNOWN_CURRENCY: "unknownCurrency",
  TAILOR_IN_PROGRESS: "tailorInProgress",
  SAVED_SEARCH_NOT_FOUND: "savedSearchNotFound",
  ACCOUNT_NOT_FOUND: "accountNotFound",
  MATCH_QUEUE_FULL: "matchQueueFull",
  NOTHING_TO_SCORE: "nothingToScore",
  ESTIMATE_CHANGED: "estimateChanged",
  // A queued scoring run that started before the cancel arrived.
  RUN_NOT_CANCELLABLE: "runNotCancellable",
  DESCRIPTION_TOO_SHORT: "descriptionTooShort",
  PROFILE_EMPTY: "profileEmpty",
};

type FriendlyErrorKey =
  | "jobNotFound"
  | "providerBudgetExceeded"
  | "templateNotFound"
  | "cvNotFound"
  | "searchInProgress"
  | "draftEmpty"
  | "locationRequired"
  | "unknownCurrency"
  | "tailorInProgress"
  | "savedSearchNotFound"
  | "accountNotFound"
  | "matchQueueFull"
  | "nothingToScore"
  | "estimateChanged"
  | "runNotCancellable"
  | "descriptionTooShort"
  | "profileEmpty";

/**
 * A message written for users for any API error; the server's and the
 * transport's own texts (unknown codes, 5xx bodies, validation messages,
 * "Network Error...") are never shown. In order: the text of a known jobs
 * code, a retry message for any 429, the "could not reach Curri" message when
 * the server could not be reached, else `fallback` (what the caller was doing).
 */
export function getJobsErrorMessage(err: unknown, fallback: string, { t } = englishText): string {
  const code = getJobsErrorCode(err);
  const key = code ? FRIENDLY_ERROR_KEYS[code] : undefined;
  if (key) return t(`errors.${key}`);
  if (getApiErrorStatus(err) === 429) return t("errors.tooManyRequests");
  return isNoResponse(err) ? t("errors.noResponse") : fallback;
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

/**
 * Days after its posting date a job counts as "May be closed" (the
 * backend's `STALE_POSTED_DAYS`; the backend's `isStalePosting` counts a job
 * expiring this very millisecond as open, this as closed, which only keeps
 * the page out a millisecond sooner).
 */
export const STALE_POSTED_DAYS = 90;

/**
 * Whether a job counts as "May be closed": posted more than
 * {@link STALE_POSTED_DAYS} days ago, or past the expiry its source set
 * (a company board's job leaves with `expiresAt` set to the day it left).
 * An undated job without an expiry does not.
 */
export function isStaleJob(
  job: Pick<JobListing, "postedDate" | "expiresAt">,
  now: number
): boolean {
  const posted = job.postedDate ? Date.parse(job.postedDate) : NaN;
  if (Number.isFinite(posted) && posted < now - STALE_POSTED_DAYS * DAY_MS) return true;
  const expires = job.expiresAt ? Date.parse(job.expiresAt) : NaN;
  return Number.isFinite(expires) && expires <= now;
}

/**
 * Fewest characters of description, trimmed, an indexable job has (the
 * backend's `MIN_INDEXABLE_DESCRIPTION_CHARS`): a shorter one is a thin
 * page, or a provider's "No description available." placeholder.
 */
export const MIN_INDEXABLE_DESCRIPTION_CHARS = 80;

/**
 * Whether a job's public page may be indexed and carry JobPosting markup:
 * Curri syndicates its source (`syndicationAllowed`, set by the backend:
 * the terms allow it or say nothing, and the source is read now and on the
 * public board), its description is complete and has
 * {@link MIN_INDEXABLE_DESCRIPTION_CHARS} (an excerpt or a placeholder
 * makes a thin page, and Google forbids incomplete descriptions in job
 * markup), and it is not "May be closed" (Google forbids markup on closed
 * jobs, and some sources never say when a job closed). The backend's
 * sitemap (`sitemapVisibleSql`) lists these, less the ones within a day of
 * "May be closed".
 */
export function isIndexableJob(
  job: Pick<
    JobListing,
    "syndicationAllowed" | "descriptionComplete" | "description" | "postedDate" | "expiresAt"
  >,
  now: number
): boolean {
  return (
    job.syndicationAllowed === true &&
    job.descriptionComplete !== false &&
    job.description.trim().length >= MIN_INDEXABLE_DESCRIPTION_CHARS &&
    !isStaleJob(job, now)
  );
}

/**
 * When a job's markup stops holding: its expiry, or the day it turns "May
 * be closed" by age ({@link STALE_POSTED_DAYS} after posting), whichever
 * comes first, so Google drops the listing even before it crawls the page
 * again. null when the job has neither.
 */
function jobPostingValidThrough(job: Pick<JobListing, "postedDate" | "expiresAt">): string | null {
  const expires = job.expiresAt ? Date.parse(job.expiresAt) : NaN;
  const posted = job.postedDate ? Date.parse(job.postedDate) : NaN;
  const staleAt = Number.isFinite(posted) ? posted + STALE_POSTED_DAYS * DAY_MS : NaN;
  const ends = [expires, staleAt].filter(Number.isFinite);
  return ends.length > 0 ? new Date(Math.min(...ends)).toISOString() : null;
}

/** Plain-text job description as HTML (Google reads `description` as HTML). */
function descriptionHtml(text: string): string {
  return text
    .trim()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\r\n?/g, "\n")
    .replace(/\n/g, "<br>");
}

/**
 * Where a JobPosting's job is done: `jobLocation` for an on-site job (its
 * location text and country), `jobLocationType` TELECOMMUTE and
 * `applicantLocationRequirements` (the countries) for a remote one. null
 * when Google's required location data is missing: an on-site job with no
 * location, or a remote one open to no listed country (worldwide or
 * unknown), since Google asks for at least one.
 */
function jobPostingLocation(job: JobListing): Record<string, unknown> | null {
  const remote = job.isRemote === true || job.remoteScope != null;
  if (remote) {
    const countries = job.remoteScope === "restricted" ? (job.locationRestrictions ?? []) : [];
    if (countries.length === 0) return null;
    return {
      jobLocationType: "TELECOMMUTE",
      applicantLocationRequirements: countries.map((code) => ({
        "@type": "Country",
        name: countryName(code),
      })),
    };
  }
  const locality = job.location.trim();
  if (!locality && !job.country) return null;
  return {
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        ...(locality ? { addressLocality: locality } : {}),
        ...(job.country ? { addressCountry: job.country } : {}),
      },
    },
  };
}

/**
 * schema.org `JobPosting` for an indexable job's page ({@link
 * isIndexableJob}), as Google's job posting rules ask: the title as the
 * source gave it, the full description, the hiring company, where the job
 * is done, the posted date, the annual salary when its currency is known,
 * and `validThrough` (see {@link jobPostingValidThrough}). null when the job is
 * not indexable at `now`, or a property Google requires is missing (no
 * company, no posted date, no location: see {@link jobPostingLocation}).
 */
export function buildJobPostingJsonLd(
  job: JobListing,
  canonicalUrl: string,
  now: number
): Record<string, unknown> | null {
  if (!isIndexableJob(job, now)) return null;
  const company = job.company.trim();
  const description = job.description.trim();
  const datePosted = job.postedDate && Number.isFinite(Date.parse(job.postedDate)) ? job.postedDate : null;
  const location = jobPostingLocation(job);
  if (!job.title.trim() || !company || !description || !datePosted || !location) return null;

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: descriptionHtml(description),
    datePosted,
    hiringOrganization: { "@type": "Organization", name: company },
    ...location,
  };

  const validThrough = jobPostingValidThrough(job);
  if (validThrough) jsonLd.validThrough = validThrough;

  const employmentType = toSchemaOrgEmploymentType(job.employmentType);
  if (employmentType) jsonLd.employmentType = employmentType;

  const minValue = toPositiveAmount(job.salaryMin);
  const maxValue = toPositiveAmount(job.salaryMax);
  const currency = job.salaryCurrency?.trim().toUpperCase();
  if (currency && (minValue !== null || maxValue !== null)) {
    jsonLd.baseSalary = {
      "@type": "MonetaryAmount",
      currency,
      value: {
        "@type": "QuantitativeValue",
        unitText: "YEAR",
        ...(minValue !== null ? { minValue } : {}),
        ...(maxValue !== null ? { maxValue } : {}),
      },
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
