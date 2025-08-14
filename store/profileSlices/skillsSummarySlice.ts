import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, SkillsSummaryData } from "./types";
import type { ProfileStoreState } from "../profileStore";
import { updateUserProfileSection } from "@/lib/apiClient";

/**
 * Defines the state and actions for the Skills Summary section of the profile store.
 */
export interface SkillsSummarySlice {
  skillsSummary: ProfileSectionState<SkillsSummaryData>;
  loadSkillsSummary: (serverData: SkillsSummaryData) => void;
  updateSkillsSummaryWorkingCopy: (
    updatedData: Partial<SkillsSummaryData>
  ) => void;
  updateSkillsSummaryHighlight: (highlightIndex: number, newHighlight: string) => void;
  addSkillsSummaryHighlight: (highlight: string) => void;
  removeSkillsSummaryHighlight: (highlightIndex: number) => void;
  addSkillsSummaryMetadataField: (field: string, value: unknown) => void;
  updateSkillsSummaryMetadataField: (field: string, value: unknown) => void;
  removeSkillsSummaryMetadataField: (field: string) => void;
  saveSkillsSummarySuccess: (savedData: SkillsSummaryData) => void;
  saveSkillsSummaryChanges: () => Promise<void>;
  discardSkillsSummaryChanges: () => void;
  applySkillsSummarySuggestion: (
    suggestionData: Partial<SkillsSummaryData>
  ) => void;
  acceptSkillsSummary: () => Promise<void>;
  revertSkillsSummary: () => Promise<void>;
  setSkillsSummaryLoading: (isLoading: boolean) => void;
  setSkillsSummaryError: (error: string | null) => void;
  clearSkillsSummary: () => void;
}

export const initialSkillsSummaryState: ProfileSectionState<SkillsSummaryData> =
  {
    workingCopy: { description: "", highlights: null, metadata: null },
    persistedSnapshot: { description: "", highlights: null, metadata: null },
    persistedSuggestions: null,
    importSuggestions: { newItems: [], updatedItems: [] },
    isLoading: false,
    error: null,
    isDirty: false,
    hasActiveSuggestions: false,
  };

export const createSkillsSummarySlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  SkillsSummarySlice
> = (set, get) => ({
  skillsSummary: initialSkillsSummaryState,
  loadSkillsSummary: (serverData) =>
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.skillsSummary.persistedSnapshot = { ...serverData };

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.skillsSummary.hasActiveSuggestions) {
          state.skillsSummary.workingCopy = { ...serverData };
          state.skillsSummary.isDirty = false;
        }

        state.skillsSummary.isLoading = false;
        state.skillsSummary.error = null;
      })
    ),
  updateSkillsSummaryWorkingCopy: (updatedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.workingCopy = {
          ...state.skillsSummary.workingCopy,
          ...updatedData,
        };
        state.skillsSummary.isDirty = true;
      })
    ),
  updateSkillsSummaryHighlight: (highlightIndex, newHighlight) =>
    set(
      produce((state: ProfileStoreState) => {
        if (state.skillsSummary.workingCopy.highlights && Array.isArray(state.skillsSummary.workingCopy.highlights)) {
          if (highlightIndex >= 0 && highlightIndex < state.skillsSummary.workingCopy.highlights.length) {
            state.skillsSummary.workingCopy.highlights[highlightIndex] = newHighlight;
            state.skillsSummary.isDirty = true;
          }
        }
      })
    ),
  addSkillsSummaryHighlight: (highlight) =>
    set(
      produce((state: ProfileStoreState) => {
        if (!state.skillsSummary.workingCopy.highlights) {
          state.skillsSummary.workingCopy.highlights = [];
        }
        if (Array.isArray(state.skillsSummary.workingCopy.highlights)) {
          state.skillsSummary.workingCopy.highlights.push(highlight);
          state.skillsSummary.isDirty = true;
        }
      })
    ),
  removeSkillsSummaryHighlight: (highlightIndex) =>
    set(
      produce((state: ProfileStoreState) => {
        if (state.skillsSummary.workingCopy.highlights && Array.isArray(state.skillsSummary.workingCopy.highlights)) {
          if (highlightIndex >= 0 && highlightIndex < state.skillsSummary.workingCopy.highlights.length) {
            state.skillsSummary.workingCopy.highlights.splice(highlightIndex, 1);
            state.skillsSummary.isDirty = true;
          }
        }
      })
    ),
  addSkillsSummaryMetadataField: (field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        if (!state.skillsSummary.workingCopy.metadata) {
          state.skillsSummary.workingCopy.metadata = {};
        }
        if (typeof state.skillsSummary.workingCopy.metadata === 'object' && state.skillsSummary.workingCopy.metadata !== null) {
          (state.skillsSummary.workingCopy.metadata as Record<string, unknown>)[field] = value;
          state.skillsSummary.isDirty = true;
        }
      })
    ),
  updateSkillsSummaryMetadataField: (field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        if (state.skillsSummary.workingCopy.metadata && typeof state.skillsSummary.workingCopy.metadata === 'object' && state.skillsSummary.workingCopy.metadata !== null) {
          (state.skillsSummary.workingCopy.metadata as Record<string, unknown>)[field] = value;
          state.skillsSummary.isDirty = true;
        }
      })
    ),
  removeSkillsSummaryMetadataField: (field) =>
    set(
      produce((state: ProfileStoreState) => {
        if (state.skillsSummary.workingCopy.metadata && typeof state.skillsSummary.workingCopy.metadata === 'object' && state.skillsSummary.workingCopy.metadata !== null) {
          delete (state.skillsSummary.workingCopy.metadata as Record<string, unknown>)[field];
          state.skillsSummary.isDirty = true;
        }
      })
    ),
  saveSkillsSummarySuccess: (savedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.persistedSnapshot = { ...savedData };
        state.skillsSummary.workingCopy = { ...savedData };
        state.skillsSummary.persistedSuggestions = null;
        state.skillsSummary.isDirty = false;
        state.skillsSummary.hasActiveSuggestions = false;
        state.skillsSummary.isLoading = false;
      })
    ),
  saveSkillsSummaryChanges: async () => {
    const { skillsSummary } = get();
    const { workingCopy } = skillsSummary;

    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.isLoading = true;
      })
    );

    try {
      const response = await updateUserProfileSection("skillsSummary", {
        description: workingCopy.description,
        highlights: workingCopy.highlights,
        metadata: workingCopy.metadata,
      });
      const savedData = response.data as SkillsSummaryData;

      set(
        produce((state: ProfileStoreState) => {
          state.skillsSummary.persistedSnapshot = { ...savedData };
          state.skillsSummary.workingCopy = { ...savedData };
          state.skillsSummary.persistedSuggestions = null;
          state.skillsSummary.isDirty = false;
          state.skillsSummary.hasActiveSuggestions = false;
          state.skillsSummary.isLoading = false;
        })
      );
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.skillsSummary.error = "Failed to save changes.";
          state.skillsSummary.isLoading = false;
        })
      );
    }
  },
  discardSkillsSummaryChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.workingCopy = {
          ...state.skillsSummary.persistedSnapshot,
        };
        state.skillsSummary.persistedSuggestions = null;
        state.skillsSummary.isDirty = false;
        state.skillsSummary.hasActiveSuggestions = false;
      })
    ),
  applySkillsSummarySuggestion: (suggestionData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.persistedSuggestions = {
          ...(state.skillsSummary.persistedSuggestions || {}),
          ...suggestionData,
        } as SkillsSummaryData;
        state.skillsSummary.workingCopy = {
          ...state.skillsSummary.workingCopy,
          ...suggestionData,
        };
        state.skillsSummary.isDirty = true;
        state.skillsSummary.hasActiveSuggestions = true;
      })
    ),
  acceptSkillsSummary: async () => {
    const { skillsSummary } = get();
    const { workingCopy } = skillsSummary;
    
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.isLoading = true;
      })
    );

    try {
      // Accept changes by persisting current working copy to the database
      const response = await updateUserProfileSection("skillsSummary", {
        description: workingCopy.description,
        highlights: workingCopy.highlights,
        metadata: workingCopy.metadata,
      });
      const savedData = response.data as SkillsSummaryData;

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the latest data from server
          state.skillsSummary.persistedSnapshot = { ...savedData };
          state.skillsSummary.workingCopy = { ...savedData };
          state.skillsSummary.isDirty = false;
          state.skillsSummary.isLoading = false;
          state.skillsSummary.error = null;
        })
      );
    } catch (error) {
      console.error("[Skills Summary Slice] Accept failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.skillsSummary.error = "Failed to accept changes.";
          state.skillsSummary.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  revertSkillsSummary: async () => {
    const { skillsSummary } = get();
    const { persistedSnapshot } = skillsSummary;
    
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.isLoading = true;
      })
    );

    try {
      // Revert changes by persisting the original snapshot to the database
      const response = await updateUserProfileSection("skillsSummary", {
        description: persistedSnapshot.description,
        highlights: persistedSnapshot.highlights,
        metadata: persistedSnapshot.metadata,
      });
      const savedData = response.data as SkillsSummaryData;

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the reverted data
          state.skillsSummary.persistedSnapshot = { ...savedData };
          state.skillsSummary.workingCopy = { ...savedData };
          state.skillsSummary.isDirty = false;
          state.skillsSummary.isLoading = false;
          state.skillsSummary.error = null;
        })
      );
    } catch (error) {
      console.error("[Skills Summary Slice] Revert failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.skillsSummary.error = "Failed to revert changes.";
          state.skillsSummary.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  setSkillsSummaryLoading: (isLoading) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.isLoading = isLoading;
      })
    ),
  setSkillsSummaryError: (error) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.error = error;
        state.skillsSummary.isLoading = false;
      })
    ),
  clearSkillsSummary: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary = initialSkillsSummaryState;
      })
    ),
});
