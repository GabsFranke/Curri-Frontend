/**
 * Export all editor components for easy importing
 */

// Core StyleEditor components
export { StyleEditor } from "./StyleEditor";
export { EnhancedStyleEditor } from "./EnhancedStyleEditor";

// LivePreview components
export { default as LivePreview } from "./LivePreview";
export { default as TemplatePreview } from "./TemplatePreview";

// Utility functions and hooks
export * from "./styleUtils";

// Re-export types and constants for convenience
export type {
  IStyleVariables,
  EditorContext,
  StyleSection,
  StyleControlType,
  Template,
  TemplateCategory,
  CVMetadata,
  CVSectionVisibility,
} from "@/types/style.types";

// LivePreview types
export type { LivePreviewProps, PreviewContent } from "./LivePreview";

// Re-export preview types from preview module
export type { ZoomLevel } from "./preview";

export type { TemplatePreviewProps } from "./TemplatePreview";

export { DEFAULT_STYLE_VARIABLES } from "@/types/style.types";
