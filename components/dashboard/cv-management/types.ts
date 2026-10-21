/**
 * Shared types for CV Management components
 * Provides type safety and prevents magic strings
 */

/**
 * Application status types
 * Must match backend CvApplicationStatus enum
 */
export type ApplicationStatus =
  | "APPLIED"
  | "INTERVIEWING"
  | "OFFER"
  | "REJECTED"
  | "WITHDRAWN"
  | "ACCEPTED";

/**
 * Application stage types: the last open stage an application had, so a
 * closed one (REJECTED, WITHDRAWN) says where it closed
 * Must match backend CvApplicationStage enum
 */
export type ApplicationStage = "APPLIED" | "INTERVIEWING" | "OFFER";

/**
 * Application priority types
 * Must match backend CvApplicationPriority enum
 */
export type ApplicationPriority = "HIGH" | "MEDIUM" | "LOW";

/**
 * Sort field types for CV list
 * Defines valid sortable fields
 */
export type SortField =
  | "updated_at"
  | "cv_name"
  | "application_count"
  | "created_at";

/**
 * Sort order types
 */
export type SortOrder = "asc" | "desc";

/**
 * How the All CVs gallery groups its cards
 */
export type GalleryGroupBy =
  | "recency"
  | "month"
  | "status"
  | "company"
  | "tag"
  | "seniority"
  | "role"
  | "none";

/**
 * Sort field constants
 * Use these instead of string literals to prevent typos
 */
export const SortFields = {
  UPDATED_AT: "updated_at",
  CV_NAME: "cv_name",
  APPLICATION_COUNT: "application_count",
  CREATED_AT: "created_at",
} as const;

/**
 * Application status constants
 * Use these for consistent status values
 * Must match backend CvApplicationStatus enum
 */
export const ApplicationStatuses = {
  APPLIED: "APPLIED",
  INTERVIEWING: "INTERVIEWING",
  OFFER: "OFFER",
  REJECTED: "REJECTED",
  WITHDRAWN: "WITHDRAWN",
  ACCEPTED: "ACCEPTED",
} as const;

/**
 * Application stage constants
 * Must match backend CvApplicationStage enum
 */
export const ApplicationStages = {
  APPLIED: "APPLIED",
  INTERVIEWING: "INTERVIEWING",
  OFFER: "OFFER",
} as const;

/**
 * Application priority constants
 * Must match backend CvApplicationPriority enum
 */
export const ApplicationPriorities = {
  HIGH: "HIGH",
  MEDIUM: "MEDIUM",
  LOW: "LOW",
} as const;
