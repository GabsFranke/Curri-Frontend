import { create } from "zustand";

type CvGenerationStatus = "generating" | "ready" | "error";

interface CvViewStoreState {
  openCvIds: string[];
  focusedCvId: string | null;
  cvGenerationStatus: Record<string, CvGenerationStatus>;
  openCvTab: (cvId: string) => void;
  closeCvTab: (cvId: string) => void;
  setFocusedCvId: (cvId: string) => void;
  setCvStatus: (cvId: string, status: CvGenerationStatus) => void;
}

export const useCvViewStore = create<CvViewStoreState>((set) => ({
  openCvIds: [],
  focusedCvId: null,
  cvGenerationStatus: {},
  openCvTab: (cvId) =>
    set((state) => {
      if (state.openCvIds.includes(cvId)) {
        return { focusedCvId: cvId };
      }
      return {
        openCvIds: [...state.openCvIds, cvId],
        focusedCvId: cvId,
      };
    }),
  closeCvTab: (cvId) =>
    set((state) => {
      const newOpenCvIds = state.openCvIds.filter((id) => id !== cvId);
      let newFocusedCvId = state.focusedCvId;
      if (state.focusedCvId === cvId) {
        newFocusedCvId = newOpenCvIds[newOpenCvIds.length - 1] || null;
      }
      const newCvGenerationStatus = { ...state.cvGenerationStatus };
      delete newCvGenerationStatus[cvId];

      return {
        openCvIds: newOpenCvIds,
        focusedCvId: newFocusedCvId,
        cvGenerationStatus: newCvGenerationStatus,
      };
    }),
  setFocusedCvId: (cvId) => set({ focusedCvId: cvId }),
  setCvStatus: (cvId, status) =>
    set((state) => ({
      cvGenerationStatus: {
        ...state.cvGenerationStatus,
        [cvId]: status,
      },
    })),
}));
