import { create } from "zustand";
import { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import type { InvokeAgentContextItem, InvokeAgentPayloadContext } from "@/lib/api/agent";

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

/**
 * The most items one message carries (the backend takes 20 too). When the cap refuses an add (the add* calls
 * return false), the words are `useTranslations("app.chatContext")` then `t("full", { max: MAX_CONTEXT_ITEMS })`.
 */
export const MAX_CONTEXT_ITEMS = 20;

/** What the chat calls each context type, on its chips and under a sent message. */
export const CONTEXT_TYPE_LABELS: Record<ChatContextItem["type"], string> = {
  cv: "CV",
  job: "Job",
  template: "Template",
  profile: "Profile",
  line: "CV line",
};

/**
 * A CV as chat context (its Add to chat buttons, `addCvToContext`). `untitledLabel` names a CV with no name:
 * pass `app.chatContext.untitledCv` in the site language; the default is English.
 */
export function cvChatItem(cv: CvMetadata, untitledLabel = "Untitled CV"): ChatContextInput {
  return {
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
    label: cv.cv_name || untitledLabel,
  };
}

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

/** A short stable key for text, so the same job or line added twice is one item. */
function textKey(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(36);
}

/** The items as the agent's invoke context: each item's data with its type and label. */
export function toInvokeContext(items: ChatContextItem[]): InvokeAgentPayloadContext | undefined {
  if (items.length === 0) return undefined;
  return {
    items: items.map((item): InvokeAgentContextItem => ({ ...item.data, type: item.type, label: item.label })),
  };
}

export interface ChatContextState {
  /** Every item the next message carries, in the order added. */
  items: ChatContextItem[];

  /** The latest item, or null without any (for callers that read one item). */
  activeContext: ChatContextItem | null;

  /** The items the last message carried. */
  lastSentItems: ChatContextItem[];

  /** Page items (`chatId:itemId`) the user took out of a new chat, which the chat does not add again. */
  dismissedPageItems: string[];

  /**
   * A message another part of the app asked the chat to send (Rewrite with
   * Curri on a CV line). The focused chat sends it with the active context.
   */
  pendingMessage: string | null;

  // Actions
  /**
   * Any entity (Add to chat buttons build the item themselves). The same id
   * again replaces it, as the latest item. Returns false, adding nothing,
   * when a new item would go past MAX_CONTEXT_ITEMS; so do the add* calls.
   */
  addToContext: (item: ChatContextInput) => boolean;
  addCvToContext: (cv: CvMetadata, untitledLabel?: string) => boolean;
  addTemplateToContext: (template: {
    id: string;
    name: string;
    description?: string;
  }) => boolean;
  /** `fallbackLabel` names a job with neither title nor company: `app.chatContext.job` in the site language (default English). */
  addJobToContext: (
    jobData: {
      jobTitle?: string;
      companyName?: string;
      jobDescription: string;
      jobPostUrl?: string;
    },
    fallbackLabel?: string
  ) => boolean;
  /** One line of a CV, for the CV workspace's Add to chat on a line. It sits next to its CV, never replacing it. */
  addLineToContext: (line: { cvId: string; cvName: string; lineText: string }) => boolean;
  /** Takes one item out. */
  removeFromContext: (id: string) => void;
  /** Puts `item` where the item `id` is, when that item is in the list (a template replaced by its copy). */
  replaceInContext: (id: string, item: ChatContextInput) => void;
  /** Remembers that the user took a page's item out of a chat. */
  dismissPageItem: (key: string) => void;
  /** Forgets those (New chat). */
  clearDismissedPageItems: () => void;
  /** Takes every item out. */
  clearActiveContext: () => void;
  /** Asks the focused chat to send `text` as the user's next message. */
  requestMessage: (text: string) => void;
  /** Takes the pending message (the chat calls this as it sends it). */
  consumePendingMessage: () => string | null;
  markContextAsSent: () => void;
  reset: () => void;
}

/** The state for a new list: the list and its latest item. */
const withItems = (items: ChatContextItem[]) => ({
  items,
  activeContext: items[items.length - 1] ?? null,
});

/**
 * Chat Context Management Store
 *
 * Holds the items the next chat message carries: several at once (a CV, a
 * line of it, a job...). Adding an item that is already there moves it to
 * the end. The list is cleared once a message carries it.
 */
export const useChatContextStore = create<ChatContextState>((set, get) => {
  const add = (item: ChatContextInput) => {
    const rest = get().items.filter((existing) => existing.id !== item.id);
    if (rest.length >= MAX_CONTEXT_ITEMS) return false;
    const stamped: ChatContextItem = { ...item, timestamp: Date.now() };
    set(withItems([...rest, stamped]));
    return true;
  };

  return {
    items: [],
    activeContext: null,
    lastSentItems: [],
    dismissedPageItems: [],
    pendingMessage: null,

    addToContext: add,

    addCvToContext: (cv: CvMetadata, untitledLabel?: string) => add(cvChatItem(cv, untitledLabel)),

    addTemplateToContext: (template) => {
      return add(templateChatItem(template));
    },

    addJobToContext: (jobData, fallbackLabel = "Job Opportunity") => {
      const key = jobData.jobPostUrl || [jobData.jobTitle, jobData.companyName, jobData.jobDescription].join("|");
      return add({
        id: `job-${textKey(key)}`,
        type: "job",
        data: jobData,
        label: jobData.jobTitle || jobData.companyName || fallbackLabel,
      });
    },

    addLineToContext: ({ cvId, cvName, lineText }) => {
      return add({
        id: `line-${cvId}-${textKey(lineText)}`,
        type: "line",
        // `type` tells the agent this is one line, not the whole CV.
        data: { type: "line", cvId, cvName, lineText },
        label: lineText,
      });
    },

    removeFromContext: (id) => {
      set(withItems(get().items.filter((item) => item.id !== id)));
    },

    replaceInContext: (id, item) => {
      const { items } = get();
      if (!items.some((existing) => existing.id === id)) return;
      const stamped: ChatContextItem = { ...item, timestamp: Date.now() };
      set(
        withItems(
          items
            .filter((existing) => existing.id !== item.id || existing.id === id)
            .map((existing) => (existing.id === id ? stamped : existing))
        )
      );
    },

    dismissPageItem: (key) => set({ dismissedPageItems: [...get().dismissedPageItems, key] }),

    clearDismissedPageItems: () => set({ dismissedPageItems: [] }),

    clearActiveContext: () => {
      set(withItems([]));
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
      set({ lastSentItems: get().items, ...withItems([]) });
    },

    reset: () => {
      set({ ...withItems([]), lastSentItems: [], dismissedPageItems: [], pendingMessage: null });
    },
  };
});
