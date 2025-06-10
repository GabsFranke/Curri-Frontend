import { StateCreator } from "zustand";
import type { ProfileSectionState, AboutMeData } from "./types";
import type { ProfileStoreState } from "../profileStore"; // Will be created later

// Define state and actions specific to the AboutMe section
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
    set((state: ProfileStoreState) => ({
      aboutMe: {
        ...state.aboutMe,
        workingCopy: { ...persistedData },
        persistedSnapshot: { ...persistedData },

        isLoading: false,
        error: null, // Clear error on successful load
      },
    })),
  updateAboutMeWorkingCopy: (updatedData) =>
    set((state: ProfileStoreState) => ({
      aboutMe: {
        ...state.aboutMe,
        workingCopy: {
          ...state.aboutMe.workingCopy,
          ...updatedData,
        },
      },
    })),
  revertAboutMe: () =>
    set((state: ProfileStoreState) => ({
      aboutMe: {
        ...state.aboutMe,
        workingCopy: { ...state.aboutMe.persistedSnapshot },
      },
    })),
  markAboutMePersisted: (newPersistedData) =>
    set((state: ProfileStoreState) => ({
      aboutMe: {
        ...state.aboutMe,
        persistedSnapshot: { ...newPersistedData },
        workingCopy: { ...newPersistedData }, // Sync working copy after save

        isLoading: false, // Typically, persistence implies loading has finished
      },
    })),
  applyAboutMeSuggestion: (suggestionData) =>
    set((state: ProfileStoreState) => ({
      aboutMe: {
        ...state.aboutMe,
        workingCopy: {
          ...state.aboutMe.workingCopy,
          ...suggestionData,
        },
        // Mark as dirty for user to save
      },
    })),
  setAboutMeLoading: (isLoading) =>
    set((state: ProfileStoreState) => ({
      aboutMe: {
        ...state.aboutMe,
        isLoading,
      },
    })),
  setAboutMeError: (error) =>
    set((state: ProfileStoreState) => ({
      aboutMe: {
        ...state.aboutMe,
        error,
        isLoading: false, // Stop loading on error
      },
    })),
});
