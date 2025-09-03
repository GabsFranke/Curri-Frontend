/**
 * Type definitions for Zustand store implementations in the CV Template Editor system
 * These types define the state structure and actions for editor state management
 */

import { 
  IStyleVariables, 
  Template, 
  TemplateCategory, 
  CVMetadata, 
  EditorContext, 
  EditorMode,
  CVSectionVisibility,
  EditorActionType
} from './style.types';

// ==================== EDITOR STORE STATE ====================

/**
 * Template-related state in the editor store
 */
export interface TemplateState {
  /** Currently active/selected template */
  activeTemplate: Template | null;
  /** List of all available templates */
  templates: Template[];
  /** Template categories for organization */
  categories: TemplateCategory[];
  /** Currently editing template (can be different from active) */
  editingTemplate: Template | null;
  /** Loading state for templates */
  templatesLoading: boolean;
  /** Error state for template operations */
  templatesError: string | null;
  /** Search and filter state */
  filters: {
    categoryId?: string;
    searchQuery?: string;
    isPublic?: boolean;
    requiredTier?: string;
  };
  /** Sort configuration */
  sort: {
    field: 'name' | 'created_at' | 'updated_at';
    direction: 'asc' | 'desc';
  };
}

/**
 * CV-related state in the editor store
 */
export interface CVState {
  /** Currently active/selected CV */
  activeCv: CVMetadata | null;
  /** CV content for preview */
  cvContent: Record<string, unknown> | null;
  /** Current style overrides applied to the CV */
  styleOverrides: Partial<IStyleVariables>;
  /** Section visibility configuration */
  sectionVisibility: CVSectionVisibility;
  /** Loading state for CV operations */
  cvLoading: boolean;
  /** Error state for CV operations */
  cvError: string | null;
  /** Whether CV has been modified */
  cvDirty: boolean;
}

/**
 * General editor state and UI control
 */
export interface EditorUIState {
  /** Current editor context (template or CV editing) */
  context: EditorContext;
  /** Current editor mode */
  mode: EditorMode;
  /** Whether preview is visible */
  showPreview: boolean;
  /** Preview zoom level */
  previewZoom: number;
  /** Whether advanced controls are visible */
  showAdvancedControls: boolean;
  /** Which style sections are expanded in the editor */
  expandedSections: string[];
  /** Whether sidebar panels are collapsed */
  sidebarCollapsed: boolean;
  /** Active panel ID */
  activePanel: string | null;
  /** Global loading state */
  globalLoading: boolean;
  /** Global error state */
  globalError: string | null;
}

/**
 * Persistence and sync state
 */
export interface SyncState {
  /** When changes were last saved */
  lastSaved: Date | null;
  /** Whether there are unsaved changes */
  isDirty: boolean;
  /** Auto-save enabled status */
  autoSaveEnabled: boolean;
  /** Auto-save interval in milliseconds */
  autoSaveInterval: number;
  /** Sync status with backend */
  syncStatus: 'idle' | 'syncing' | 'error' | 'success';
  /** Last sync error if any */
  syncError: string | null;
}

/**
 * History state for undo/redo functionality
 */
export interface HistoryState {
  /** History stack for undo operations */
  undoStack: Array<{
    action: EditorActionType;
    data: Record<string, unknown>;
    timestamp: Date;
  }>;
  /** History stack for redo operations */
  redoStack: Array<{
    action: EditorActionType;
    data: Record<string, unknown>;
    timestamp: Date;
  }>;
  /** Maximum number of history items to keep */
  maxHistorySize: number;
}

/**
 * Complete editor store state
 */
export interface EditorStoreState {
  templates: TemplateState;
  cv: CVState;
  ui: EditorUIState;
  sync: SyncState;
  history: HistoryState;
}

// ==================== EDITOR STORE ACTIONS ====================

/**
 * Template-related actions
 */
export interface TemplateActions {
  /** Load templates from API */
  loadTemplates: () => Promise<void>;
  /** Load template categories */
  loadCategories: () => Promise<void>;
  /** Set active template */
  setActiveTemplate: (template: Template | null) => void;
  /** Update template properties */
  updateTemplate: (templateId: string, updates: Partial<Template>) => void;
  /** Update template style variables */
  updateTemplateStyles: (templateId: string, styles: Partial<IStyleVariables>) => void;
  /** Create new template */
  createTemplate: (template: Omit<Template, 'id' | 'created_at' | 'updated_at'>) => Promise<Template>;
  /** Duplicate existing template */
  duplicateTemplate: (templateId: string) => Promise<Template>;
  /** Delete template */
  deleteTemplate: (templateId: string) => Promise<void>;
  /** Save template changes */
  saveTemplate: (templateId: string) => Promise<void>;
  /** Set template filters */
  setTemplateFilters: (filters: Partial<TemplateState['filters']>) => void;
  /** Set template sort */
  setTemplateSort: (field: string, direction: 'asc' | 'desc') => void;
  /** Clear template errors */
  clearTemplateError: () => void;
}

/**
 * CV-related actions
 */
export interface CVActions {
  /** Load CV data */
  loadCV: (cvId: string) => Promise<void>;
  /** Set active CV */
  setActiveCV: (cv: CVMetadata | null) => void;
  /** Update CV metadata */
  updateCV: (cvId: string, updates: Partial<CVMetadata>) => void;
  /** Update style overrides */
  updateStyleOverrides: (overrides: Partial<IStyleVariables>) => void;
  /** Update section visibility */
  updateSectionVisibility: (visibility: CVSectionVisibility) => void;
  /** Toggle specific section visibility */
  toggleSectionVisibility: (sectionKey: string) => void;
  /** Switch template for CV */
  switchTemplate: (templateId: string) => Promise<void>;
  /** Reset overrides to template defaults */
  resetToDefaults: () => void;
  /** Save CV changes */
  saveCV: () => Promise<void>;
  /** Clear CV errors */
  clearCVError: () => void;
  /** Set CV dirty state */
  setCVDirty: (dirty: boolean) => void;
}

/**
 * UI control actions
 */
export interface UIActions {
  /** Set editor context */
  setContext: (context: EditorContext) => void;
  /** Set editor mode */
  setMode: (mode: EditorMode) => void;
  /** Toggle preview visibility */
  togglePreview: () => void;
  /** Set preview zoom */
  setPreviewZoom: (zoom: number) => void;
  /** Toggle advanced controls */
  toggleAdvancedControls: () => void;
  /** Toggle section expansion */
  toggleSection: (sectionId: string) => void;
  /** Toggle sidebar collapse */
  toggleSidebar: () => void;
  /** Set active panel */
  setActivePanel: (panelId: string | null) => void;
  /** Set global loading state */
  setGlobalLoading: (loading: boolean) => void;
  /** Set global error */
  setGlobalError: (error: string | null) => void;
}

/**
 * Sync and persistence actions
 */
export interface SyncActions {
  /** Manual save trigger */
  save: () => Promise<void>;
  /** Enable/disable auto-save */
  setAutoSave: (enabled: boolean) => void;
  /** Set auto-save interval */
  setAutoSaveInterval: (interval: number) => void;
  /** Force sync with backend */
  forceSync: () => Promise<void>;
  /** Clear sync errors */
  clearSyncError: () => void;
  /** Set dirty state */
  setDirty: (dirty: boolean) => void;
}

/**
 * History/undo-redo actions
 */
export interface HistoryActions {
  /** Add action to history */
  pushHistory: (action: EditorActionType, data: Record<string, unknown>) => void;
  /** Undo last action */
  undo: () => void;
  /** Redo last undone action */
  redo: () => void;
  /** Clear history */
  clearHistory: () => void;
  /** Check if undo is available */
  canUndo: () => boolean;
  /** Check if redo is available */
  canRedo: () => boolean;
}

/**
 * Complete editor store actions interface
 */
export interface EditorStoreActions {
  templates: TemplateActions;
  cvActions: CVActions;
  ui: UIActions;
  sync: SyncActions;
  history: HistoryActions;
}

/**
 * Complete editor store type combining state and actions
 */
export interface EditorStore {
  // State
  templates: TemplateState;
  cv: CVState;
  ui: EditorUIState;
  sync: SyncState;
  history: HistoryState;
  
  // Actions
  templateActions: TemplateActions;
  cvActions: CVActions;
  uiActions: UIActions;
  syncActions: SyncActions;
  historyActions: HistoryActions;
}

// ==================== SELECTOR TYPES ====================

/**
 * Common selector return types for optimized re-rendering
 */
export interface EditorSelectors {
  /** Select current template with computed properties */
  currentTemplate: () => (Template & { isDirty: boolean }) | null;
  /** Select current CV with computed properties */
  currentCV: () => (CVMetadata & { isDirty: boolean }) | null;
  /** Select effective styles (template + overrides) */
  effectiveStyles: () => IStyleVariables | null;
  /** Select filtered templates */
  filteredTemplates: () => Template[];
  /** Select available categories */
  availableCategories: () => TemplateCategory[];
  /** Select editor state summary */
  editorSummary: () => {
    context: EditorContext;
    mode: EditorMode;
    isDirty: boolean;
    isLoading: boolean;
    hasError: boolean;
  };
}

// ==================== STORE CONFIGURATION ====================

/**
 * Configuration for creating the editor store
 */
export interface EditorStoreConfig {
  /** Initial state values */
  initialState?: Partial<EditorStoreState>;
  /** Persistence configuration */
  persist?: {
    enabled: boolean;
    key: string;
    whitelist?: string[];
    blacklist?: string[];
  };
  /** Middleware configuration */
  middleware?: {
    devtools?: boolean;
    logger?: boolean;
    persist?: boolean;
  };
  /** Auto-save configuration */
  autoSave?: {
    enabled: boolean;
    interval: number;
    debounceMs: number;
  };
}

// ==================== STORE EVENT TYPES ====================

/**
 * Events that can be emitted by the store
 */
export type EditorStoreEvent = 
  | { type: 'TEMPLATE_LOADED'; payload: Template }
  | { type: 'TEMPLATE_SAVED'; payload: Template }
  | { type: 'TEMPLATE_DELETED'; payload: string }
  | { type: 'CV_LOADED'; payload: CVMetadata }
  | { type: 'CV_SAVED'; payload: CVMetadata }
  | { type: 'STYLES_CHANGED'; payload: Partial<IStyleVariables> }
  | { type: 'ERROR_OCCURRED'; payload: { context: string; error: string } }
  | { type: 'SYNC_STATUS_CHANGED'; payload: SyncState['syncStatus'] };

/**
 * Store event listener type
 */
export type EditorStoreEventListener = (event: EditorStoreEvent) => void;

// ==================== HOOKS TYPES ====================

/**
 * Return type for editor hooks
 */
export interface UseEditorReturn {
  /** Complete editor store */
  store: EditorStore;
  /** Computed selectors */
  selectors: EditorSelectors;
}

/**
 * Hook configuration options
 */
export interface UseEditorOptions {
  /** Auto-load data on mount */
  autoLoad?: boolean;
  /** Context to initialize with */
  initialContext?: EditorContext;
  /** Mode to initialize with */
  initialMode?: EditorMode;
  /** Subscribe to specific state slices only */
  subscribe?: (keyof EditorStoreState)[];
}

// ==================== STORE UTILITIES ====================

/**
 * Store reset options
 */
export interface StoreResetOptions {
  /** Whether to keep templates */
  keepTemplates?: boolean;
  /** Whether to keep CV data */
  keepCV?: boolean;
  /** Whether to keep UI state */
  keepUI?: boolean;
  /** Whether to confirm reset */
  confirm?: boolean;
}

/**
 * Store export/import types for backup and restore
 */
export interface StoreExport {
  version: string;
  timestamp: Date;
  state: Partial<EditorStoreState>;
}

export interface StoreImportOptions {
  /** Whether to merge with existing state */
  merge?: boolean;
  /** Version compatibility check */
  checkVersion?: boolean;
  /** Fields to exclude from import */
  exclude?: string[];
}
