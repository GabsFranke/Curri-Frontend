import { create } from "zustand";
import { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";

/**
 * Chat Context Types
 */
export interface ChatContextItem {
  id: string;
  /** `line` is a single line of a CV (its data: type "line", cvId, cvName, lineText). */
  type: "cv" | "job" | "template" | "profile" | "line";
  data: Record<string, unknown>;
  label: string;
  timestamp: number;
}

/** A context item before it is added; the store stamps the time. */
export type ChatContextInput = Omit<ChatContextItem, "timestamp">;

/** A template as chat context (its Add to chat buttons, `addTemplateToContext`). */
export function templateChatItem(template: { id: string; name: string; description?: string }): ChatContextInput {
  return {
    id: `template-${template.id}`,
    type: "template",
    data: {
      templateId: template.id,
      templateName: template.name,
      templateDescription: template.description,
    },
    label: template.name,
  };
}

export interface ChatContextState {
  // Active context item to be sent with next message (single item only)
  activeContext: ChatContextItem | null;

  // Last sent context (for display purposes only)
  lastSentContext: ChatContextItem | null;

  /**
   * A message another part of the app asked the chat to send (Rewrite with
   * Curri on a CV line). The focused chat sends it with the active context.
   */
  pendingMessage: string | null;

  // Actions
  /** Any entity (Add to chat buttons build the item themselves). */
  addToContext: (item: ChatContextInput) => void;
  addCvToContext: (cv: CvMetadata) => void;
  addTemplateToContext: (template: {
    id: string;
    name: string;
    description?: string;
  }) => void;
  addJobToContext: (jobData: {
    jobTitle?: string;
    companyName?: string;
    jobDescription: string;
    jobPostUrl?: string;
  }) => void;
  /** One line of a CV, for the CV workspace's Add to chat on a line. */
  addLineToContext: (line: { cvId: string; cvName: string; lineText: string }) => void;
  clearActiveContext: () => void;
  /** Asks the focused chat to send `text` as the user's next message. */
  requestMessage: (text: string) => void;
  /** Takes the pending message (the chat calls this as it sends it). */
  consumePendingMessage: () => string | null;
  markContextAsSent: () => void;
  reset: () => void;
}

/**
 * Chat Context Management Store
 *
 * Manages a single context item that should be sent with chat messages.
 * Only one context item can be active at a time. Setting a new context
 * replaces the previous one. Context is automatically cleared after being
 * sent to prevent duplicate context in subsequent messages.
 */
export const useChatContextStore = create<ChatContextState>((set, get) => ({
  activeContext: null,
  lastSentContext: null,
  pendingMessage: null,

  addToContext: (item) => {
    // Replace any existing context with this item
    set({ activeContext: { ...item, timestamp: Date.now() } });
  },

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

    // Replace any existing context with this CV context
    set({ activeContext: contextItem });
  },

  addTemplateToContext: (template) => {
    // Replace any existing context with this template context
    set({ activeContext: { ...templateChatItem(template), timestamp: Date.now() } });
  },

  addJobToContext: (jobData) => {
    const contextItem: ChatContextItem = {
      id: `job-${Date.now()}`,
      type: "job",
      data: jobData,
      label: jobData.jobTitle || jobData.companyName || "Job Opportunity",
      timestamp: Date.now(),
    };

    // Replace any existing context with this job context
    set({ activeContext: contextItem });
  },

  addLineToContext: ({ cvId, cvName, lineText }) => {
    set({
      activeContext: {
        id: `line-${cvId}-${Date.now()}`,
        type: "line",
        // `type` tells the agent this is one line, not the whole CV.
        data: { type: "line", cvId, cvName, lineText },
        label: lineText,
        timestamp: Date.now(),
      },
    });
  },

  clearActiveContext: () => {
    set({ activeContext: null });
  },

  requestMessage: (text) => {
    set({ pendingMessage: text });
  },

  consumePendingMessage: () => {
    const { pendingMessage } = get();
    set({ pendingMessage: null });
    return pendingMessage;
  },

  markContextAsSent: () => {
    const { activeContext } = get();

    // Store the last sent context for display
    set({
      lastSentContext: activeContext,
      activeContext: null, // Clear active context after marking as sent
    });
  },

  reset: () => {
    set({
      activeContext: null,
      lastSentContext: null,
      pendingMessage: null,
    });
  },
}));
