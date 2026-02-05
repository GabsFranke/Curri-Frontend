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
import type { AxiosResponse } from "axios";
import type { SectionMetadataRecord } from "@/components/dashboard/cv-view/types/cv.types";

/**
 * Type for API responses from our client methods
 */
type ApiResponse = AxiosResponse<unknown, unknown>;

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
  refreshDocument: (docId: DocumentId, freshData: DocumentData) => void;
  cleanupDocument: (docId: DocumentId) => void;
}

export interface DocumentStateSlice {
  updateDocument: <T>(
    docId: DocumentId,
    updates: Partial<DocumentData<T>>
  ) => void;
  bumpStyleRevision: (docId: DocumentId) => void;
}

export interface HistorySlice {
  undo: (docId: DocumentId) => void;
  redo: (docId: DocumentId) => void;
  reset: (docId: DocumentId) => void;
  clearHistory: (docId: DocumentId) => void;
}

export interface PersistenceSlice {
  saveDocument: (
    docId: DocumentId,
    docType: DocumentType,
    apiClient: {
      updateCvCustomization: (
        cvId: string,
        customization: UpdateCvCustomizationPayload
      ) => Promise<ApiResponse>;
      updateCvContent: (
        cvId: string,
        content: UpdateCvContentPayload
      ) => Promise<ApiResponse>;
      updateCvOverrides: (
        cvId: string,
        data: {
          canonical_id: string;
          section_type: string;
          override_data: Record<string, unknown>;
          created_by: 'agent' | 'user';
        }
      ) => Promise<ApiResponse>;
      updateCvMetadata: (
        cvId: string,
        data: UpdateCvMetadataPayload
      ) => Promise<ApiResponse>;
      updateTemplate: (
        templateId: string,
        data: UpdateTemplatePayload
      ) => Promise<ApiResponse>;
    },
    revalidate?: boolean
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
};

/**
 * Payload for updating CV metadata, matching the backend DTO.
 */
export type UpdateCvMetadataPayload = {
  cv_name?: string;
  is_favorite?: boolean;
};

/**
 * Payload for updating CV content, matching the backend DTO.
 */
export type UpdateCvContentPayload = {
  preview_content?: Record<string, unknown>;
  section_metadata?: SectionMetadataRecord;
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
 * Payload for updating a Template, matching the backend DTO.
 */
export type UpdateTemplatePayload = Partial<
  Omit<Template, "id" | "auth0_user_id" | "created_at" | "updated_at">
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
