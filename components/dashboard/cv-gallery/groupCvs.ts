/**
 * Groups of the All CVs gallery. Pure (no React): the cards come in the
 * current sort and keep that order inside each group; empty groups are left
 * out. A CV with two tags is in both tag groups (selection is by id).
 */
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import { GalleryGroupBy, SortField, SortFields } from "../cv-management/types";
import { SENIORITIES, seniorityLabels } from "@/lib/jobs/jobFilters";
import { formatRoleCategory } from "@/lib/jobs/jobUtils";
import { englishText, type JobsText } from "@/lib/jobs/jobsText";
import { intlLocale } from "@/lib/i18n/format";
import { englishCv, type CvText } from "../cv-management/cvText";

/** What the groups need to write their labels: the `cv` translator and locale, and the `jobs` ones (seniorities, roles). */
export interface GroupText extends CvText {
  jobs: JobsText;
}

/** English, for a caller without the site locale (and the tests). */
const englishGroupText: GroupText = { ...englishCv, jobs: englishText };

export interface CvGroup {
  /** Unique across group-bys: `${groupBy}:${value}`, or `${groupBy}` alone for the "none of these" group. */
  key: string;
  label: string;
  cvs: CvMetadata[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Latest: changed within this many days. */
export const LATEST_DAYS = 7;
/** Last 30 days: changed after Latest and within this many days; Older beyond. */
export const RECENT_DAYS = 30;

const STATUS_ORDER: readonly CvStatus[] = [
  CvStatus.DRAFT,
  CvStatus.PREVIEW_READY,
  CvStatus.FINALIZED,
  CvStatus.ERROR,
  CvStatus.ARCHIVED,
];

/** The words of each status, in the site locale (`cv.status`). */
export const statusLabels = ({ t }: CvText): Record<CvStatus, string> => ({
  [CvStatus.DRAFT]: t("status.draft"),
  [CvStatus.PREVIEW_READY]: t("status.previewReady"),
  [CvStatus.FINALIZED]: t("status.finalized"),
  [CvStatus.ERROR]: t("status.error"),
  [CvStatus.ARCHIVED]: t("status.archived"),
});

/** The English words of each status, for a caller that has no locale yet; code with a `CvText` uses `statusLabels`. */
export const STATUS_LABELS: Record<CvStatus, string> = statusLabels(englishCv);

/** Each status's dot colour (theme palette paths), shown before its label on tiles and the Applications page. */
export const STATUS_DOT_COLORS: Record<CvStatus, string> = {
  [CvStatus.FINALIZED]: "success.main",
  [CvStatus.PREVIEW_READY]: "info.main",
  [CvStatus.DRAFT]: "warning.main",
  [CvStatus.ERROR]: "error.main",
  [CvStatus.ARCHIVED]: "text.disabled",
};

/** The group-bys of the View menu, in menu order: None first, the default. */
export const GROUP_BY_OPTIONS: readonly GalleryGroupBy[] = ["none", "recency", "month", "status", "company", "tag", "seniority", "role"];

/** A CV's target seniority label (the jobs board's labels), or null when not classified. */
export const cvSeniorityLabel = (cv: CvMetadata, jobs: JobsText = englishText): string | null =>
  cv.seniority && SENIORITIES.includes(cv.seniority) ? seniorityLabels(jobs)[cv.seniority] : null;

/** A CV's target role label (the jobs board's role names), or null when not classified. */
export const cvRoleLabel = (cv: CvMetadata, jobs: JobsText = englishText): string | null =>
  cv.role_category?.trim() ? formatRoleCategory(cv.role_category, jobs) : null;

const compareLabels = (locale: string) => (a: CvGroup, b: CvGroup) =>
  a.label.localeCompare(b.label, intlLocale(locale), { sensitivity: "base" });

/** Groups in a fixed order of values, then the "none of these" group (if given). */
function groupByFixedOrder(
  cvs: CvMetadata[],
  prefix: string,
  order: readonly { value: string; label: string }[],
  valueOf: (cv: CvMetadata) => string | null,
  missingLabel?: string
): CvGroup[] {
  const groups = order.map(({ value, label }) => ({ key: `${prefix}:${value}`, label, cvs: [] as CvMetadata[] }));
  const missing: CvGroup = { key: prefix, label: missingLabel ?? "", cvs: [] };
  for (const cv of cvs) {
    const value = valueOf(cv);
    const group = value === null ? undefined : groups[order.findIndex((item) => item.value === value)];
    (group ?? missing).cvs.push(cv);
  }
  return [...groups, ...(missingLabel ? [missing] : [])].filter((group) => group.cvs.length > 0);
}

/** One group per value (several per CV allowed), sorted by label, then the "none" group last. */
function groupByValues(
  cvs: CvMetadata[],
  prefix: string,
  valuesOf: (cv: CvMetadata) => { value: string; label: string }[],
  missingLabel: string,
  locale: string
): CvGroup[] {
  const groups = new Map<string, CvGroup>();
  const missing: CvGroup = { key: prefix, label: missingLabel, cvs: [] };
  for (const cv of cvs) {
    const values = valuesOf(cv);
    if (values.length === 0) missing.cvs.push(cv);
    for (const { value, label } of values) {
      const key = `${prefix}:${value}`;
      const group = groups.get(key) ?? { key, label, cvs: [] };
      group.cvs.push(cv);
      groups.set(key, group);
    }
  }
  const sorted = [...groups.values()].sort(compareLabels(locale));
  return missing.cvs.length > 0 ? [...sorted, missing] : sorted;
}

/** The date the time groups (Recency, Month) use: created when sorting by created date, else last updated. */
const groupDateOf = (cv: CvMetadata, sortBy: SortField): Date =>
  new Date(sortBy === SortFields.CREATED_AT ? cv.created_at : cv.updated_at);

function recencyOf(cv: CvMetadata, sortBy: SortField, now: Date): string {
  const age = now.getTime() - groupDateOf(cv, sortBy).getTime();
  if (!(age > LATEST_DAYS * DAY_MS)) return "latest";
  if (age <= RECENT_DAYS * DAY_MS) return "last30";
  return "older";
}

/** One group per calendar month (local time), newest month first, labelled "October 2026"; CVs with no valid date last. */
function groupByMonth(cvs: CvMetadata[], sortBy: SortField, { t, locale }: CvText): CvGroup[] {
  const groups = new Map<string, CvGroup & { start: number }>();
  const missing: CvGroup = { key: "month", label: t("gallery.groups.noDate"), cvs: [] };
  for (const cv of cvs) {
    const date = groupDateOf(cv, sortBy);
    if (Number.isNaN(date.getTime())) {
      missing.cvs.push(cv);
      continue;
    }
    const start = new Date(date.getFullYear(), date.getMonth(), 1);
    const key = `month:${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
    const group = groups.get(key) ?? {
      key,
      label: start.toLocaleDateString(intlLocale(locale), { month: "long", year: "numeric" }),
      cvs: [],
      start: start.getTime(),
    };
    group.cvs.push(cv);
    groups.set(key, group);
  }
  const sorted = [...groups.values()]
    .sort((a, b) => b.start - a.start)
    .map(({ key, label, cvs: members }) => ({ key, label, cvs: members }));
  return missing.cvs.length > 0 ? [...sorted, missing] : sorted;
}

/**
 * The gallery's groups for `cvs` (already filtered and sorted).
 * Recency and Month use `created_at` when sorting by created date, else `updated_at`.
 */
export function groupCvs(
  cvs: CvMetadata[],
  groupBy: GalleryGroupBy,
  sortBy: SortField,
  now: Date,
  text: GroupText = englishGroupText
): CvGroup[] {
  const { t, locale, jobs } = text;
  switch (groupBy) {
    case "month":
      return groupByMonth(cvs, sortBy, text);
    case "status":
      return groupByFixedOrder(
        cvs,
        "status",
        STATUS_ORDER.map((status) => ({ value: status, label: statusLabels(text)[status] })),
        (cv) => cv.status ?? null,
        t("gallery.groups.noStatus")
      );
    case "company":
      return groupByValues(
        cvs,
        "company",
        (cv) => {
          const name = cv.company_name?.trim();
          return name ? [{ value: name.toLowerCase(), label: name }] : [];
        },
        t("gallery.groups.noCompany"),
        locale
      );
    case "tag":
      return groupByValues(
        cvs,
        "tag",
        (cv) =>
          [...new Set((cv.tags ?? []).filter((tag) => tag.trim()))].map((tag) => ({ value: tag, label: tag })),
        t("gallery.groups.untagged"),
        locale
      );
    case "seniority":
      return groupByFixedOrder(
        cvs,
        "seniority",
        SENIORITIES.map((seniority) => ({ value: seniority, label: seniorityLabels(jobs)[seniority] })),
        // Unknown values land in "No target role" too.
        (cv) => cv.seniority ?? null,
        t("gallery.groups.noTargetRole")
      );
    case "role":
      return groupByValues(
        cvs,
        "role",
        (cv) => {
          const label = cvRoleLabel(cv, jobs);
          return label && cv.role_category ? [{ value: cv.role_category, label }] : [];
        },
        t("gallery.groups.unclassified"),
        locale
      );
    case "none":
      return cvs.length > 0 ? [{ key: "none", label: t("gallery.groups.all"), cvs }] : [];
    case "recency":
    default:
      return groupByFixedOrder(
        cvs,
        "recency",
        [
          { value: "latest", label: t("gallery.groups.latest") },
          { value: "last30", label: t("gallery.groups.last30") },
          { value: "older", label: t("gallery.groups.older") },
        ],
        (cv) => recencyOf(cv, sortBy, now)
      );
  }
}
