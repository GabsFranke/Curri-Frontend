import { create } from "zustand";
import {
  CvMetadata,
  CvWithTemplate,
  DetailedTemplate,
} from "@/components/features/cv-view/types/cv.types";

interface CvEditorState {
  cvId: string | null;
  cvMetadata: CvMetadata | null;
  cvContent: Record<string, unknown> | null;
  template: DetailedTemplate | null;
  isLoading: boolean;
  isFinalizing: boolean;
  error: string | null;
  setCvId: (cvId: string) => void;
  setCvData: (data: CvWithTemplate) => void;
  setLoading: (loading: boolean) => void;
  setFinalizing: (finalizing: boolean) => void;
  setError: (error: string | null) => void;
  updateCvContent: (content: Record<string, unknown>) => void;
}

export const useCvStore = create<CvEditorState>((set) => ({
  cvId: null,
  cvMetadata: null,
  cvContent: null,
  template: null,
  isLoading: false,
  isFinalizing: false,
  error: null,
  setCvId: (cvId: string) => set({ cvId }),
  setCvData: (data: CvWithTemplate) =>
    set({
      cvMetadata: data,
      cvContent: data.preview_content,
      template: data.template,
    }),
  setLoading: (loading: boolean) => set({ isLoading: loading }),
  setFinalizing: (finalizing: boolean) => set({ isFinalizing: finalizing }),
  setError: (error: string | null) => set({ error }),
  updateCvContent: (content: Record<string, unknown>) =>
    set((state) => ({
      cvContent: { ...state.cvContent, ...content },
      cvMetadata: state.cvMetadata
        ? {
            ...state.cvMetadata,
            preview_content: {
              ...state.cvMetadata.preview_content,
              ...content,
            },
          }
        : null,
    })),
}));
