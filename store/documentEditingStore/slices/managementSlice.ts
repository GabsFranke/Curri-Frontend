import {
  type ManagementSlice,
  type SliceCreator,
  type DocumentState,
  type DocumentHistory,
  type DocumentData,
} from "../types";
import cloneDeep from "lodash/cloneDeep";
import isEqual from "lodash/isEqual";

/** A document's `updated_at` as the server sends it (an ISO string), or null when it has none. */
export const toServerUpdatedAt = (value: unknown): string | null => {
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value.toISOString();
  return typeof value === "string" && value ? value : null;
};

const INITIAL_HISTORY: DocumentHistory = {
  past: [],
  present: { data: {} as DocumentData, timestamp: new Date() }, // 'data' will be filled on initialization
  future: [],
  maxSize: 50,
};

export const createManagementSlice: SliceCreator<ManagementSlice> = (
  set,
  get
) => ({
  initializeDocument: (docId, docData, docType) => {
    const { documents } = get();
    if (documents.has(docId)) {
      // If document exists, maybe update it or log a warning
      console.warn(`Document with id ${docId} is already initialized.`);
      return;
    }

    const newDocumentState: DocumentState = {
      id: docId,
      type: docType,
      current: docData,
      original: cloneDeep(docData),
      isDirty: false,
      isSaving: false,
      lastSaved: null,
      error: null,
      conflict: false,
      serverUpdatedAt: toServerUpdatedAt(docData.updated_at),
      refreshRevision: 0,
      baselineRevision: 0,
      styleRevision: 0,
      contentRevision: 0,
      history: {
        ...INITIAL_HISTORY,
        present: { data: cloneDeep(docData), timestamp: new Date() },
      },
      inlineEdit: {
        isEditingMode: false,
        currentEditElement: null,
        originalContent: null,
      },
    };

    set((state) => {
      state.documents.set(docId, newDocumentState);
    });
  },

  refreshDocument: (docId, freshData, options) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState) {
        // Update current and original to match server state
        docState.current = freshData;
        docState.original = cloneDeep(freshData);
        docState.isDirty = false;
        docState.error = null;
        docState.conflict = false;
        docState.serverUpdatedAt = toServerUpdatedAt(freshData.updated_at);
        docState.refreshRevision += 1;
        if (options?.rebase) docState.baselineRevision += 1;
        // Bump revisions to force re-render
        docState.styleRevision += 1;
        docState.contentRevision += 1;
        // Update history
        docState.history.present = {
          data: cloneDeep(freshData),
          timestamp: new Date(),
        };
      }
    });
  },

  syncServerFields: (docId, fresh) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (!docState) return;
      // An older copy is the cached one (the refetch failed): it must not move the version back. An equal one still carries a status change, since photo writes keep updated_at.
      const at = toServerUpdatedAt(fresh.updated_at);
      if (!at || (docState.serverUpdatedAt && Date.parse(at) < Date.parse(docState.serverUpdatedAt))) return;
      docState.serverUpdatedAt = at;
      const server = fresh as Record<string, unknown>;
      const { past, present, future } = docState.history;
      // Undo and redo go through the same fields: they must not bring the old values back.
      const copies = [docState.current, docState.original, ...[...past, present, ...future].map((entry) => entry.data)];
      // The language (Curri can change it) goes with the status. The section titles go with it only while the user has not edited them: a title being typed stays.
      const fields = ["is_favorite", "status", "language"];
      const current = docState.current as Record<string, unknown>;
      const original = docState.original as Record<string, unknown>;
      if (isEqual(current.section_metadata, original.section_metadata)) fields.push("section_metadata");
      for (const field of fields) {
        if (server[field] === undefined) continue;
        for (const copy of copies) (copy as Record<string, unknown>)[field] = cloneDeep(server[field]);
      }
    });
  },

  cleanupDocument: (docId) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState) {
        // Cancel any active editing mode before cleanup
        if (docState.inlineEdit.isEditingMode) {
          docState.inlineEdit.isEditingMode = false;
          docState.inlineEdit.currentEditElement = null;
          docState.inlineEdit.originalContent = null;
        }

        // Clear the document from the store
        state.documents.delete(docId);
      }
    });
  },
});
