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
              // Get effective styles (need to implement this)
              const effectiveStyles = cvState.cv.style_overrides || {};
              const cvToSave = {
                ...cvState.cv,
                style_overrides: effectiveStyles,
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
