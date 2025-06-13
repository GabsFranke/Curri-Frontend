import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, SkillsSummaryData } from "./types";
import type { ProfileStoreState } from "../profileStore";

/**
 * Defines the state and actions for the Skills Summary section of the profile store.
 */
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
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.workingCopy = { ...persistedData };
        state.skillsSummary.persistedSnapshot = { ...persistedData };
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
      })
    ),
  revertSkillsSummary: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.workingCopy = {
          ...state.skillsSummary.persistedSnapshot,
        };
      })
    ),
  markSkillsSummaryPersisted: (newPersistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.persistedSnapshot = { ...newPersistedData };
        state.skillsSummary.workingCopy = { ...newPersistedData };
        state.skillsSummary.isLoading = false;
      })
    ),
  applySkillsSummarySuggestion: (suggestionData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.skillsSummary.workingCopy = {
          ...state.skillsSummary.workingCopy,
          ...suggestionData,
        };
      })
    ),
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
});
