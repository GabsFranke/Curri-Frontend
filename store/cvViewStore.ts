import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { mutate } from "swr";
import mergeWith from "lodash/mergeWith";

type CvGenerationStatus = "generating" | "ready" | "error";

interface CvViewStoreState {
  openCvIds: string[];
  tabHistory: string[]; // To track the order of focused tabs
  cvGenerationStatus: Record<string, CvGenerationStatus>;
  openCvTab: (cvId: string) => void;
  closeCvTab: (cvId: string) => string | null; // Returns the next CV ID to focus, or null
  setFocusedCvId: (cvId: string) => void;
  setCvStatus: (cvId: string, status: CvGenerationStatus) => void;
  clearAllTabs: () => void;
  optimisticallyUpdateCvData: (
    cvId: string,
    updates: Partial<CvWithTemplate>
  ) => void;
}

export const useCvViewStore = create<CvViewStoreState>()(
  persist(
    immer((set, _get) => ({
      openCvIds: [],
      tabHistory: [],
      cvGenerationStatus: {},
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
        }),
      optimisticallyUpdateCvData: (cvId, updates) => {
        const swrKey = `/api/v1/cvs/${cvId}/view`;

        // Optimistically update SWR without revalidation
        mutate(
          swrKey,
          async (currentData: CvWithTemplate | undefined) => {
            // Customizer to replace arrays instead of merging them index by index.
            const customizer = (objValue: unknown, srcValue: unknown) => {
              if (Array.isArray(objValue)) {
                return srcValue;
              }
            };
            return mergeWith({}, currentData, updates, customizer);
          },
          false
        );
      },
    })),
    {
      name: "cv-view-storage",
      partialize: (state) => ({
        openCvIds: state.openCvIds,
        tabHistory: state.tabHistory,
      }),
    }
  )
);
