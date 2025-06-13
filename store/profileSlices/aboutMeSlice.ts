import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, AboutMeData } from "./types";
import type { ProfileStoreState } from "../profileStore";

/**
 * Defines the state and actions for the About Me section of the profile store.
 */
export interface AboutMeSlice {
  aboutMe: ProfileSectionState<AboutMeData>;
  loadAboutMe: (persistedData: AboutMeData) => void;
  updateAboutMeWorkingCopy: (updatedData: Partial<AboutMeData>) => void;
  revertAboutMe: () => void;
  markAboutMePersisted: (newPersistedData: AboutMeData) => void;
  applyAboutMeSuggestion: (suggestionData: Partial<AboutMeData>) => void;
  setAboutMeLoading: (isLoading: boolean) => void;
  setAboutMeError: (error: string | null) => void;
}

const initialAboutMeState: ProfileSectionState<AboutMeData> = {
  workingCopy: { description: "", highlights: null, metadata: null },
  persistedSnapshot: { description: "", highlights: null, metadata: null },

  isLoading: false,
  error: null,
};

export const createAboutMeSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  AboutMeSlice
> = (set) => ({
  aboutMe: initialAboutMeState,
  loadAboutMe: (persistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.workingCopy = { ...persistedData };
        state.aboutMe.persistedSnapshot = { ...persistedData };
        state.aboutMe.isLoading = false;
        state.aboutMe.error = null;
      })
    ),
  updateAboutMeWorkingCopy: (updatedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.workingCopy = {
          ...state.aboutMe.workingCopy,
          ...updatedData,
        };
      })
    ),
  revertAboutMe: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.workingCopy = { ...state.aboutMe.persistedSnapshot };
      })
    ),
  markAboutMePersisted: (newPersistedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.persistedSnapshot = { ...newPersistedData };
        state.aboutMe.workingCopy = { ...newPersistedData };
        state.aboutMe.isLoading = false;
      })
    ),
  applyAboutMeSuggestion: (suggestionData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.workingCopy = {
          ...state.aboutMe.workingCopy,
          ...suggestionData,
        };
      })
    ),
  setAboutMeLoading: (isLoading) =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.isLoading = isLoading;
      })
    ),
  setAboutMeError: (error) =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.error = error;
        state.aboutMe.isLoading = false;
      })
    ),
});
