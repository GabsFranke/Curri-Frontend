import {
  type PersistenceSlice,
  type SliceCreator,
  CvSavePayloads,
  UpdateTemplatePayload,
} from "../types";
import { createSavePayload } from "../utils/payloadUtils";
import { mutate } from "swr";
import { cloneDeep } from "lodash";

export const createPersistenceSlice: SliceCreator<PersistenceSlice> = (
  set,
  get
) => ({
  saveDocument: async (docId, documentType, apiClient, revalidate = true) => {
    const { documents } = get();
    const docState = documents.get(docId);

    if (!docState) {
      throw new Error(`Document with id ${docId} not found.`);
    }

    if (!docState.isDirty) {
      return;
    }

    set((state) => {
      const doc = state.documents.get(docId);
      if (doc) {
        doc.isSaving = true;
        doc.error = null;
      }
    });

    try {
      const payload = createSavePayload(
        docState.current,
        docState.original,
        docState.type
      );

      // logger.debug("[PAYLOAD]:", JSON.stringify(payload));

      if (docState.type === "cv") {
        const { metadata, customization, content } = payload as CvSavePayloads;
        const promises = [];

        if (Object.keys(customization).length > 0) {
          // logger.debug(
          //   "[PAYLOAD]: customization:",
          //   JSON.stringify(customization)
          // );
          promises.push(apiClient.updateCvCustomization(docId, customization));
        }
        if (Object.keys(content).length > 0 && content.preview_content) {
          // logger.debug("[PAYLOAD]: content:", JSON.stringify(content));

          // Instead of saving preview_content as a separate field,
          // merge its contents into the main document structure
          const mergedContent = { ...content.preview_content };
          promises.push(apiClient.updateCvContent(docId, mergedContent));
        }
        if (Object.keys(metadata).length > 0) {
          // logger.debug("[PAYLOAD]: metadata:", JSON.stringify(metadata));
          promises.push(apiClient.updateCvMetadata(docId, metadata));
        }

        await Promise.all(promises);
      } else if (docState.type === "template") {
        const templatePayload = payload as UpdateTemplatePayload;
        // logger.debug(
        //   "[PAYLOAD]: templatePayload:",
        //   JSON.stringify(templatePayload)
        // );
        if (Object.keys(templatePayload).length > 0) {
          await apiClient.updateTemplate(docId, templatePayload);
        }
      }

      // Revalidate SWR cache
      const swrKey =
        docState.type === "cv"
          ? `/api/v1/cvs/${docId}/view`
          : `/api/v1/templates/${docId}`;

      if (revalidate) {
        // Optimistically update the SWR cache with the new data
        await mutate(swrKey, get().documents.get(docId)?.current, {
          revalidate: false, // Don't re-fetch immediately
        });
      }

      set((state) => {
        const doc = state.documents.get(docId);
        if (doc) {
          doc.original = cloneDeep(doc.current);
          doc.isDirty = false;
          doc.isSaving = false;
          doc.lastSaved = new Date();
        }
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "An unknown error occurred.";
      get().setError(docId, errorMessage);
      throw error; // Re-throw for the UI to handle
    }
  },

  setError: (docId, error) => {
    set((state) => {
      const doc = state.documents.get(docId);
      if (doc) {
        doc.error = error;
        doc.isSaving = false; // Also stop saving indicator on error
      }
    });
  },
});
