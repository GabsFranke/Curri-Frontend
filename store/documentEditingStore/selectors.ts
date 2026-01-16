import { DocumentEditingStore, DocumentId, InlineEditDocumentState } from "./types";

export const selectDocument =
  (docId: DocumentId) => (state: DocumentEditingStore) =>
    state.documents.get(docId)?.current || null;

export const selectContentRevision =
  (docId: DocumentId) => (state: DocumentEditingStore) =>
    state.getContentRevision(docId) ?? 0;

export const selectInitializeDocument = (state: DocumentEditingStore) =>
  state.initializeDocument;

export const selectCleanupDocument = (state: DocumentEditingStore) =>
  state.cleanupDocument;

export const selectGetDocumentState = (state: DocumentEditingStore) =>
  state.getDocumentState;

// ==================== INLINE EDIT SELECTORS ====================

/**
 * Selects the complete inline edit state for a document.
 * Returns null if document doesn't exist or has no inline edit state.
 */
export const selectInlineEditState =
  (docId: DocumentId) => (state: DocumentEditingStore): InlineEditDocumentState | null =>
    state.getInlineEditState(docId);

/**
 * Selects whether the toolbar is visible for a document.
 * Returns false if document doesn't exist.
 */
export const selectToolbarVisible =
  (docId: DocumentId) => (state: DocumentEditingStore): boolean => {
    const inlineEditState = state.getInlineEditState(docId);
    return inlineEditState?.toolbarVisible ?? false;
  };

/**
 * Selects the toolbar position for a document.
 * Returns null if document doesn't exist or toolbar is not positioned.
 */
export const selectToolbarPosition =
  (docId: DocumentId) => (state: DocumentEditingStore): { x: number; y: number } | null => {
    const inlineEditState = state.getInlineEditState(docId);
    return inlineEditState?.toolbarPosition ?? null;
  };

/**
 * Selects whether the document is in editing mode.
 * Returns false if document doesn't exist.
 */
export const selectIsEditingMode =
  (docId: DocumentId) => (state: DocumentEditingStore): boolean => {
    const inlineEditState = state.getInlineEditState(docId);
    return inlineEditState?.isEditingMode ?? false;
  };

/**
 * Selects the currently editing element ID.
 * Returns null if no element is being edited.
 */
export const selectCurrentEditElement =
  (docId: DocumentId) => (state: DocumentEditingStore): string | null => {
    const inlineEditState = state.getInlineEditState(docId);
    return inlineEditState?.currentEditElement ?? null;
  };

/**
 * Selects the target element ID for the toolbar.
 * Returns null if no element is targeted.
 */
export const selectTargetElementId =
  (docId: DocumentId) => (state: DocumentEditingStore): string | null => {
    const inlineEditState = state.getInlineEditState(docId);
    return inlineEditState?.targetElementId ?? null;
  };

// ==================== HISTORY SELECTORS ====================

/**
 * Selects whether undo is available for a document.
 * Returns false if document doesn't exist.
 */
export const selectCanUndo =
  (docId: DocumentId) => (state: DocumentEditingStore): boolean =>
    state.canUndo(docId);

/**
 * Selects whether redo is available for a document.
 * Returns false if document doesn't exist.
 */
export const selectCanRedo =
  (docId: DocumentId) => (state: DocumentEditingStore): boolean =>
    state.canRedo(docId);

/**
 * Selects whether reset is available for a document (i.e., document is dirty).
 * Returns false if document doesn't exist or is not dirty.
 */
export const selectCanReset =
  (docId: DocumentId) => (state: DocumentEditingStore): boolean => {
    const docState = state.getDocumentState(docId);
    return docState ? docState.isDirty : false;
  };

// ==================== MEMOIZED COMBINED SELECTORS ====================

/**
 * Memoized selector for toolbar state (visibility and position).
 * Returns a stable object reference when values haven't changed.
 */
export const selectToolbarState =
  (docId: DocumentId) => (state: DocumentEditingStore) => {
    const inlineEditState = state.getInlineEditState(docId);
    if (!inlineEditState) {
      return { visible: false, position: null };
    }
    
    return {
      visible: inlineEditState.toolbarVisible,
      position: inlineEditState.toolbarPosition,
    };
  };

/**
 * Memoized selector for edit mode state.
 * Returns a stable object reference when values haven't changed.
 */
export const selectEditModeState =
  (docId: DocumentId) => (state: DocumentEditingStore) => {
    const inlineEditState = state.getInlineEditState(docId);
    if (!inlineEditState) {
      return {
        isEditingMode: false,
        currentEditElement: null,
        targetElementId: null,
      };
    }
    
    return {
      isEditingMode: inlineEditState.isEditingMode,
      currentEditElement: inlineEditState.currentEditElement,
      targetElementId: inlineEditState.targetElementId,
    };
  };

/**
 * Memoized selector for history actions state.
 * Returns a stable object reference when values haven't changed.
 */
export const selectHistoryState =
  (docId: DocumentId) => (state: DocumentEditingStore) => {
    return {
      canUndo: state.canUndo(docId),
      canRedo: state.canRedo(docId),
      canReset: (() => {
        const docState = state.getDocumentState(docId);
        return docState ? docState.isDirty : false;
      })(),
    };
  };
