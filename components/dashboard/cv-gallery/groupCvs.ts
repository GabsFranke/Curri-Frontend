/**
 * Groups of the All CVs gallery. Pure (no React): the cards come in the
 * current sort and keep that order inside each group; empty groups are left
 * out. A CV with two tags is in both tag groups (selection is by id).
 */
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import { GalleryGroupBy, SortField, SortFields } from "../cv-management/types";
import { SENIORITIES, SENIORITY_LABELS } from "@/lib/jobs/jobFilters";
import { formatRoleCategory } from "@/lib/jobs/jobUtils";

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

export const STATUS_LABELS: Record<CvStatus, string> = {
  [CvStatus.DRAFT]: "Draft",
  [CvStatus.PREVIEW_READY]: "Preview ready",
  [CvStatus.FINALIZED]: "Finalized",
  [CvStatus.ERROR]: "Error",
  [CvStatus.ARCHIVED]: "Archived",
};

/** The menu's labels of each group-by, in menu order. */
export const GROUP_BY_LABELS: Record<GalleryGroupBy, string> = {
  recency: "Recency",
  status: "Status",
  company: "Company",
  tag: "Tag",
  seniority: "Seniority",
  role: "Role",
  none: "None",
};

/** A CV's target seniority label (the jobs board's labels), or null when not classified. */
export const cvSeniorityLabel = (cv: CvMetadata): string | null =>
  cv.seniority && SENIORITIES.includes(cv.seniority) ? SENIORITY_LABELS[cv.seniority] : null;

/** A CV's target role label (the jobs board's role names), or null when not classified. */
export const cvRoleLabel = (cv: CvMetadata): string | null =>
  cv.role_category?.trim() ? formatRoleCategory(cv.role_category) : null;

const compareLabels = (a: CvGroup, b: CvGroup) =>
  a.label.localeCompare(b.label, undefined, { sensitivity: "base" });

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
  missingLabel: string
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
  const sorted = [...groups.values()].sort(compareLabels);
  return missing.cvs.length > 0 ? [...sorted, missing] : sorted;
}

function recencyOf(cv: CvMetadata, sortBy: SortField, now: Date): string {
  const date = sortBy === SortFields.CREATED_AT ? cv.created_at : cv.updated_at;
  const age = now.getTime() - new Date(date).getTime();
  if (!(age > LATEST_DAYS * DAY_MS)) return "latest";
  if (age <= RECENT_DAYS * DAY_MS) return "last30";
  return "older";
}

/**
 * The gallery's groups for `cvs` (already filtered and sorted).
 * Recency uses `created_at` when sorting by created date, else `updated_at`.
 */
export function groupCvs(
  cvs: CvMetadata[],
  groupBy: GalleryGroupBy,
  sortBy: SortField,
  now: Date
): CvGroup[] {
  switch (groupBy) {
    case "status":
      return groupByFixedOrder(
        cvs,
        "status",
        STATUS_ORDER.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
        (cv) => cv.status ?? null,
        "No status"
      );
    case "company":
      return groupByValues(
        cvs,
        "company",
        (cv) => {
          const name = cv.company_name?.trim();
          return name ? [{ value: name.toLowerCase(), label: name }] : [];
        },
        "No company"
      );
    case "tag":
      return groupByValues(
        cvs,
        "tag",
        (cv) =>
          [...new Set((cv.tags ?? []).filter((tag) => tag.trim()))].map((tag) => ({ value: tag, label: tag })),
        "Untagged"
      );
    case "seniority":
      return groupByFixedOrder(
        cvs,
        "seniority",
        SENIORITIES.map((seniority) => ({ value: seniority, label: SENIORITY_LABELS[seniority] })),
        // Unknown values land in "No target role" too.
        (cv) => cv.seniority ?? null,
        "No target role"
      );
    case "role":
      return groupByValues(
        cvs,
        "role",
        (cv) => {
          const label = cvRoleLabel(cv);
          return label && cv.role_category ? [{ value: cv.role_category, label }] : [];
        },
        "Unclassified"
      );
    case "none":
      return cvs.length > 0 ? [{ key: "none", label: "All CVs", cvs }] : [];
    case "recency":
    default:
      return groupByFixedOrder(
        cvs,
        "recency",
        [
          { value: "latest", label: "Latest" },
          { value: "last30", label: "Last 30 days" },
          { value: "older", label: "Older" },
        ],
        (cv) => recencyOf(cv, sortBy, now)
      );
  }
}
