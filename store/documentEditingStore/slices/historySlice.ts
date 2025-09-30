import { type HistorySlice, type SliceCreator } from "../types";
import isEqual from "lodash/isEqual";
import cloneDeep from "lodash/cloneDeep";

export const createHistorySlice: SliceCreator<HistorySlice> = (set, get) => ({
  undo: (docId) => {
    const { documents } = get();
    const docState = documents.get(docId);

    if (!docState || docState.history.past.length === 0) {
      return;
    }

    set((state) => {
      const docState = state.documents.get(docId);
      if (docState && docState.history.past.length > 0) {
        // Cancel any active editing mode before undo
        if (docState.inlineEdit.isEditingMode) {
          docState.inlineEdit.isEditingMode = false;
          docState.inlineEdit.currentEditElement = null;
          docState.inlineEdit.originalContent = null;
        }

        const previousState = docState.history.past.pop()!;
        docState.history.future.unshift(docState.history.present);
        docState.history.present = previousState;
        docState.current = previousState.data;
        docState.isDirty = !isEqual(docState.current, docState.original);
      }
    });
  },

  redo: (docId) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState && docState.history.future.length > 0) {
        // Cancel any active editing mode before redo
        if (docState.inlineEdit.isEditingMode) {
          docState.inlineEdit.isEditingMode = false;
          docState.inlineEdit.currentEditElement = null;
          docState.inlineEdit.originalContent = null;
        }

        const nextState = docState.history.future.shift()!;
        docState.history.past.push(docState.history.present);
        docState.history.present = nextState;
        docState.current = nextState.data;
        docState.isDirty = !isEqual(docState.current, docState.original);
      }
    });
  },

  reset: (docId) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState) {
        // Cancel any active editing mode before reset
        if (docState.inlineEdit.isEditingMode) {
          docState.inlineEdit.isEditingMode = false;
          docState.inlineEdit.currentEditElement = null;
          docState.inlineEdit.originalContent = null;
        }

        docState.history.past.push(docState.history.present);
        docState.history.future = [];
        const originalData = cloneDeep(docState.original);
        docState.current = originalData;
        docState.history.present = {
          data: originalData,
          timestamp: new Date(),
        };
        docState.isDirty = false;
      }
    });
  },

  clearHistory: (docId) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState) {
        docState.history.past = [];
        docState.history.future = [];
      }
    });
  },
});
