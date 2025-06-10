import { StateCreator } from "zustand";
import type { ProfileSectionState, SkillsSummaryData } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the SkillsSummary section
export interface SkillsSummarySlice {
  skillsSummary: ProfileSectionState<SkillsSummaryData>;
  loadSkillsSummary: (persistedData: SkillsSummaryData) => void;
  updateSkillsSummaryWorkingCopy: (
    updatedData: Partial<SkillsSummaryData>
  ) => void;
  revertSkillsSummary: () => void;
  markSkillsSummaryPersisted: (newPersistedData: SkillsSummaryData) => void;
  applySkillsSummarySuggestion: (
    suggestionData: Partial<SkillsSummaryData>
  ) => void;
  setSkillsSummaryLoading: (isLoading: boolean) => void;
  setSkillsSummaryError: (error: string | null) => void;
}

const initialSkillsSummaryState: ProfileSectionState<SkillsSummaryData> = {
  workingCopy: { description: "", highlights: null, metadata: null },
  persistedSnapshot: { description: "", highlights: null, metadata: null },

  isLoading: false,
  error: null,
};

export const createSkillsSummarySlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  SkillsSummarySlice
> = (set) => ({
  skillsSummary: initialSkillsSummaryState,
  loadSkillsSummary: (persistedData) =>
    set((state: ProfileStoreState) => ({
      skillsSummary: {
        ...state.skillsSummary,
        workingCopy: { ...persistedData },
        persistedSnapshot: { ...persistedData },

        isLoading: false,
        error: null,
      },
    })),
  updateSkillsSummaryWorkingCopy: (updatedData) =>
    set((state: ProfileStoreState) => ({
      skillsSummary: {
        ...state.skillsSummary,
        workingCopy: {
          ...state.skillsSummary.workingCopy,
          ...updatedData,
        },
      },
    })),
  revertSkillsSummary: () =>
    set((state: ProfileStoreState) => ({
      skillsSummary: {
        ...state.skillsSummary,
        workingCopy: { ...state.skillsSummary.persistedSnapshot },
      },
    })),
  markSkillsSummaryPersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      skillsSummary: {
        ...state.skillsSummary,
        persistedSnapshot: { ...newPersistedData },
        workingCopy: { ...newPersistedData },

        isLoading: false,
      },
    })),
  applySkillsSummarySuggestion: (suggestionData) =>
    set((state: ProfileStoreState) => ({
      skillsSummary: {
        ...state.skillsSummary,
        workingCopy: {
          ...state.skillsSummary.workingCopy,
          ...suggestionData,
        },
      },
    })),
  setSkillsSummaryLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      skillsSummary: {
        ...state.skillsSummary,
        isLoading,
      },
    })),
  setSkillsSummaryError: (error) =>
    set((state: ProfileStoreState) => ({
      skillsSummary: {
        ...state.skillsSummary,
        error,
        isLoading: false,
      },
    })),
});
