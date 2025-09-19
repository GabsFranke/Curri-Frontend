import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";
import { swrFetcher } from "@/lib/swrFetchers";

type CvGenerationStatus = "generating" | "ready" | "error";

interface CvDataCache {
  [cvId: string]: {
    data: CvWithTemplate | null;
    isLoading: boolean;
    error: Error | null;
  };
}

interface CvViewStoreState {
  openCvIds: string[];
  tabHistory: string[]; // To track the order of focused tabs
  cvGenerationStatus: Record<string, CvGenerationStatus>;
  cvDataCache: CvDataCache;
  openCvTab: (cvId: string) => void;
  closeCvTab: (cvId: string) => string | null; // Returns the next CV ID to focus, or null
  setFocusedCvId: (cvId: string) => void;
  setCvStatus: (cvId: string, status: CvGenerationStatus) => void;
  clearAllTabs: () => void;
  fetchCvData: (cvId: string) => Promise<void>;
}

export const useCvViewStore = create<CvViewStoreState>()(
  persist(
    immer((set, get) => ({
      openCvIds: [],
      tabHistory: [],
      cvGenerationStatus: {},
      cvDataCache: {},
      openCvTab: (cvId) =>
        set((state) => {
          if (!state.openCvIds.includes(cvId)) {
            state.openCvIds.push(cvId);
          }
          // Add to history and move to end if already exists
          state.tabHistory = state.tabHistory.filter((id) => id !== cvId);
          state.tabHistory.push(cvId);
        }),
      closeCvTab: (cvId) => {
        let nextFocusedCvId: string | null = null;

        set((state) => {
          const previousFocusedCvId =
            state.tabHistory[state.tabHistory.length - 1];

          state.openCvIds = state.openCvIds.filter((id) => id !== cvId);
          state.tabHistory = state.tabHistory.filter((id) => id !== cvId);
          delete state.cvGenerationStatus[cvId];
          delete state.cvDataCache[cvId];

          // If the closed CV was the focused one, determine the next CV to focus
          if (previousFocusedCvId === cvId) {
            nextFocusedCvId =
              state.tabHistory[state.tabHistory.length - 1] || null;
          } else {
            // If the closed CV was not the focused one, keep the current focus
            nextFocusedCvId = previousFocusedCvId;
          }
        });

        return nextFocusedCvId;
      },
      setFocusedCvId: (cvId) =>
        set((state) => {
          // Move the focused tab to the end of the history
          state.tabHistory = state.tabHistory.filter((id) => id !== cvId);
          state.tabHistory.push(cvId);
        }),
      setCvStatus: (cvId, status) =>
        set((state) => {
          state.cvGenerationStatus[cvId] = status;
        }),
      clearAllTabs: () =>
        set((state) => {
          state.openCvIds = [];
          state.tabHistory = [];
          state.cvGenerationStatus = {};
          state.cvDataCache = {};
        }),
      fetchCvData: async (cvId: string) => {
        if (get().cvDataCache[cvId]?.isLoading) return;

        set((state) => {
          state.cvDataCache[cvId] = {
            data: state.cvDataCache[cvId]?.data || null,
            isLoading: true,
            error: null,
          };
        });

        try {
          const data = await swrFetcher(`/api/v1/cvs/${cvId}/view`);
          set((state) => {
            state.cvDataCache[cvId] = {
              data: data as CvWithTemplate,
              isLoading: false,
              error: null,
            };
          });
        } catch (error) {
          set((state) => {
            state.cvDataCache[cvId] = {
              data: null,
              isLoading: false,
              error: error as Error,
            };
          });
        }
      },
    })),
    {
      name: "cv-view-storage",
      partialize: (state) => ({
        ...state,
        cvDataCache: {}, // Do not persist cache
      }),
    }
  )
);
