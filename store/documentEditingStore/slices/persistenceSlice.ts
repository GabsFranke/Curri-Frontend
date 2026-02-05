import {
  type PersistenceSlice,
  type SliceCreator,
  CvSavePayloads,
  UpdateTemplatePayload,
} from "../types";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { createSavePayload } from "../utils/payloadUtils";
import { mutate } from "swr";
import { cloneDeep } from "lodash";

/**
 * Helper to extract canonical_id from profile_references
 */
function getCanonicalIdFromPath(
  elementPath: string,
  profileReferences: Record<string, unknown> | null | undefined
): string | null {
  if (!profileReferences) return null;

  // Parse element path like "experience.0.description" or "summary"
  const parts = elementPath.split(".");
  const section = parts[0];
  
  // For single-item sections (summary, about_me, skills)
  if (parts.length === 1 || (parts.length === 2 && isNaN(Number(parts[1])))) {
    const sectionRef = profileReferences[section];
    if (sectionRef && typeof sectionRef === "object" && "canonical_id" in sectionRef) {
      return (sectionRef as { canonical_id: string }).canonical_id;
    }
    return null;
  }

  // For array sections (experience, education, etc.)
  if (parts.length >= 2) {
    const index = Number(parts[1]);
    if (!isNaN(index)) {
      const sectionRef = profileReferences[section];
      if (Array.isArray(sectionRef) && index < sectionRef.length) {
        const item = sectionRef[index];
        if (item && typeof item === "object" && "canonical_id" in item) {
          return (item as { canonical_id: string }).canonical_id;
        }
      }
    }
  }

  return null;
}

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
        if (Object.keys(content).length > 0) {
          // TODO: Once profile_references system is fully deployed, detect if changes
          // involve profile items and call updateCvOverrides instead of updateCvContent
          // For now, continue using the old approach for backward compatibility
          
          // If there are any content changes, send the full, current content state
          // to ensure the backend's update logic is handled correctly and prevents data reset.
          const currentCv = docState.current as CvWithTemplate;
          const contentPayload: {
            preview_content?: CvWithTemplate["preview_content"];
            section_metadata?: CvWithTemplate["section_metadata"];
          } = {};

          if ("preview_content" in content) {
            contentPayload.preview_content = currentCv.preview_content;
          }
          if ("section_metadata" in content) {
            contentPayload.section_metadata = currentCv.section_metadata;
          }

          promises.push(
            apiClient.updateCvContent(docId, {
              ...contentPayload,
              preview_content: contentPayload.preview_content ?? undefined,
            })
          );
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

      // Update document state and SWR cache
      set((state) => {
        const doc = state.documents.get(docId);
        if (doc) {
          // For CV customization changes, update the status to DRAFT
          // since the backend sets it to DRAFT when customizations are saved
          if (docState.type === "cv") {
            const { customization } = payload as CvSavePayloads;
            if (Object.keys(customization).length > 0) {
              (doc.current as { status?: string }).status = "DRAFT";
              (doc.original as { status?: string }).status = "DRAFT";
            }
          }

          doc.original = cloneDeep(doc.current);
          doc.isDirty = false;
          doc.isSaving = false;
          doc.lastSaved = new Date();
        }
      });

      if (revalidate) {
        // Optimistically update the SWR cache with the updated document state
        const updatedData = get().documents.get(docId)?.current;
        await mutate(swrKey, updatedData, {
          revalidate: false, // Don't re-fetch immediately to avoid flashing
        });

        // Also revalidate the CV list to ensure the list view shows updated status
        if (docState.type === "cv") {
          await mutate("/api/v1/cvs?page=1&limit=100");
        }
      }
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
