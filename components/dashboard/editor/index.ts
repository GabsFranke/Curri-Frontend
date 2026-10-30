/**
 * Export all editor components for easy importing
 */

// Utility functions and hooks
export * from "./styleUtils";

// Re-export types and constants for convenience
export type {
  StyleVariables,
  EditorContext,
  StyleSection,
  StyleControlType,
  Template,
  TemplateStyle,
  CVMetadata,
  CVSectionVisibility,
} from "@/types/style.types";

// LivePreview types
export type { LivePreviewProps, PreviewContent } from "../preview/LivePreview";

// Re-export preview types from preview module
export type { ZoomLevel } from "../preview";

export { DEFAULT_STYLE_VARIABLES } from "@/types/style.types";
