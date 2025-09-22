import { type SelectorSlice, type SliceCreator } from "../types";

export const createSelectorSlice: SliceCreator<SelectorSlice> = (set, get) => ({
  getDocumentState: (docId) => {
    return get().documents.get(docId);
  },
  canUndo: (docId) => {
    const docState = get().documents.get(docId);
    return docState ? docState.history.past.length > 0 : false;
  },
  canRedo: (docId) => {
    const docState = get().documents.get(docId);
    return docState ? docState.history.future.length > 0 : false;
  },
  getContentRevision: (docId) => {
    const docState = get().documents.get(docId);
    return docState?.contentRevision;
  },
});
