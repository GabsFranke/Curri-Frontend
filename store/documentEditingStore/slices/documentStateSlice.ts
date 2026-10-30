import {
  type DocumentStateSlice,
  type SliceCreator,
  type DocumentId,
  type DocumentData,
  type UpdateDocumentOptions,
} from "../types";
import isEqual from "lodash/isEqual";

export const createDocumentStateSlice: SliceCreator<DocumentStateSlice> = (
  set,
  get
) => ({
  updateDocument: <T>(
    docId: DocumentId,
    updates: Partial<DocumentData<T>>,
    options?: UpdateDocumentOptions
  ) => {
    const { documents } = get();
    const docState = documents.get(docId);

    if (!docState) {
      return;
    }

    set((state) => {
      const docState = state.documents.get(docId);
      if (docState) {
        const updatedData = { ...docState.current, ...updates };

        // Add to history before updating, unless this change belongs to the
        // history entry an earlier change of the same gesture already made
        if (options?.history !== false) {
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
