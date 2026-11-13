import { DocumentEditingStore, DocumentId, InlineEditDocumentState } from "./types";

export const selectDocument =
  (docId: DocumentId) => (state: DocumentEditingStore) =>
    state.documents.get(docId)?.current || null;

// ==================== INLINE EDIT SELECTORS ====================

/**
 * Selects the complete inline edit state for a document.
 * Returns null if document doesn't exist or has no inline edit state.
 */
export const selectInlineEditState =
  (docId: DocumentId) => (state: DocumentEditingStore): InlineEditDocumentState | null =>
    state.getInlineEditState(docId);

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
