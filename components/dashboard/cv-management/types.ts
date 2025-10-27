/**
 * Shared types for CV Management components
 * Provides type safety and prevents magic strings
 */

/**
 * Application status types
 * Used for status badges and filtering
 */
export type ApplicationStatus =
  | "Applied"
  | "Interview"
  | "Offer"
  | "Rejected"
  | "Withdrawn";

/**
 * Application priority types
 * Used for priority badges
 */
export type ApplicationPriority = "High" | "Medium" | "Low";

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
 */
export const ApplicationStatuses = {
  APPLIED: "Applied",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
} as const;

/**
 * Application priority constants
 */
export const ApplicationPriorities = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
} as const;
