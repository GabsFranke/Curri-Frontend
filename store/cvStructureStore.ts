import { create } from "zustand";
import { devtools } from "zustand/middleware";

// ==================== TYPES ====================

export interface ProfileReference {
  canonical_id: string;
  order: number;
}

export interface ProfileReferences {
  about_me?: { canonical_id: string };
  summary?: { canonical_id: string };
  experience?: ProfileReference[];
  education?: ProfileReference[];
  skills?: { canonical_id: string };
  projects?: ProfileReference[];
  certifications?: ProfileReference[];
  awards?: ProfileReference[];
  publications?: ProfileReference[];
  volunteer_experience?: ProfileReference[];
  languages?: ProfileReference[];
}

export interface ItemVisibility {
  [canonical_id: string]: boolean;
}

export interface FieldVisibility {
  [canonical_id: string]: {
    [field_name: string]: boolean;
  };
}

export interface SectionVisibility {
  [section_type: string]: boolean;
}

export interface ContentOverride {
  [key: string]: unknown;
  metadata: {
    created_by: "agent" | "user";
    created_at: string;
    agent_type?: string;
  };
}

export interface ContentOverrides {
  [canonical_id: string]: ContentOverride;
}

export interface CvStructureState {
  cvId: string | null;
  profileReferences: ProfileReferences | null;
  itemVisibility: ItemVisibility | null;
  fieldVisibility: FieldVisibility | null;
  sectionVisibility: SectionVisibility | null;
  sectionOrder: string[] | null;
  contentOverrides: ContentOverrides | null;
  
  // Loading states
  isLoading: boolean;
  error: string | null;
  
  // Revision counter for triggering refreshes
  structureRevision: number;
}

export interface CvStructureActions {
  // Load structure
  loadStructure: (cvId: string, structure: Partial<CvStructureState>) => void;
  
  // Clear structure
  clearStructure: () => void;
  
  // Update visibility
  updateSectionVisibility: (sectionType: string, visible: boolean) => void;
  updateItemVisibility: (canonicalId: string, visible: boolean) => void;
  updateFieldVisibility: (canonicalId: string, fieldName: string, visible: boolean) => void;
  
  // Update ordering
  updateSectionOrder: (newOrder: string[]) => void;
  updateItemOrder: (sectionType: string, canonicalId: string, newOrder: number) => void;
  
  // Update overrides
  addOverride: (canonicalId: string, override: ContentOverride) => void;
  removeOverride: (canonicalId: string) => void;
  clearOverrides: () => void;
  
  // Loading states
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
}

export type CvStructureStore = CvStructureState & CvStructureActions;

// ==================== INITIAL STATE ====================

const initialState: CvStructureState = {
  cvId: null,
  profileReferences: null,
  itemVisibility: null,
  fieldVisibility: null,
  sectionVisibility: null,
  sectionOrder: null,
  contentOverrides: null,
  isLoading: false,
  error: null,
  structureRevision: 0,
};

// ==================== STORE ====================

export const useCvStructureStore = create<CvStructureStore>()(
  devtools(
    (set) => ({
      ...initialState,

      // Load structure
      loadStructure: (cvId, structure) =>
        set((state) => ({
          ...state,
          cvId,
          profileReferences: structure.profileReferences ?? state.profileReferences,
          itemVisibility: structure.itemVisibility ?? state.itemVisibility,
          fieldVisibility: structure.fieldVisibility ?? state.fieldVisibility,
          sectionVisibility: structure.sectionVisibility ?? state.sectionVisibility,
          sectionOrder: structure.sectionOrder ?? state.sectionOrder,
          contentOverrides: structure.contentOverrides ?? state.contentOverrides,
          isLoading: false,
          error: null,
        })),

      // Clear structure
      clearStructure: () => set(initialState),

      // Update visibility
      updateSectionVisibility: (sectionType, visible) =>
        set((state) => ({
          sectionVisibility: {
            ...state.sectionVisibility,
            [sectionType]: visible,
          },
          structureRevision: state.structureRevision + 1,
        })),

      updateItemVisibility: (canonicalId, visible) =>
        set((state) => ({
          itemVisibility: {
            ...state.itemVisibility,
            [canonicalId]: visible,
          },
          structureRevision: state.structureRevision + 1,
        })),

      updateFieldVisibility: (canonicalId, fieldName, visible) =>
        set((state) => ({
          fieldVisibility: {
            ...state.fieldVisibility,
            [canonicalId]: {
              ...(state.fieldVisibility?.[canonicalId] || {}),
              [fieldName]: visible,
            },
          },
          structureRevision: state.structureRevision + 1,
        })),

      // Update ordering
      updateSectionOrder: (newOrder) =>
        set((state) => ({
          sectionOrder: newOrder,
          structureRevision: state.structureRevision + 1,
        })),

      updateItemOrder: (sectionType, canonicalId, newOrder) =>
        set((state) => {
          const references = state.profileReferences;
          if (!references) return state;

          const sectionRefs = references[sectionType as keyof ProfileReferences];
          if (!Array.isArray(sectionRefs)) return state;

          const updatedRefs = sectionRefs.map((ref) =>
            ref.canonical_id === canonicalId ? { ...ref, order: newOrder } : ref
          );

          return {
            profileReferences: {
              ...references,
              [sectionType]: updatedRefs,
            },
            structureRevision: state.structureRevision + 1,
          };
        }),

      // Update overrides
      addOverride: (canonicalId, override) =>
        set((state) => ({
          contentOverrides: {
            ...state.contentOverrides,
            [canonicalId]: override,
          },
          structureRevision: state.structureRevision + 1,
        })),

      removeOverride: (canonicalId) =>
        set((state) => {
          const { [canonicalId]: removed, ...rest } = state.contentOverrides || {};
          return {
            contentOverrides: rest,
            structureRevision: state.structureRevision + 1,
          };
        }),

      clearOverrides: () =>
        set((state) => ({
          contentOverrides: {},
          structureRevision: state.structureRevision + 1,
        })),

      // Loading states
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
    }),
    {
      name: "cv-structure-store",
    }
  )
);
