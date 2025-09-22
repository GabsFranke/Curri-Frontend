import {
  type ManagementSlice,
  type SliceCreator,
  type DocumentState,
  type DocumentHistory,
  type DocumentData,
} from "../types";
import cloneDeep from "lodash/cloneDeep";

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
      styleRevision: 0,
      contentRevision: 0,
      history: {
        ...INITIAL_HISTORY,
        present: { data: cloneDeep(docData), timestamp: new Date() },
      },
    };

    set((state) => {
      state.documents.set(docId, newDocumentState);
    });
  },

  cleanupDocument: (docId) => {
    set((state) => {
      state.documents.delete(docId);
    });
  },
});
