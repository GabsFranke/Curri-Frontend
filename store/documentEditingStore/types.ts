/**
 * Type definitions for the Document Editing Store.
 * This store manages the state for both CVs and Templates in a generic way.
 */

import type {
  CVMetadata,
  StyleVariables,
  CVSectionVisibility,
  Template,
} from "@/types/style.types";
import type { SectionMetadataRecord } from "@/components/dashboard/cv-view/types/cv.types";

/**
 * What the store reads from a save response: only its `data` (for the new `updated_at`).
 * Any axios response fits, whatever its request config generics.
 */
type ApiResponse = { data?: unknown };

// ==================== GENERIC DOCUMENT TYPES ====================

export type DocumentId = string;
export type DocumentType = "cv" | "template";

/**
 * A generic container for document data.
 * It uses a flexible structure to accommodate differences between CVs and Templates.
 */
export type DocumentData<T = CVMetadata | Template> = Partial<T> & {
  id: string;
  auth0_user_id: string;
  created_at: Date;
  updated_at: Date;
};

// ==================== HISTORY TYPES ====================

/**
 * Represents a snapshot of a document's state for undo/redo.
 */
export interface HistoryEntry<T = CVMetadata | Template> {
  data: DocumentData<T>;
  timestamp: Date;
}

export interface DocumentHistory<T = CVMetadata | Template> {
  past: HistoryEntry<T>[];
  present: HistoryEntry<T>;
  future: HistoryEntry<T>[];
  maxSize: number;
}

// ==================== INLINE EDIT STATE ====================

/**
 * State for inline editing functionality per document.
 */
export interface InlineEditDocumentState {
  toolbarVisible: boolean;
  toolbarPosition: { x: number; y: number } | null;
  targetElementId: string | null;
  isEditingMode: boolean;
  currentEditElement: string | null;
  originalContent: string | null;
  isDeletable?: boolean;
  deletableElementId?: string | null;
}

// ==================== PER-DOCUMENT STATE ====================

/**
 * State for a single document being edited.
 */
export interface DocumentState<T = CVMetadata | Template> {
  // Core document data
  id: DocumentId;
  type: DocumentType;
  current: DocumentData<T>;
  original: DocumentData<T>; // For dirty checking and reset functionality

  // Editor status
  isDirty: boolean;
  isSaving: boolean;
  lastSaved: Date | null;
  error: string | null;
  /** The last save was refused because the document changed elsewhere (another tab): nothing saves until it is reloaded. */
  conflict: boolean;
  /**
   * The server's `updated_at` for the document as this client last knew it (load,
   * its own saves, Curri's writes). A CV save sends it, and the server refuses
   * the save when the document changed since.
   */
  serverUpdatedAt: string | null;

  /** Counts the times the document was replaced from the server (`refreshDocument`); no edit, save or undo moves it. */
  refreshRevision: number;

  /**
   * Counts the times a template was replaced from the server as the new baseline (`refreshDocument` with
   * `rebase`: Curri changed it). Template editors measure "the template's own values" from it.
   */
  baselineRevision: number;

  // Style change tracking for reactivity in previews
  styleRevision: number;

  // Content revision for reactivity in previews
  contentRevision: number;

  // History for undo/redo
  history: DocumentHistory<T>;

  // Inline edit state
  inlineEdit: InlineEditDocumentState;
}

// ==================== ROOT STORE STATE ====================

/**
 * The root state of the document editing store.
 */
export interface DocumentEditingState {
  documents: Map<DocumentId, DocumentState>;
}

// ==================== SLICE INTERFACES ====================

export interface ManagementSlice {
  initializeDocument: (
    docId: DocumentId,
    docData: DocumentData,
    docType: DocumentType
  ) => void;
  /**
   * Replaces the document with the server's version. `rebase` also makes it the new baseline of the
   * template's own values (Curri replaced the template); without it (the editor catching up) the baseline stays.
   */
  refreshDocument: (docId: DocumentId, freshData: DocumentData, options?: { rebase?: boolean }) => void;
  /**
   * A CV changed on the server without this editor (Favorite, Finalize): takes its new version,
   * favorite flag and status, as saved, without marking the document dirty or touching other edits.
   */
  syncServerFields: (docId: DocumentId, fresh: DocumentData) => void;
  cleanupDocument: (docId: DocumentId) => void;
}

export interface UpdateDocumentOptions {
  /**
   * False when the change continues one an earlier call already put in the
   * history (a slider drag, after its first step): the document updates, and
   * undo still goes back to before the gesture in one step. Defaults to true.
   */
  history?: boolean;
}

export interface DocumentStateSlice {
  updateDocument: <T>(
    docId: DocumentId,
    updates: Partial<DocumentData<T>>,
    options?: UpdateDocumentOptions
  ) => void;
  bumpStyleRevision: (docId: DocumentId) => void;
}

export interface HistorySlice {
  undo: (docId: DocumentId) => void;
  redo: (docId: DocumentId) => void;
  reset: (docId: DocumentId) => void;
  clearHistory: (docId: DocumentId) => void;
}

export interface SaveDocumentOptions {
  /**
   * The page is being hidden or unloaded: the requests go as keepalive requests
   * (when their bodies fit), and when a save is already on its way the latest
   * content goes at once instead of waiting behind it.
   */
  keepalive?: boolean;
}

/** What a save request may be sent with. */
type SaveRequestOptions = { keepalive?: boolean };

export interface PersistenceSlice {
  saveDocument: (
    docId: DocumentId,
    docType: DocumentType,
    apiClient: {
      updateCvCustomization: (
        cvId: string,
        customization: UpdateCvCustomizationPayload,
        options?: SaveRequestOptions
      ) => Promise<ApiResponse>;
      updateCvContent: (
        cvId: string,
        content: UpdateCvContentPayload,
        options?: SaveRequestOptions
      ) => Promise<ApiResponse>;
      updateCvMetadata: (
        cvId: string,
        data: UpdateCvMetadataPayload,
        options?: SaveRequestOptions
      ) => Promise<ApiResponse>;
      updateTemplate: (
        templateId: string,
        data: UpdateTemplatePayload
      ) => Promise<ApiResponse>;
    },
    revalidate?: boolean,
    options?: SaveDocumentOptions
  ) => Promise<void>;
  setError: (docId: DocumentId, error: string | null) => void;
}

export interface SelectorSlice {
  getDocumentState: (docId: DocumentId) => DocumentState | undefined;
  canUndo: (docId: DocumentId) => boolean;
  canRedo: (docId: DocumentId) => boolean;
  getContentRevision: (docId: DocumentId) => number | undefined;
  // Add more selectors as needed
}

export interface InlineEditSlice {
  // Toolbar management
  showToolbar: (
    docId: DocumentId,
    elementId: string,
    position: { x: number; y: number },
    isDeletable?: boolean,
    deletableElementId?: string
  ) => void;
  hideToolbar: (docId: DocumentId) => void;

  // Edit operations
  startEdit: (
    docId: DocumentId,
    elementId: string,
    originalContent?: string
  ) => void;
  cancelEdit: (docId: DocumentId) => void;
  saveEdit: (docId: DocumentId, elementId: string, newContent: unknown) => void;
  deleteElement: (docId: DocumentId, elementId: string) => void;

  // State selectors
  getInlineEditState: (docId: DocumentId) => InlineEditDocumentState | null;
}

// ==================== PAYLOAD TYPES ====================

/**
 * Payload for updating CV customization, matching the backend DTO.
 */
export type UpdateCvCustomizationPayload = {
  template_id?: string;
  style_overrides?: Partial<StyleVariables>;
  section_visibility?: CVSectionVisibility;
  section_order?: string[];
  /** The `updated_at` the client last saw; the server refuses the save (409) when the CV changed since. */
  expected_updated_at?: string;
};

/**
 * Payload for updating CV metadata, matching the backend DTO.
 */
export type UpdateCvMetadataPayload = {
  cv_name?: string;
  is_favorite?: boolean;
  expected_updated_at?: string;
};

/**
 * Payload for updating CV content, matching the backend DTO.
 */
export type UpdateCvContentPayload = {
  preview_content?: Record<string, unknown>;
  section_metadata?: SectionMetadataRecord;
  expected_updated_at?: string;
};

/**
 * Container for all possible CV save payloads.
 */
export type CvSavePayloads = {
  metadata: UpdateCvMetadataPayload;
  customization: UpdateCvCustomizationPayload;
  content: UpdateCvContentPayload;
};

/**
 * Payload for updating a Template, matching the backend DTO. Without the
 * preview image, which only the server writes, and without is_public, which
 * only seeds set.
 */
export type UpdateTemplatePayload = Partial<
  Omit<Template, "id" | "auth0_user_id" | "created_at" | "updated_at" | "preview_image_url" | "is_public">
>;

// ==================== COMPLETE STORE TYPE ====================

export interface DocumentEditingStore
  extends DocumentEditingState,
    ManagementSlice,
    DocumentStateSlice,
    HistorySlice,
    PersistenceSlice,
    SelectorSlice,
    InlineEditSlice {}

import { WritableDraft } from "immer";

/**
 * Helper type for Zustand slice creators compatible with the immer middleware.
 */
export type SliceCreator<TSlice> = (
  set: (fn: (draft: WritableDraft<DocumentEditingStore>) => void) => void,
  get: () => DocumentEditingStore
) => TSlice;
