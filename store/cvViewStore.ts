import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist } from "zustand/middleware";

type CvGenerationStatus = "generating" | "ready" | "error";

interface CvViewStoreState {
  openCvIds: string[];
  focusedCvId: string | null;
  cvGenerationStatus: Record<string, CvGenerationStatus>;
  openCvTab: (cvId: string) => void;
  closeCvTab: (cvId: string) => void;
  setFocusedCvId: (cvId: string) => void;
  setCvStatus: (cvId: string, status: CvGenerationStatus) => void;
  clearAllTabs: () => void;
}

export const useCvViewStore = create<CvViewStoreState>()(
  persist(
    immer((set) => ({
      openCvIds: [],
      focusedCvId: null,
      cvGenerationStatus: {},
      openCvTab: (cvId) =>
        set((state) => {
          if (!state.openCvIds.includes(cvId)) {
            state.openCvIds.push(cvId);
          }
          state.focusedCvId = cvId;
        }),
      closeCvTab: (cvId) =>
        set((state) => {
          state.openCvIds = state.openCvIds.filter((id) => id !== cvId);
          if (state.focusedCvId === cvId) {
            state.focusedCvId =
              state.openCvIds[state.openCvIds.length - 1] || null;
          }
          delete state.cvGenerationStatus[cvId];
        }),
      setFocusedCvId: (cvId) =>
        set((state) => {
          state.focusedCvId = cvId;
        }),
      setCvStatus: (cvId, status) =>
        set((state) => {
          state.cvGenerationStatus[cvId] = status;
        }),
      clearAllTabs: () =>
        set((state) => {
          state.openCvIds = [];
          state.focusedCvId = null;
          state.cvGenerationStatus = {};
        }),
    })),
    {
      name: "cv-view-storage",
    }
  )
);
