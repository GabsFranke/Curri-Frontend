import { DocumentEditingStore, DocumentId } from "./types";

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
