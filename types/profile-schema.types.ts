/**
 * Profile Schema Type Definitions
 * 
 * This file defines the type system for the schema-driven profile versioning UI.
 * It provides type-safe definitions for field types, validation, section schemas,
 * and version management.
 * 
 */

// ==================== FIELD TYPES ====================

/**
 * All supported field types in the schema system
 */
export type FieldType =
  | 'text'           // Single-line text input
  | 'textarea'       // Multi-line text input
  | 'email'          // Email input with validation
  | 'phone'          // Phone number input
  | 'url'            // URL input with validation
  | 'date'           // Single date picker
  | 'dateRange'      // Date range picker (start/end)
  | 'select'         // Single select dropdown
  | 'multiSelect'    // Multiple select dropdown
  | 'number'         // Numeric input
  | 'boolean'        // Checkbox/toggle
  | 'richText'       // Rich text editor
  | 'highlights'     // Array of bullet points
  | 'links'          // Array of key-value pairs (label/url)
  | 'metadata';      // JSON object editor

// ==================== VALIDATION ====================

/**
 * Validation rule types
 */
export type ValidationRuleType =
  | 'required'
  | 'minLength'
  | 'maxLength'
  | 'pattern'
  | 'email'
  | 'url'
  | 'phone'
  | 'date'
  | 'custom';

/**
 * Validation rule definition
 * Generic type T allows validators to work with specific types while maintaining type safety
 */
export interface ValidationRule<T = unknown> {
  type: ValidationRuleType;
  value?: string | number | RegExp;
  message: string;
  validator?: (value: T) => boolean;
}

/**
 * Validation error
 */
export interface ValidationError {
  field: string;
  message: string;
  rule: ValidationRuleType;
}

// ==================== FIELD DEFINITION ====================

/**
 * Option for select/multiSelect fields
 */
export interface FieldOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/**
 * Field definition in a schema
 * 
 * Defines how a field should be rendered, validated, and formatted.
 * Supports nested fields for complex types like dateRange.
 */
export interface FieldDefinition<T = unknown> {
  /** Unique key for the field (matches data property) */
  key: string;
  
  /** Display label */
  label: string;
  
  /** Field type determines the input component */
  type: FieldType;
  
  /** Whether the field is required */
  required?: boolean;
  
  /** Placeholder text */
  placeholder?: string;
  
  /** Helper text shown below the field */
  helperText?: string;
  
  /** Validation rules */
  validation?: ValidationRule<T>[];
  
  /** Options for select/multiSelect fields */
  options?: FieldOption[];
  
  /** Nested fields for complex types (e.g., dateRange has start_date and end_date) */
  fields?: FieldDefinition[];
  
  /** Grid width (1-12) for responsive layout */
  gridWidth?: number;
  
  /** Whether to show this field in card view mode */
  showInCard?: boolean;
  
  /** Whether to show this field in comparison view */
  showInComparison?: boolean;
  
  /** Format function for display (view mode) */
  format?: (value: T) => string;
  
  /** Parse function for editing (edit mode) */
  parse?: (value: string) => T;
  
  /** Default value for new items */
  defaultValue?: T;
  
  /** Whether the field is disabled */
  disabled?: boolean;
  
  /** Minimum value (for number/date fields) */
  min?: number | string;
  
  /** Maximum value (for number/date fields) */
  max?: number | string;
  
  /** Step value (for number fields) */
  step?: number;
  
  /** Maximum rows (for textarea fields) */
  rows?: number;
  
  /** Minimum rows (for textarea fields) */
  minRows?: number;
  
  /** Maximum rows (for textarea fields) */
  maxRows?: number;
}

// ==================== SECTION SCHEMA ====================

/**
 * Section type determines UI behavior
 * 
 * - 'single': One item per user (AboutMe, SkillsSummary)
 *   - No "Add New" button
 *   - Edit in place
 *   - canonical_id is constant (e.g., "aboutMe-{userId}")
 * 
 * - 'list': Multiple items per user (Experience, Education, etc.)
 *   - "Add New" button available
 *   - Each item is a card
 *   - canonical_id unique per item (e.g., "experience-{uuid}")
 */
export type SectionType = 'single' | 'list';

/**
 * Section schema definition
 * 
 * Defines the complete structure and behavior of a profile section.
 * Used to dynamically render forms, cards, and validation.
 */
export interface SectionSchema<T = unknown> {
  /** Unique section identifier (matches backend SectionType enum) */
  id: string;
  
  /** Display title */
  title: string;
  
  /** Icon component (MUI SvgIcon or compatible) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: React.ComponentType<any>;
  
  /** Section type determines UI behavior */
  type: SectionType;
  
  /** Field definitions */
  fields: FieldDefinition[];
  
  // ===== List Type Properties =====
  
  /** Card title function (for 'list' type) */
  cardTitle?: (item: T) => string;
  
  /** Card subtitle function (for 'list' type) */
  cardSubtitle?: (item: T) => string;
  
  /** Card summary function (for 'list' type) */
  cardSummary?: (item: T) => string;
  
  // ===== Single Type Properties =====
  
  /** Title for single item (for 'single' type) */
  singleItemTitle?: string;
  
  // ===== Validation =====
  
  /** Custom validation function for the entire item */
  validate?: (item: T) => ValidationError[];
  
  // ===== Display Options =====
  
  /** Description text shown at the top of the section */
  description?: string;
  
  /** Whether this section is enabled */
  enabled?: boolean;
  
  /** Sort order for section display */
  order?: number;
  
  /** Use custom component instead of default DynamicSection rendering */
  useCustomComponent?: boolean;
}

// ==================== ITEM STATE ====================

/**
 * Item state in the version system
 * 
 * Matches backend ProfileItemStatus enum
 */
export type ItemState = 
  | 'ACTIVE'      // Current user-approved version
  | 'DRAFT'       // Pending approval (agent or user)
  | 'SUPERSEDED'  // Replaced by newer version
  | 'ARCHIVED';   // Old version, moved to archive

/**
 * Creator type
 * 
 * Matches backend CreatorType enum
 */
export type CreatorType = 
  | 'USER'   // Created/edited by user
  | 'AGENT'  // Created by AI agent
  | 'IMPORT'; // Imported from external source

// ==================== VERSION TYPES ====================

/**
 * Item version metadata
 * 
 * Represents a single version of a profile item.
 * Matches backend ProfileItemVersion model.
 */
export interface ItemVersion<T = unknown> {
  /** Unique version identifier */
  id: string;
  
  /** User ID (Auth0) */
  auth0_user_id: string;
  
  /** Logical item ID (same across versions) */
  canonical_id: string;
  
  /** Section type */
  section_type: string;
  
  /** Version number (1, 2, 3...) */
  version: number;
  
  /** Previous version ID */
  parent_id: string | null;
  
  /** Current status */
  status: ItemState;
  
  /** Who created this version */
  created_by: CreatorType;
  
  /** When this version was created */
  created_at: string;
  
  /** Whether user explicitly approved this version */
  user_approved: boolean;
  
  /** Whether user manually edited after agent suggestion */
  user_edited: boolean;
  
  /** Full item data snapshot */
  data: T;
}

/**
 * Profile item with version metadata
 * 
 * Combines the item data with its version information.
 */
export interface ProfileItem<T = unknown> {
  /** Version metadata */
  version: ItemVersion<T>;
  
  /** Item data */
  data: T;
  
  /** Whether this item has drafts */
  hasDrafts?: boolean;
  
  /** Whether this item has conflicts */
  hasConflicts?: boolean;
  
  /** Number of versions */
  versionCount?: number;
}

/**
 * Conflict group
 * 
 * Represents multiple draft versions for the same canonical item.
 */
export interface ConflictGroup<T = unknown> {
  /** Canonical item ID */
  canonical_id: string;
  
  /** Section type */
  section_type: string;
  
  /** Active version (if any) */
  active: ItemVersion<T> | null;
  
  /** Conflicting draft versions */
  drafts: ItemVersion<T>[];
}

/**
 * Version history response
 */
export interface VersionHistory<T = unknown> {
  /** Canonical item ID */
  canonical_id: string;
  
  /** All versions (ordered by version DESC) */
  versions: ItemVersion<T>[];
  
  /** Current active version */
  current: ItemVersion<T> | null;
}

// ==================== API TYPES ====================

/**
 * Request to create a draft version
 */
export interface CreateDraftRequest<T = unknown> {
  section_type: string;
  data: T;
  created_by?: CreatorType;
}

/**
 * Request to update a draft version
 */
export interface UpdateDraftRequest<T = unknown> {
  data: T;
}

/**
 * Request to promote a draft to active
 */
export interface PromoteDraftRequest {
  version_id: string;
}

/**
 * Request to revert to a version
 */
export interface RevertToVersionRequest {
  canonical_id: string;
  version_id: string;
}

/**
 * Request to resolve a conflict
 */
export interface ResolveConflictRequest {
  canonical_id: string;
  chosen_version_id: string;
}

/**
 * Response from profile data endpoints
 */
export interface ProfileDataResponse<T = unknown> {
  /** Active items */
  active: ProfileItem<T>[];
  
  /** Draft items (if includeDrafts=true) */
  drafts?: ProfileItem<T>[];
  
  /** Conflicts (if any) */
  conflicts?: ConflictGroup<T>[];
}

// ==================== UI STATE TYPES ====================

/**
 * Item display mode
 */
export type ItemDisplayMode = 'view' | 'edit' | 'compare';

/**
 * Section filter
 */
export type SectionFilter = 'all' | 'active' | 'drafts' | 'conflicts';

/**
 * Section view mode
 */
export type SectionViewMode = 'list' | 'timeline';

/**
 * Item card state
 */
export interface ItemCardState {
  /** Current display mode */
  mode: ItemDisplayMode;
  
  /** Whether version timeline is expanded */
  timelineExpanded: boolean;
  
  /** Selected versions for comparison */
  compareVersions?: {
    old: string;
    new: string;
  };
  
  /** Whether the item is being saved */
  saving: boolean;
  
  /** Error message (if any) */
  error?: string;
}

/**
 * Section state
 */
export interface SectionState {
  /** Current filter */
  filter: SectionFilter;
  
  /** Current view mode */
  viewMode: SectionViewMode;
  
  /** Whether the section is expanded */
  expanded: boolean;
  
  /** Whether the section is loading */
  loading: boolean;
  
  /** Error message (if any) */
  error?: string;
}

// ==================== TYPE GUARDS ====================

/**
 * Type guard to check if a section is a single-item section
 */
export function isSingleItemSection(schema: SectionSchema): boolean {
  return schema.type === 'single';
}

/**
 * Type guard to check if a section is a list-item section
 */
export function isListItemSection(schema: SectionSchema): boolean {
  return schema.type === 'list';
}

/**
 * Type guard to check if an item is a draft
 */
export function isDraftItem(item: ProfileItem<unknown> | ItemVersion<unknown>): boolean {
  // If it has 'status' directly, it's an ItemVersion
  // If it has 'version' object with 'status', it's a ProfileItem
  if ('status' in item) {
    return item.status === 'DRAFT';
  }
  return item.version.status === 'DRAFT';
}

/**
 * Type guard to check if an item is active
 */
export function isActiveItem(item: ProfileItem<unknown> | ItemVersion<unknown>): boolean {
  // If it has 'status' directly, it's an ItemVersion
  // If it has 'version' object with 'status', it's a ProfileItem
  if ('status' in item) {
    return item.status === 'ACTIVE';
  }
  return item.version.status === 'ACTIVE';
}

/**
 * Type guard to check if an item was created by an agent
 */
export function isAgentCreated(item: ProfileItem<unknown> | ItemVersion<unknown>): boolean {
  // If it has 'created_by' directly, it's an ItemVersion
  // If it has 'version' object with 'created_by', it's a ProfileItem
  if ('created_by' in item) {
    return item.created_by === 'AGENT';
  }
  return item.version.created_by === 'AGENT';
}

/**
 * Type guard to check if an item was created by a user
 */
export function isUserCreated(item: ProfileItem<unknown> | ItemVersion<unknown>): boolean {
  // If it has 'created_by' directly, it's an ItemVersion
  // If it has 'version' object with 'created_by', it's a ProfileItem
  if ('created_by' in item) {
    return item.created_by === 'USER';
  }
  return item.version.created_by === 'USER';
}

// ==================== UTILITY TYPES ====================

/**
 * Extract the data type from a schema
 */
export type SchemaDataType<S extends SectionSchema> = S extends SectionSchema<infer T> ? T : never;

/**
 * Make all fields in a schema optional (for partial updates)
 */
export type PartialSchemaData<T> = {
  [K in keyof T]?: T[K];
};

/**
 * Extract field keys from a schema
 */
export type SchemaFieldKeys<S extends SectionSchema> = S['fields'][number]['key'];

/**
 * Field value type based on field type
 */
export type FieldValueType<F extends FieldType> = 
  F extends 'text' | 'textarea' | 'email' | 'phone' | 'url' ? string :
  F extends 'date' ? string :
  F extends 'dateRange' ? { start_date: string; end_date?: string } :
  F extends 'select' ? string :
  F extends 'multiSelect' ? string[] :
  F extends 'number' ? number :
  F extends 'boolean' ? boolean :
  F extends 'richText' ? string :
  F extends 'highlights' ? string[] :
  F extends 'links' ? Array<{ key: string; value: string }> :
  F extends 'metadata' ? Record<string, unknown> :
  unknown;

// ==================== CONSTANTS ====================

/**
 * Default grid width for fields
 */
export const DEFAULT_GRID_WIDTH = 12;

/**
 * Maximum version history to display
 */
export const MAX_VISIBLE_VERSIONS = 10;

/**
 * Version limit per item
 */
export const VERSION_LIMIT = 10;

/**
 * Debounce delay for auto-save (ms)
 */
export const AUTO_SAVE_DEBOUNCE = 500;
