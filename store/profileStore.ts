import { create } from "zustand";

// Define types for profile sections (can be moved to a types/profile.ts later)
// These should align with backend DTOs eventually

export interface AboutMeData {
  // Added export
  description: string;
  // metadata?: any; // For AI-generated structured data
}

export interface ExperienceItem {
  // Added export
  id: string; // UUID
  jobTitle: string;
  companyName: string;
  location?: string;
  startDate?: string; // Consider Date object or ISO string
  endDate?: string; // Consider Date object or ISO string, or 'Present'
  description: string;
  // highlights?: Array<{ id: string; text: string; metadata?: any }>;
  // metadata?: any;
  order?: number;
}

interface ProfileSectionState<T> {
  workingCopy: T | T[]; // Single entry or array
  persistedSnapshot: T | T[];
  isDirty: boolean;
  isLoading: boolean;
  error?: string | null;
}

interface ProfileStoreState {
  aboutMe: ProfileSectionState<AboutMeData>;
  experience: ProfileSectionState<ExperienceItem[]>; // Experience is a list

  // Actions for AboutMe
  loadAboutMe: (persistedData: AboutMeData) => void;
  updateAboutMeWorkingCopy: (updatedData: Partial<AboutMeData>) => void;
  revertAboutMe: () => void;
  markAboutMePersisted: (newPersistedData: AboutMeData) => void;
  applyAboutMeSuggestion: (suggestionData: Partial<AboutMeData>) => void;

  // Actions for Experience
  loadExperience: (persistedData: ExperienceItem[]) => void;
  addExperienceItemWorkingCopy: (
    newItem: Omit<ExperienceItem, "id" | "order">
  ) => void;
  updateExperienceItemWorkingCopy: (
    itemId: string,
    updatedFields: Partial<ExperienceItem>
  ) => void;
  deleteExperienceItemWorkingCopy: (itemId: string) => void;
  reorderExperienceItemsWorkingCopy: (reorderedItems: ExperienceItem[]) => void; // For drag-and-drop later
  revertExperience: () => void;
  markExperiencePersisted: (newPersistedData: ExperienceItem[]) => void;
  applyExperienceItemSuggestion: (
    itemId: string,
    suggestionData: Partial<ExperienceItem>
  ) => void;
  applyExperienceSectionSuggestion: (suggestions: ExperienceItem[]) => void; // For full section rewrite by AI
}

const initialAboutMeState: ProfileSectionState<AboutMeData> = {
  workingCopy: { description: "" },
  persistedSnapshot: { description: "" },
  isDirty: false,
  isLoading: false,
  error: null,
};

const initialExperienceState: ProfileSectionState<ExperienceItem[]> = {
  workingCopy: [],
  persistedSnapshot: [],
  isDirty: false,
  isLoading: false,
  error: null,
};

export const useProfileStore = create<ProfileStoreState>((set, get) => ({
  aboutMe: initialAboutMeState,
  experience: initialExperienceState,

  // AboutMe Actions
  loadAboutMe: (persistedData) =>
    set((state) => ({
      aboutMe: {
        ...state.aboutMe,
        workingCopy: { ...persistedData },
        persistedSnapshot: { ...persistedData },
        isDirty: false,
        isLoading: false,
      },
    })),
  updateAboutMeWorkingCopy: (updatedData) =>
    set((state) => ({
      aboutMe: {
        ...state.aboutMe,
        workingCopy: {
          ...(state.aboutMe.workingCopy as AboutMeData),
          ...updatedData,
        },
        isDirty: true,
      },
    })),
  revertAboutMe: () =>
    set((state) => ({
      aboutMe: {
        ...state.aboutMe,
        workingCopy: { ...(state.aboutMe.persistedSnapshot as AboutMeData) },
        isDirty: false,
      },
    })),
  markAboutMePersisted: (newPersistedData) =>
    set((state) => ({
      aboutMe: {
        ...state.aboutMe,
        persistedSnapshot: { ...newPersistedData },
        workingCopy: { ...newPersistedData }, // Sync working copy after save
        isDirty: false,
        isLoading: false,
      },
    })),
  applyAboutMeSuggestion: (suggestionData) =>
    set((state) => ({
      aboutMe: {
        ...state.aboutMe,
        workingCopy: {
          ...(state.aboutMe.workingCopy as AboutMeData),
          ...suggestionData,
        },
        isDirty: true, // Mark as dirty for user to save
      },
    })),

  // Experience Actions
  loadExperience: (persistedData) =>
    set((state) => ({
      experience: {
        ...state.experience,
        workingCopy: [...persistedData],
        persistedSnapshot: [...persistedData],
        isDirty: false,
        isLoading: false,
      },
    })),
  addExperienceItemWorkingCopy: (newItemData) =>
    set((state) => {
      const newId = `temp-${Date.now()}`; // Temporary ID for client-side
      const newOrder = (state.experience.workingCopy as ExperienceItem[])
        .length;
      const newItem: ExperienceItem = {
        ...newItemData,
        id: newId,
        order: newOrder,
        description: newItemData.description || "",
      };
      return {
        experience: {
          ...state.experience,
          workingCopy: [
            ...(state.experience.workingCopy as ExperienceItem[]),
            newItem,
          ],
          isDirty: true,
        },
      };
    }),
  updateExperienceItemWorkingCopy: (itemId, updatedFields) =>
    set((state) => ({
      experience: {
        ...state.experience,
        workingCopy: (state.experience.workingCopy as ExperienceItem[]).map(
          (item) => (item.id === itemId ? { ...item, ...updatedFields } : item)
        ),
        isDirty: true,
      },
    })),
  deleteExperienceItemWorkingCopy: (itemId) =>
    set((state) => ({
      experience: {
        ...state.experience,
        workingCopy: (state.experience.workingCopy as ExperienceItem[]).filter(
          (item) => item.id !== itemId
        ),
        isDirty: true,
      },
    })),
  reorderExperienceItemsWorkingCopy: (
    reorderedItems // Basic reorder, assumes full list is passed
  ) =>
    set((state) => ({
      experience: {
        ...state.experience,
        workingCopy: reorderedItems.map((item, index) => ({
          ...item,
          order: index,
        })),
        isDirty: true,
      },
    })),
  revertExperience: () =>
    set((state) => ({
      experience: {
        ...state.experience,
        workingCopy: [
          ...(state.experience.persistedSnapshot as ExperienceItem[]),
        ],
        isDirty: false,
      },
    })),
  markExperiencePersisted: (newPersistedData) =>
    set((state) => ({
      experience: {
        ...state.experience,
        persistedSnapshot: [...newPersistedData],
        workingCopy: [...newPersistedData], // Sync working copy
        isDirty: false,
        isLoading: false,
      },
    })),
  applyExperienceItemSuggestion: (itemId, suggestionData) =>
    set((state) => ({
      experience: {
        ...state.experience,
        workingCopy: (state.experience.workingCopy as ExperienceItem[]).map(
          (item) => (item.id === itemId ? { ...item, ...suggestionData } : item)
        ),
        isDirty: true,
      },
    })),
  applyExperienceSectionSuggestion: (
    suggestions // AI suggests a full rewrite of the section
  ) =>
    set((state) => ({
      experience: {
        ...state.experience,
        // This assumes suggestions are complete items. Might need more sophisticated merging.
        workingCopy: suggestions.map((item, index) => ({
          ...item,
          order: index,
        })),
        isDirty: true,
      },
    })),
}));

// Example of how to use the store:
// const { aboutMe, loadAboutMe, updateAboutMeWorkingCopy } = useProfileStore();
// const { experience, loadExperience, addExperienceItemWorkingCopy } = useProfileStore();
