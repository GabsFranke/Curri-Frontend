/**
 * UI Slice - Global and per-CV UI state operations
 *
 * Responsibilities:
 * - toggleSection: Manage expanded sections (global)
 * - setShowResetDialog / setShowTemplateDialog / setSelectedTemplate
 */

import type { CVEditorStoreState, UISlice, SliceCreator } from "../types";

export const createUISlice: SliceCreator<UISlice> = (set, _get) =>
  ({
    // ==================== INITIAL STATE ====================
    expandedSections: ["section-visibility", "style-customization"],
    showResetDialog: false,
    showTemplateDialog: false,
    selectedTemplate: null,

    // ==================== UI ACTIONS ====================

    toggleSection: (sectionId: string) =>
      set((state: CVEditorStoreState) => {
        const index = state.expandedSections.indexOf(sectionId);
        const expandedSections = [...state.expandedSections];
        if (index === -1) {
          expandedSections.push(sectionId);
        } else {
          expandedSections.splice(index, 1);
        }
        return { ...state, expandedSections };
      }),

    setShowResetDialog: (show: boolean) =>
      set((state: CVEditorStoreState) => ({
        ...state,
        showResetDialog: show,
      })),

    setShowTemplateDialog: (show: boolean) =>
      set((state: CVEditorStoreState) => ({
        ...state,
        showTemplateDialog: show,
      })),

    setSelectedTemplate: (templateId: string | null) =>
      set((state: CVEditorStoreState) => ({
        ...state,
        selectedTemplate: templateId,
      })),
  } as UISlice);
