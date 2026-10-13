/**
 * Main export file for CV Template Editor types
 * This file consolidates all type definitions for easy importing throughout the application
 */

import { CVMetadata, StyleVariables, Template } from "./style.types";

// ==================== STYLE TYPES ====================
export type {
  // Core interfaces
  StyleVariables,
  Template,
  TemplateStyle,
  CVMetadata,
  CVSectionVisibility,
  
  // NEW: Layout-first architecture interfaces
  TemplateSections,
  TemplateSectionCss,
  ComposedTemplate,
  SectionStatus,

  // Enums and unions
  StyleSection,
  StyleControlType,
  EditorContext,
  EditorMode,
  EditorActionType,

  // Configuration and utility types
  StyleControl,
  StyleValidationResult,

  // API response types
  TemplateAPIResponse,
  TemplateCollectionResponse,
  CVAPIResponse,
} from "./style.types";

// Export default values
export {
  DEFAULT_STYLE_VARIABLES,
  DEFAULT_SECTION_VISIBILITY,
} from "./style.types";

// ==================== COMPONENT TYPES ====================
export type {
  // Preview component props
  PreviewContent,
  LivePreviewProps,
  CVPreviewProps,
  TemplatePreviewProps,

  // Style editor component props
  StyleEditorProps,
  StyleControlProps,
  ColorControlProps,
  SliderControlProps,

  // Panel component props
  TemplateEditorPanelProps,
  CVEditorPanelProps,
  CVTemplatesPanelProps,

  // Browser and gallery props
  TemplateBrowserProps,

  // Utility component props
  SectionVisibilityProps,
  StylePresetProps,
  TemplateThumbnailProps,

  // Modal and dialog props
  TemplateModalProps,
  ConfirmationDialogProps,
} from "./component.types";

// ==================== STORE TYPES ====================
export type {
  // State interfaces
  TemplateState,
  CVState,
  EditorUIState,
  SyncState,
  HistoryState,
  EditorStoreState,

  // Action interfaces
  TemplateActions,
  CVActions,
  UIActions,
  SyncActions,
  HistoryActions,
  EditorStoreActions,

  // Complete store interface
  EditorStore,
  EditorSelectors,

  // Configuration and utilities
  EditorStoreConfig,
  EditorStoreEvent,
  EditorStoreEventListener,

  // Hook types
  UseEditorReturn,
  UseEditorOptions,

  // Store utilities
  StoreResetOptions,
  StoreExport,
  StoreImportOptions,
} from "./store.types";

// ==================== EXISTING TYPES RE-EXPORTS ====================
// Re-export existing types for convenience
export type {
  // CV content types
  PersonalDetails,
  ExperienceItem,
  EducationItem,
  ProjectItem,
  SkillCategory,
  Skills,
  CertificationItem,
  AwardItem,
  PublicationItem,
  VolunteerExperienceItem,
  LanguageItem,
  CvPreviewContentType,
} from "./cv-content.types";

export type {
  // Agent types
  AgentMetadata,
  GroupedAgents,
} from "./agent.types";

// ==================== PROFILE SCHEMA TYPES ====================
export type {
  // Field types
  FieldType,
  ValidationRuleType,
  ValidationRule,
  ValidationError,
  FieldOption,
  FieldDefinition,
  
  // Section schema
  SectionType,
  SectionSchema,
  
  // Item state
  ItemState,
  CreatorType,
  
  // Version types
  ItemVersion,
  ProfileItem,
  ConflictGroup,
  VersionHistory,
  
  // API types
  CreateDraftRequest,
  UpdateDraftRequest,
  PromoteDraftRequest,
  RevertToVersionRequest,
  ResolveConflictRequest,
  ProfileDataResponse,
  
  // UI state types
  ItemDisplayMode,
  SectionFilter,
  SectionViewMode,
  ItemCardState,
  SectionState,
  
  // Utility types
  SchemaDataType,
  PartialSchemaData,
  SchemaFieldKeys,
  FieldValueType,
} from "./profile-schema.types";

// Export type guards
export {
  isSingleItemSection,
  isListItemSection,
  isDraftItem,
  isActiveItem,
  isAgentCreated,
  isUserCreated,
} from "./profile-schema.types";

// Export constants
export {
  DEFAULT_GRID_WIDTH,
  MAX_VISIBLE_VERSIONS,
  VERSION_LIMIT,
  AUTO_SAVE_DEBOUNCE,
} from "./profile-schema.types";

// ==================== JOBS FOR YOU TYPES ====================
export type {
  MatchTier,
  JobListing,
  EmploymentType,
  Seniority,
  DatePosted,
  MatchTierFilter,
  JobSearchFilters,
  ProviderFailure,
  ProviderFailureReason,
  MatchPartKey,
  MatchOptionalPartKey,
  MatchPart,
  MatchRequirementKind,
  MatchRequirement,
  MatchExperience,
  MatchRole,
  ScoreOutdatedReason,
  RefreshableOutdatedReason,
  JobMatchScore,
  ChargeSummary,
  MatchCharge,
  BuiltQueries,
  MatchEstimate,
  PublicJobSearchResponse,
  JobDetailResponse,
  FeedSort,
  FeedView,
  JobState,
  FeedItem,
  FeedCounts,
  FeedResponse,
  PostingDetailResponse,
  FeedFacetValue,
  FeedFacets,
  JobStateResponse,
  SearchDraft,
  BuildQueriesResponse,
  SuggestQueriesResponse,
  SearchRunStatus,
  MatchRunStatus,
  RunErrorCode,
  FreeMatchOutcome,
  SearchRun,
  SearchRunSummary,
  SkippedPosting,
  MatchRun,
  LatestSearchRunResponse,
  ActiveMatchRunResponse,
  SearchStatus,
  SavedJobSearch,
  TailorCvResponse,
  JobsErrorCode,
  JobsApiErrorBody,
  PublicJobSearchParams,
  FeedQuery,
  PutSearchDraftRequest,
  BuildQueriesRequest,
  StartSearchRunRequest,
  MatchEstimateRequest,
  StartMatchRunRequest,
  TailorCvRequest,
  CreateSavedSearchRequest,
} from "./jobs.types";

// ==================== TYPE GUARDS ====================

/**
 * Type guard to check if a value is a valid StyleVariables object
 */
export function isStyleVariables(value: unknown): value is StyleVariables {
  if (!value || typeof value !== "object") return false;

  const obj = value as Record<string, unknown>;
  return (
    typeof obj.typography === "object" &&
    typeof obj.colors === "object" &&
    typeof obj.layout === "object"
    // Note: breakpoints are no longer part of StyleVariables in the new structure
  );
}

/**
 * Type guard to check if a value is a valid Template object
 */
export function isTemplate(value: unknown): value is Template {
  if (!value || typeof value !== "object") return false;

  const obj = value as Record<string, unknown>;
  
  const hasBasicFields = 
    typeof obj.id === "string" &&
    typeof obj.name === "string" &&
    isStyleVariables(obj.style_variables);
  
  const hasNewFields = 
    typeof obj.layout_html === "string" &&
    typeof obj.sections === "object" &&
    typeof obj.global_css === "string" &&
    typeof obj.section_css === "object";
  
  return hasBasicFields && hasNewFields;
}

/**
 * Type guard to check if a value is a valid CVMetadata object
 */
export function isCVMetadata(value: unknown): value is CVMetadata {
  if (!value || typeof value !== "object") return false;

  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    typeof obj.auth0_user_id === "string" &&
    typeof obj.template_id === "string" &&
    typeof obj.status === "string"
  );
}

// ==================== UTILITY TYPES ====================

/**
 * Deep partial type for nested objects
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/**
 * Make specific keys required in a type
 */
export type RequireKeys<T, K extends keyof T> = T & Required<Pick<T, K>>;

/**
 * Make specific keys optional in a type
 */
export type OptionalKeys<T, K extends keyof T> = Omit<T, K> &
  Partial<Pick<T, K>>;

/**
 * Extract the value type from a style variables path
 * Limited to 2 levels deep to prevent infinite recursion
 */
export type StyleVariablePath =
  | keyof StyleVariables
  | "typography.fontFamily"
  | "typography.fontSize.base"
  | "typography.fontSize.heading1"
  | "typography.fontSize.heading2"
  | "typography.fontSize.heading3"
  | "typography.fontSize.small"
  | "typography.fontWeight.normal"
  | "typography.fontWeight.bold"
  | "typography.fontWeight.light"
  | "typography.lineHeight"
  | "typography.letterSpacing"
  | "colors.theme.primary"
  | "colors.theme.secondary"
  | "colors.theme.accent"
  | "colors.text.primary"
  | "colors.text.secondary"
  | "colors.text.disabled"
  | "colors.backgrounds.primary"
  | "colors.backgrounds.secondary"
  | "colors.backgrounds.paper"
  | "colors.border"
  | "layout.margins.page"
  | "layout.margins.section"
  | "layout.margins.element"
  | "layout.paddings.page"
  | "layout.paddings.section"
  | "layout.paddings.element"
  | "layout.spacing.xs"
  | "layout.spacing.sm"
  | "layout.spacing.md"
  | "layout.spacing.lg"
  | "layout.spacing.xl"
  | "layout.borders.radius"
  | "layout.borders.width"
  | "breakpoints.tablet"
  | "breakpoints.desktop";

/**
 * Create a union type of all possible error contexts
 */
export type ErrorContext =
  | "template-load"
  | "template-save"
  | "template-delete"
  | "cv-load"
  | "cv-save"
  | "style-validation"
  | "preview-render"
  | "api-request"
  | "authentication";

/**
 * Common API error structure
 */
export interface APIError {
  context: ErrorContext;
  message: string;
  code?: string;
  details?: Record<string, unknown>;
  timestamp: Date;
}

// ==================== CONSTANTS ====================

/**
 * Editor-related constants
 */
export const EDITOR_CONSTANTS = {
  /** Maximum zoom level for preview */
  MAX_ZOOM: 200,
  /** Minimum zoom level for preview */
  MIN_ZOOM: 25,
  /** Default zoom level */
  DEFAULT_ZOOM: 100,
  /** Maximum undo history size */
  MAX_HISTORY_SIZE: 50,
  /** Debounce delay for style changes */
  STYLE_CHANGE_DEBOUNCE: 300,
} as const;

/**
 * Validation constants
 */
export const VALIDATION_CONSTANTS = {
  /** Template name constraints */
  TEMPLATE_NAME: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 100,
  },
  /** Template description constraints */
  TEMPLATE_DESCRIPTION: {
    MAX_LENGTH: 500,
  },
  /** CSS value validation patterns */
  CSS_PATTERNS: {
    COLOR: /^#[0-9A-Fa-f]{6}$/,
    SIZE: /^\d+(\.\d+)?(px|pt|em|rem|cm|mm|in|%)?$/,
    FONT_WEIGHT:
      /^(100|200|300|400|500|600|700|800|900|normal|bold|lighter|bolder)$/,
  },
} as const;
