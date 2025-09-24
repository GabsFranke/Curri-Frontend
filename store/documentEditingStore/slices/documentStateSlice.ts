import { type DocumentStateSlice, type SliceCreator } from "../types";
import isEqual from "lodash/isEqual";
import merge from "lodash/merge";

export const createDocumentStateSlice: SliceCreator<DocumentStateSlice> = (
  set,
  get
) => ({
  updateDocument: (docId, updates) => {
    const { documents } = get();
    const docState = documents.get(docId);

    if (!docState) {
      console.warn(
        `[DocumentStateSlice] Document with id ${docId} not found for updating.`
      );
      return;
    }

    set((state) => {
      const docState = state.documents.get(docId);
      if (docState) {
        // Deep merge for nested objects like style_overrides
        const updatedData = merge({}, docState.current, updates);

        // Add to history before updating
        docState.history.past.push({
          data: docState.current,
          timestamp: new Date(),
        });
        // Clear future history on new update
        docState.history.future = [];
        // Trim history if it exceeds max size
        if (docState.history.past.length > docState.history.maxSize) {
          docState.history.past.shift();
        }

        docState.current = updatedData;
        docState.history.present = {
          data: updatedData,
          timestamp: new Date(),
        };
        docState.isDirty = !isEqual(docState.current, docState.original);

        // If style-related fields are in the updates, bump the revision
        if ("style_overrides" in updates || "style_variables" in updates) {
          docState.styleRevision += 1;
        }

        if ("preview_content" in updates) {
          docState.contentRevision += 1;
        }
      } else {
        console.error(
          `[DocumentStateSlice] Document ${docId} disappeared during update!`
        );
      }
    });
  },

  bumpStyleRevision: (docId) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState) {
        docState.styleRevision += 1;
      }
    });
  },
});
