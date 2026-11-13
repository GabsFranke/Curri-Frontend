/**
 * Main export file for CV Template Editor types
 * This file consolidates all type definitions for easy importing throughout the application
 */

import { StyleVariables, Template } from "./style.types";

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
  MatchRequirementKind,
  MatchRequirement,
  ExperienceVerdict,
  MatchExperience,
  RoleVerdict,
  MatchRole,
  ScoreOutdatedReason,
  OutdatedSelectionReason,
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

// ==================== UTILITY TYPES ====================

/**
 * Deep partial type for nested objects
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};
