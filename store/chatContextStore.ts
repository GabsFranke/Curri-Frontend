import { create } from "zustand";
import { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";

/**
 * Chat Context Types
 */
export interface ChatContextItem {
  id: string;
  type: "cv" | "job" | "template" | "profile";
  data: Record<string, unknown>;
  label: string;
  timestamp: number;
}

export interface ChatContextState {
  // Pending context items to be sent with next message
  pendingContext: ChatContextItem[];

  // Last sent context (for display purposes only)
  lastSentContext: ChatContextItem | null;

  // Actions
  addCvToContext: (cv: CvMetadata) => void;
  addJobToContext: (jobData: {
    jobTitle?: string;
    companyName?: string;
    jobDescription: string;
    jobPostUrl?: string;
  }) => void;
  removeFromContext: (id: string) => void;
  clearPendingContext: () => void;
  markContextAsSent: () => void;
  reset: () => void;
}

/**
 * Chat Context Management Store
 *
 * Manages context items that should be sent with chat messages.
 * Context is automatically cleared after being sent to prevent
 * duplicate context in subsequent messages.
 */
export const useChatContextStore = create<ChatContextState>((set, get) => ({
  pendingContext: [],
  lastSentContext: null,

  addCvToContext: (cv: CvMetadata) => {
    const contextItem: ChatContextItem = {
      id: `cv-${cv.id}`,
      type: "cv",
      data: {
        cvId: cv.id,
        cvName: cv.cv_name,
        jobTitle: cv.job_title,
        companyName: cv.company_name,
        jobDescription: cv.job_description,
        jobPostUrl: cv.job_post_url,
        templateId: cv.template_id,
        status: cv.status,
      },
      label: cv.cv_name || "Untitled CV",
      timestamp: Date.now(),
    };

    set((state) => ({
      pendingContext: [
        ...state.pendingContext.filter((item) => item.id !== contextItem.id),
        contextItem,
      ],
    }));
  },

  addJobToContext: (jobData) => {
    const contextItem: ChatContextItem = {
      id: `job-${Date.now()}`,
      type: "job",
      data: jobData,
      label: jobData.jobTitle || jobData.companyName || "Job Opportunity",
      timestamp: Date.now(),
    };

    set((state) => ({
      pendingContext: [...state.pendingContext, contextItem],
    }));
  },

  removeFromContext: (id: string) => {
    set((state) => ({
      pendingContext: state.pendingContext.filter((item) => item.id !== id),
    }));
  },

  clearPendingContext: () => {
    set({ pendingContext: [] });
  },

  markContextAsSent: () => {
    const { pendingContext } = get();

    // Store the last sent context for display
    const lastSent = pendingContext.length > 0 ? pendingContext[0] : null;

    set({
      lastSentContext: lastSent,
      pendingContext: [], // Clear pending context after marking as sent
    });
  },

  reset: () => {
    set({
      pendingContext: [],
      lastSentContext: null,
    });
  },
}));
