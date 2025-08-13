import { StateCreator } from "zustand";
import { produce } from "immer";
import type { ProfileSectionState, AboutMeData } from "./types";
import type { ProfileStoreState } from "../profileStore";
import { updateUserProfileSection } from "@/lib/apiClient";

/**
 * Defines the state and actions for the About Me section of the profile store.
 */
export interface AboutMeSlice {
  aboutMe: ProfileSectionState<AboutMeData>;
  loadAboutMe: (serverData: AboutMeData) => void;
  updateAboutMeWorkingCopy: (updatedData: Partial<AboutMeData>) => void;
  updateAboutMeHighlight: (highlightIndex: number, newHighlight: string) => void;
  addAboutMeHighlight: (highlight: string) => void;
  removeAboutMeHighlight: (highlightIndex: number) => void;
  addAboutMeMetadataField: (field: string, value: unknown) => void;
  updateAboutMeMetadataField: (field: string, value: unknown) => void;
  removeAboutMeMetadataField: (field: string) => void;
  saveAboutMeSuccess: (savedData: AboutMeData) => void;
  discardAboutMeChanges: () => void;
  saveAboutMeChanges: () => Promise<void>;
  applyAboutMeSuggestion: (suggestionData: Partial<AboutMeData>) => void;
  acceptAboutMe: () => Promise<void>;
  revertAboutMe: () => Promise<void>;
  setAboutMeLoading: (isLoading: boolean) => void;
  setAboutMeError: (error: string | null) => void;
  clearAboutMe: () => void;
}

export const initialAboutMeState: ProfileSectionState<AboutMeData> = {
  workingCopy: {
    name: "",
    lastName: "",
    location: "",
    email: "",
    phone: "",
    description: "",
    highlights: [],
    links: [],
    metadata: null,
  },
  persistedSnapshot: {
    name: "",
    lastName: "",
    location: "",
    email: "",
    phone: "",
    description: "",
    highlights: [],
    links: [],
    metadata: null,
  },
  persistedSuggestions: null,
  importSuggestions: { newItems: [], updatedItems: [] },
  isLoading: false,
  error: null,
  isDirty: false,
  hasActiveSuggestions: false,
};

export const createAboutMeSlice: StateCreator<
  ProfileStoreState,
  [],
  [],
  AboutMeSlice
> = (set, get) => ({
  aboutMe: initialAboutMeState,
  loadAboutMe: (serverData) =>
    set(
      produce((state: ProfileStoreState) => {
        // Always update the snapshot of what's on the server.
        state.aboutMe.persistedSnapshot = { ...serverData };

        // Only overwrite the working copy if there are no active suggestions.
        if (!state.aboutMe.hasActiveSuggestions) {
          state.aboutMe.workingCopy = { ...serverData };
          state.aboutMe.isDirty = false;
        }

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
        state.aboutMe.isDirty = true;
      })
    ),
  updateAboutMeHighlight: (highlightIndex, newHighlight) =>
    set(
      produce((state: ProfileStoreState) => {
        if (state.aboutMe.workingCopy.highlights && Array.isArray(state.aboutMe.workingCopy.highlights)) {
          if (highlightIndex >= 0 && highlightIndex < state.aboutMe.workingCopy.highlights.length) {
            state.aboutMe.workingCopy.highlights[highlightIndex] = newHighlight;
            state.aboutMe.isDirty = true;
          }
        }
      })
    ),
  addAboutMeHighlight: (highlight) =>
    set(
      produce((state: ProfileStoreState) => {
        if (!state.aboutMe.workingCopy.highlights) {
          state.aboutMe.workingCopy.highlights = [];
        }
        if (Array.isArray(state.aboutMe.workingCopy.highlights)) {
          state.aboutMe.workingCopy.highlights.push(highlight);
          state.aboutMe.isDirty = true;
        }
      })
    ),
  removeAboutMeHighlight: (highlightIndex) =>
    set(
      produce((state: ProfileStoreState) => {
        if (state.aboutMe.workingCopy.highlights && Array.isArray(state.aboutMe.workingCopy.highlights)) {
          if (highlightIndex >= 0 && highlightIndex < state.aboutMe.workingCopy.highlights.length) {
            state.aboutMe.workingCopy.highlights.splice(highlightIndex, 1);
            state.aboutMe.isDirty = true;
          }
        }
      })
    ),
  addAboutMeMetadataField: (field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        if (!state.aboutMe.workingCopy.metadata) {
          state.aboutMe.workingCopy.metadata = {};
        }
        if (typeof state.aboutMe.workingCopy.metadata === 'object' && state.aboutMe.workingCopy.metadata !== null) {
          (state.aboutMe.workingCopy.metadata as Record<string, unknown>)[field] = value;
          state.aboutMe.isDirty = true;
        }
      })
    ),
  updateAboutMeMetadataField: (field, value) =>
    set(
      produce((state: ProfileStoreState) => {
        if (state.aboutMe.workingCopy.metadata && typeof state.aboutMe.workingCopy.metadata === 'object' && state.aboutMe.workingCopy.metadata !== null) {
          (state.aboutMe.workingCopy.metadata as Record<string, unknown>)[field] = value;
          state.aboutMe.isDirty = true;
        }
      })
    ),
  removeAboutMeMetadataField: (field) =>
    set(
      produce((state: ProfileStoreState) => {
        if (state.aboutMe.workingCopy.metadata && typeof state.aboutMe.workingCopy.metadata === 'object' && state.aboutMe.workingCopy.metadata !== null) {
          delete (state.aboutMe.workingCopy.metadata as Record<string, unknown>)[field];
          state.aboutMe.isDirty = true;
        }
      })
    ),
  saveAboutMeSuccess: (savedData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.persistedSnapshot = { ...savedData };
        state.aboutMe.workingCopy = { ...savedData };
        state.aboutMe.persistedSuggestions = null;
        state.aboutMe.isDirty = false;
        state.aboutMe.hasActiveSuggestions = false;
        state.aboutMe.isLoading = false;
      })
    ),
  discardAboutMeChanges: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.workingCopy = { ...state.aboutMe.persistedSnapshot };
        state.aboutMe.persistedSuggestions = null;
        state.aboutMe.isDirty = false;
        state.aboutMe.hasActiveSuggestions = false;
      })
    ),
  saveAboutMeChanges: async () => {
    const { aboutMe } = get();
    const { workingCopy } = aboutMe;

    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.isLoading = true;
      })
    );

    try {
      const response = await updateUserProfileSection("aboutMe", {
        name: workingCopy.name,
        lastName: workingCopy.lastName,
        location: workingCopy.location,
        email: workingCopy.email,
        phone: workingCopy.phone,
        description: workingCopy.description,
        highlights: workingCopy.highlights,
        links: workingCopy.links,
        metadata: workingCopy.metadata,
      });
      const savedData = response.data as AboutMeData;

      get().saveAboutMeSuccess(savedData);
    } catch {
      set(
        produce((state: ProfileStoreState) => {
          state.aboutMe.error = "Failed to save changes.";
          state.aboutMe.isLoading = false;
        })
      );
    }
  },
  applyAboutMeSuggestion: (suggestionData) =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.persistedSuggestions = {
          ...(state.aboutMe.persistedSuggestions || {}),
          ...suggestionData,
        } as AboutMeData;
        state.aboutMe.workingCopy = {
          ...state.aboutMe.workingCopy,
          ...suggestionData,
        };
        state.aboutMe.isDirty = true;
        state.aboutMe.hasActiveSuggestions = true;
      })
    ),
  acceptAboutMe: async () => {
    const { aboutMe } = get();
    const { workingCopy } = aboutMe;
    
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.isLoading = true;
      })
    );

    try {
      // Accept changes by persisting current working copy to the database
      const response = await updateUserProfileSection("aboutMe", {
        name: workingCopy.name,
        lastName: workingCopy.lastName,
        location: workingCopy.location,
        email: workingCopy.email,
        phone: workingCopy.phone,
        description: workingCopy.description,
        highlights: workingCopy.highlights,
        links: workingCopy.links,
        metadata: workingCopy.metadata,
      });
      const savedData = response.data as AboutMeData;

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the latest data from server
          state.aboutMe.persistedSnapshot = { ...savedData };
          state.aboutMe.workingCopy = { ...savedData };
          state.aboutMe.isDirty = false;
          state.aboutMe.isLoading = false;
          state.aboutMe.error = null;
        })
      );
    } catch (error) {
      console.error("[About Me Slice] Accept failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.aboutMe.error = "Failed to accept changes.";
          state.aboutMe.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
  revertAboutMe: async () => {
    const { aboutMe } = get();
    const { persistedSnapshot } = aboutMe;
    
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe.isLoading = true;
      })
    );

    try {
      // Revert changes by persisting the original snapshot to the database
      const response = await updateUserProfileSection("aboutMe", {
        name: persistedSnapshot.name,
        lastName: persistedSnapshot.lastName,
        location: persistedSnapshot.location,
        email: persistedSnapshot.email,
        phone: persistedSnapshot.phone,
        description: persistedSnapshot.description,
        highlights: persistedSnapshot.highlights,
        links: persistedSnapshot.links,
        metadata: persistedSnapshot.metadata,
      });
      const savedData = response.data as AboutMeData;

      set(
        produce((state: ProfileStoreState) => {
          // Update both persisted snapshot and working copy with the reverted data
          state.aboutMe.persistedSnapshot = { ...savedData };
          state.aboutMe.workingCopy = { ...savedData };
          state.aboutMe.isDirty = false;
          state.aboutMe.isLoading = false;
          state.aboutMe.error = null;
        })
      );
    } catch (error) {
      console.error("[About Me Slice] Revert failed:", error);
      set(
        produce((state: ProfileStoreState) => {
          state.aboutMe.error = "Failed to revert changes.";
          state.aboutMe.isLoading = false;
        })
      );
      throw error; // Re-throw for UI handling
    }
  },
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
  clearAboutMe: () =>
    set(
      produce((state: ProfileStoreState) => {
        state.aboutMe = initialAboutMeState;
      })
    ),
});
