import { type DocumentData, type HistorySlice, type SliceCreator } from "../types";
import isEqual from "lodash/isEqual";
import cloneDeep from "lodash/cloneDeep";

const STYLE_FIELDS = ["style_overrides", "style_variables"] as const;

/** Whether undo, redo or reset changed the styles; the previews' style revision then moves on, as for any style change. */
const stylesDiffer = (before: DocumentData, after: DocumentData) =>
  STYLE_FIELDS.some(
    (field) => !isEqual((before as Record<string, unknown>)[field], (after as Record<string, unknown>)[field])
  );

export const createHistorySlice: SliceCreator<HistorySlice> = (set, get) => ({
  undo: (docId) => {
    const { documents } = get();
    const docState = documents.get(docId);

    if (!docState || docState.history.past.length === 0) {
      return;
    }

    // The compare runs on the plain state: inside the producer it would draft every nested object.
    const isDirty = !isEqual(docState.history.past[docState.history.past.length - 1].data, docState.original);

    set((state) => {
      const docState = state.documents.get(docId);
      if (docState && docState.history.past.length > 0) {
        // Cancel any active editing mode before undo
        if (docState.inlineEdit.isEditingMode) {
          docState.inlineEdit.isEditingMode = false;
          docState.inlineEdit.currentEditElement = null;
          docState.inlineEdit.originalContent = null;
        }

        const before = docState.current;
        const previousState = docState.history.past.pop()!;
        docState.history.future.unshift(docState.history.present);
        docState.history.present = previousState;
        docState.current = previousState.data;
        docState.isDirty = isDirty;
        if (stylesDiffer(before, docState.current)) docState.styleRevision += 1;
      }
    });
  },

  redo: (docId) => {
    const plain = get().documents.get(docId);
    const next = plain?.history.future[0];
    const isDirty = plain && next ? !isEqual(next.data, plain.original) : false;

    set((state) => {
      const docState = state.documents.get(docId);
      if (docState && docState.history.future.length > 0) {
        // Cancel any active editing mode before redo
        if (docState.inlineEdit.isEditingMode) {
          docState.inlineEdit.isEditingMode = false;
          docState.inlineEdit.currentEditElement = null;
          docState.inlineEdit.originalContent = null;
        }

        const before = docState.current;
        const nextState = docState.history.future.shift()!;
        docState.history.past.push(docState.history.present);
        docState.history.present = nextState;
        docState.current = nextState.data;
        docState.isDirty = isDirty;
        if (stylesDiffer(before, docState.current)) docState.styleRevision += 1;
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

        const before = docState.current;
        docState.history.past.push(docState.history.present);
        docState.history.future = [];
        const originalData = cloneDeep(docState.original);
        docState.current = originalData;
        docState.history.present = {
          data: originalData,
          timestamp: new Date(),
        };
        docState.isDirty = false;
        if (stylesDiffer(before, docState.current)) docState.styleRevision += 1;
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
