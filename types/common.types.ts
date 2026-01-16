/**
 * Common Type Definitions
 * 
 * Reusable types used across the application to avoid 'any' types.
 */

/**
 * Generic data object type
 */
export type DataObject = Record<string, unknown>;

/**
 * Generic item data with flexible structure
 */
export interface GenericItemData extends DataObject {
  [key: string]: unknown;
}

/**
 * Field value can be any primitive or complex type
 */
export type FieldValue = string | number | boolean | null | undefined | FieldValue[] | { [key: string]: FieldValue };

/**
 * Validation function type
 */
export type ValidationFunction<T = unknown> = (value: T) => boolean;

/**
 * Format function type for displaying values
 */
export type FormatFunction<T = unknown> = (value: T) => string;

/**
 * Parse function type for parsing string values
 */
export type ParseFunction<T = unknown> = (value: string) => T;

/**
 * Generic error handler
 */
export type ErrorHandler = (error: Error | unknown) => void;

/**
 * Progress callback for bulk operations
 */
export type ProgressCallback = (current: number, total: number) => void;

/**
 * Bulk operation result
 */
export interface BulkOperationResult {
  successCount: number;
  failureCount: number;
  errors: Array<{ versionId: string; error: unknown }>;
}

/**
 * Generic API response wrapper
 */
export interface ApiResponse<T = unknown> {
  data: T;
  message?: string;
  error?: string;
}

/**
 * Comparison result for two values
 */
export interface ComparisonResult<T = unknown> {
  old: T;
  new: T;
  changed: boolean;
}

/**
 * React component with children
 */
export interface WithChildren {
  children?: React.ReactNode;
}

/**
 * React component with className
 */
export interface WithClassName {
  className?: string;
}

/**
 * React component with style
 */
export interface WithStyle {
  style?: React.CSSProperties;
}

/**
 * Base props for most components
 */
export interface BaseComponentProps extends WithChildren, WithClassName, WithStyle {}
