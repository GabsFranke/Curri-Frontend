import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { devtools } from "zustand/middleware";
import { fetchCvWithTemplate } from "@/lib/apiClient";
import {
  CvMetadata,
  DetailedTemplate,
} from "@/components/features/cv-view/types/cv.types";
import { CvPreviewContentType } from "@/types/cv-content.types";

interface CvEditorState {
  cvId: string | null;
  cvMetadata: CvMetadata | null;
  cvContent: CvPreviewContentType | null;
  template: DetailedTemplate | null;
  isLoading: boolean;
  error: string | null;
}

interface CvEditorActions {
  setCvId: (cvId: string) => void;
  fetchCvData: () => Promise<void>;
  updateCvSection: (
    section: keyof CvPreviewContentType,
    content: unknown
  ) => void;
  reset: () => void;
}

const initialState: CvEditorState = {
  cvId: null,
  cvMetadata: null,
  cvContent: null,
  template: null,
  isLoading: false,
  error: null,
};

export const useCvStore = create<CvEditorState & CvEditorActions>()(
  devtools(
    immer((set, get) => ({
      ...initialState,
      setCvId: (cvId) => {
        set({ cvId });
      },
      fetchCvData: async () => {
        const { cvId } = get();
        if (!cvId) {
          set({ error: "No CV ID provided." });
          return;
        }
        set({ isLoading: true, error: null });
        try {
          const cvWithTemplate = await fetchCvWithTemplate(cvId);
          const { preview_content, template, ...cvMetadata } =
            cvWithTemplate.data;
          set({
            cvContent: preview_content as CvPreviewContentType,
            cvMetadata: cvMetadata as CvMetadata,
            template: template,
            isLoading: false,
          });
        } catch (e) {
          set({
            error: `Failed to fetch CV data: ${e}.`,
            isLoading: false,
          });
        }
      },
      updateCvSection: (section, content) => {
        set((state) => {
          if (state.cvContent) {
            state.cvContent[section] = content as never;
          }
        });
      },
      reset: () => {
        set(initialState);
      },
    })),
    { name: "CvEditorStore" }
  )
);
