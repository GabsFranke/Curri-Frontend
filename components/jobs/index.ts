// Shared Jobs For You components (dashboard and public board).
export { default as JobCard } from "./JobCard";
export { default as JobCardGrid } from "./JobCardGrid";
export { default as JobStateChips } from "./JobStateChips";
export { default as StaleBadge } from "./StaleBadge";
export { default as SearchBar } from "./SearchBar";
export { default as MatchBadge, MATCH_TIER_META } from "./MatchBadge";
export { default as MatchBreakdown } from "./MatchBreakdown";
export { default as SkillProgressBar } from "./SkillProgressBar";
export { default as SkillBadge } from "./SkillBadge";
export { default as SalaryDisplay } from "./SalaryDisplay";
export { default as AgeBadge } from "./AgeBadge";
export { default as Pagination, MAX_JOB_PAGES } from "./Pagination";
export { default as EmptyState } from "./EmptyState";

export type { JobCardProps } from "./JobCard";
export type { JobCardGridProps } from "./JobCardGrid";
export type { JobStateChipsProps } from "./JobStateChips";
export type { StaleBadgeProps } from "./StaleBadge";
export type { SearchBarProps, SimpleSearchBarProps, MultiSearchBarProps } from "./SearchBar";
export type { MatchBadgeProps } from "./MatchBadge";
export type { MatchBreakdownProps } from "./MatchBreakdown";
export type { SkillProgressBarProps } from "./SkillProgressBar";
export type { SkillBadgeProps, SkillBadgeVariant } from "./SkillBadge";
export type { SalaryDisplayProps } from "./SalaryDisplay";
export type { AgeBadgeProps } from "./AgeBadge";
export type { PaginationProps } from "./Pagination";
export type { EmptyStateProps, EmptyStateAction } from "./EmptyState";
