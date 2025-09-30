import {
  type DocumentStateSlice,
  type SliceCreator,
  type DocumentId,
  type DocumentData,
} from "../types";
import isEqual from "lodash/isEqual";
import { produce } from "immer";

export const createDocumentStateSlice: SliceCreator<DocumentStateSlice> = (
  set,
  get
) => ({
  updateDocument: <T>(docId: DocumentId, updates: Partial<DocumentData<T>>) => {
    const { documents } = get();
    const docState = documents.get(docId);

    if (!docState) {
      return;
    }

    set((state) => {
      const docState = state.documents.get(docId);
      if (docState) {
        // Use a custom merge function that handles arrays properly
        // For arrays, we want to replace them completely, not merge them
        const updatedData = produce(docState.current, (draft) => {
          Object.keys(updates).forEach((key) => {
            const updateValue = (updates as Record<string, unknown>)[key];
            if (updateValue !== undefined) {
              (draft as Record<string, unknown>)[key] = updateValue;
            }
          });
        });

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

        if ("preview_content" in updates || "section_metadata" in updates) {
          docState.contentRevision += 1;
        }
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
