/**
 * Context warning thresholds and configuration
 * Single source of truth for all context warning logic
 */

export const CONTEXT_WARNING_THRESHOLDS = {
  LOW: 60,
  MEDIUM: 75,
  HIGH: 85,
} as const;

export type ContextSeverity = "low" | "medium" | "high";

export const getContextSeverity = (percentage: number): ContextSeverity => {
  if (percentage >= CONTEXT_WARNING_THRESHOLDS.HIGH) return "high";
  if (percentage >= CONTEXT_WARNING_THRESHOLDS.MEDIUM) return "medium";
  return "low";
};

export const shouldShowWarning = (percentage: number): boolean => {
  return percentage >= CONTEXT_WARNING_THRESHOLDS.LOW;
};
