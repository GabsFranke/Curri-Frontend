/**
 * CV State Slice - Core CV Data Operations
 *
 * Responsibilities:
 * - updateStyleOverrides: Merge style overrides and mark dirty
 * - updateSectionVisibility: Update section visibility
 * - switchTemplate: Change template and handle compatibility
 * - resetToDefaults: Reset to template defaults
 */

import type {
  IStyleVariables,
  CVSectionVisibility,
  Template,
} from "@/types/style.types";
import type { CVEditorStoreState, CVStateSlice, SliceCreator } from "../types";
import { withActiveCV } from "../helpers";
import { mergeStyles } from "@/utils/styleUtils";
import { DEFAULT_SECTION_VISIBILITY } from "@/types/style.types";

const EMPTY_STYLES: Partial<IStyleVariables> = {};

/**
 * CV State slice creator
 */
export const createCVStateSlice: SliceCreator<CVStateSlice> = (set, get) =>
  ({
    // ==================== CV STATE ACTIONS ====================

    updateStyleOverrides: (overrides: Partial<IStyleVariables>) =>
      withActiveCV(
        get,
        set,
        (ctx) => {
          // Merge the partial overrides with existing overrides using the existing utility
          const currentOverrides = ctx.cvState.cv.style_overrides || {};

          // Use the existing mergeStyles utility to properly deep merge
          const finalOverrides = mergeStyles(
            JSON.parse(JSON.stringify(currentOverrides)),
            overrides
          );

          ctx.setCvState((draft) => {
            // Ensure we create a new reference for the style overrides to trigger reactivity
            draft.cv.style_overrides = finalOverrides;

            // Update history present state
            draft.history.present = {
              styleOverrides: finalOverrides,
              sectionVisibility:
                draft.cv.section_visibility || DEFAULT_SECTION_VISIBILITY,
              timestamp: new Date(),
            };
            draft.history.future = []; // Clear future on new change
          });

          ctx.markDirty();
          ctx.bumpStyleRevision();
        },
        { captureHistory: "updateStyleOverrides" }
      ),

    updateSectionVisibility: (visibility: CVSectionVisibility) =>
      withActiveCV(
        get,
        set,
        (ctx) => {
          ctx.setCvState((draft) => {
            // Update state with new reference
            draft.cv.section_visibility = visibility;

            // Update history present state
            draft.history.present = {
              styleOverrides: draft.cv.style_overrides || {},
              sectionVisibility: visibility,
              timestamp: new Date(),
            };
            draft.history.future = []; // Clear future on new change
          });

          ctx.markDirty();
          ctx.bumpStyleRevision();
        },
        { captureHistory: "updateSectionVisibility" }
      ),

    updateCvContent: (contentUpdates: Record<string, unknown>) =>
      withActiveCV(
        get,
        set,
        (ctx) => {
          ctx.setCvState((draft) => {
            // Replace preview_content with the merged updates
            // The contentUpdates already contains the fully merged content from mergeInlineEdits
            draft.cv.preview_content = { ...contentUpdates };

            // Update history present state
            draft.history.present = {
              styleOverrides: draft.cv.style_overrides || {},
              sectionVisibility:
                draft.cv.section_visibility || DEFAULT_SECTION_VISIBILITY,
              timestamp: new Date(),
            };
            draft.history.future = []; // Clear future on new change
          });

          ctx.markDirty();
          // Content changes don't require style revision bump
        },
        { captureHistory: "updateCvContent" }
      ),

    switchTemplate: (template: Template) =>
      withActiveCV(
        get,
        set,
        (ctx) => {
          ctx.setCvState((draft) => {
            // Update template ID and the full template object
            draft.cv.template_id = template.id;
            draft.cv.template = template;

            // Reset style overrides to the new template's defaults
            draft.cv.style_overrides =
              (template.style_variables as IStyleVariables) || {};

            // Update history present state
            draft.history.present = {
              styleOverrides: draft.cv.style_overrides,
              sectionVisibility:
                draft.cv.section_visibility || DEFAULT_SECTION_VISIBILITY,
              timestamp: new Date(),
            };
            draft.history.future = [];
          });

          ctx.markDirty();
          ctx.bumpStyleRevision();

          // Also update global UI state
          set((state: CVEditorStoreState) => ({
            ...state,
            selectedTemplate: null,
            showTemplateDialog: false,
          }));
        },
        { captureHistory: "switchTemplate" }
      ),

    resetToDefaults: () =>
      withActiveCV(
        get,
        set,
        (ctx) => {
          ctx.setCvState((draft) => {
            // Reset overrides
            draft.cv.style_overrides = {};

            // Update history present state
            draft.history.present = {
              styleOverrides: EMPTY_STYLES,
              sectionVisibility:
                draft.cv.section_visibility || DEFAULT_SECTION_VISIBILITY,
              timestamp: new Date(),
            };
            draft.history.future = [];
          });

          ctx.markDirty();
          ctx.bumpStyleRevision();

          // Also update global UI state
          set((state: CVEditorStoreState) => ({
            ...state,
            showResetDialog: false,
          }));
        },
        { captureHistory: "resetToDefaults" }
      ),
  } as CVStateSlice);
