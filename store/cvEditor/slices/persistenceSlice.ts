/**
 * Persistence Slice - Save/Load Operations
 *
 * Responsibilities:
 * - saveCV: Handle async save operations with loading states
 * - setError / clearError: Error state management
 */

import type { CVMetadata } from "@/types/style.types";
import type { PersistenceSlice, SliceCreator } from "../types";
import { withActiveCV } from "../helpers";

export const createPersistenceSlice: SliceCreator<PersistenceSlice> = (
  set,
  get
) =>
  ({
    // ==================== PERSISTENCE ACTIONS ====================

    saveCV: async (
      showSnackbar: (message: string, severity: "success" | "error") => void,
      onSave?: (cv: CVMetadata) => Promise<void>
    ) => {
      const result = await withActiveCV(
        get,
        set,
        async (ctx) => {
          const { cvState } = ctx;

          if (cvState.isSaving) {
            return; // Already saving
          }

          // Set saving state
          ctx.setCvState((draft) => {
            draft.isSaving = true;
            draft.error = null;
          });

          try {
            if (onSave) {
              // CRITICAL: Create a CV object with all the necessary fields for persistence
              // These fields must be explicitly included to ensure they are saved to the server
              const cvToSave = {
                ...cvState.cv,
                // Ensure template and customization fields are included for updateCvCustomization API
                template_id: cvState.cv.template_id,
                style_overrides: cvState.cv.style_overrides || {},
                section_visibility: cvState.cv.section_visibility,
                // Ensure content changes are included for updateCvContent API
                preview_content: cvState.cv.preview_content || {},
              };
              await onSave(cvToSave);
            }

            // Update success state
            ctx.setCvState((draft) => {
              draft.isDirty = false;
              draft.isSaving = false;
              draft.lastSaved = new Date();
              // TODO: Update originalCV with current CV state for dirty checking
            });

            showSnackbar("CV saved successfully", "success");
          } catch (error) {
            const errorMessage =
              error instanceof Error ? error.message : "Failed to save changes";

            console.error(
              "Failed to save CV. Data:",
              cvState.cv,
              "Error:",
              error
            );

            ctx.setCvState((draft) => {
              draft.isSaving = false;
              draft.error = errorMessage;
            });

            showSnackbar("Failed to save CV", "error");
            throw error;
          }
        },
        { defaultValue: Promise.resolve() }
      );

      return result || Promise.resolve();
    },

    setError: (error: string | null) =>
      withActiveCV(get, set, (ctx) => {
        ctx.setCvState((draft) => {
          draft.error = error;
        });
      }),

    clearError: () =>
      withActiveCV(get, set, (ctx) => {
        ctx.setCvState((draft) => {
          draft.error = null;
        });
      }),
  } as PersistenceSlice);
