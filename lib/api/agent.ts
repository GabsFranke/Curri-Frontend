import { ApiError, axiosInstance } from "./client";
import type { ModelGroup } from "@/lib/modelLevels";
import type { ThinkingLevel } from "@/types/modelConfig";

export type UiActionType =
  | "REDIRECT"
  | "SHOW_SNACKBAR"
  | "UPDATE_STATE"
  | "UPDATE_PROFILE_ITEM"
  | "UPDATE_CV_SECTION"
  | "FOCUS_CV"
  | "TEMPLATE_CREATED"
  | "TEMPLATE_UPDATED"
  | "PROFILE_ITEMS_STAGED"
  | "QUOTA_WARNING"
  | "TODOS_UPDATED";

export interface UiAction {
  id: string;
  type: UiActionType;
  payload?: Record<string, unknown>;
}

export interface AgentResponse {
  sessionId: string;
  agentMessages: ApiChatMessage[];
  status: string;
  suggestionData?: unknown;
  profileImportData?: unknown;
  activeAgent?: "Orchestrator" | "CVWriterAgent";
  uiAction?: UiAction;
}

export interface ActiveContext {
  cvId?: string | null;
  cvName?: string | null;
  templateId?: string | null;
  jobTitle?: string | null;
  companyName?: string | null;
  jobDescription?: string | null;
  jobPostUrl?: string | null;
}

export interface ApiSessionSummary {
  id: string;
  titlePreview: string;
  lastActivity: string;
  messageCount?: number;
  activeContext?: ActiveContext;
  activeContextUpdatedAt?: string;
}

export interface ApiChatMessage {
  id: string;
  role: "USER" | "AGENT" | "SYSTEM" | "ERROR" | "TOOL_RESULT" | "TOOL_CALL";
  content: string | Record<string, unknown>;
  timestamp: string;
  agent_type: string | null;
  metadata:
    | ({
        totalTokens?: number;
        context?: ActiveContext;
        contextChangeEvent?: boolean;
        previousContext?: ActiveContext;
      } & Record<string, unknown>)
    | null;
  elapsed_time?: number | null;
  credits_used?: number | null;
}

export interface InvokeAgentPayloadContext {
  cvId?: string;
  cvName?: string;
  templateId?: string;
  jobTitle?: string;
  companyName?: string;
  jobDescription?: string;
  jobPostUrl?: string;
  /** "line": the context is one line of the CV (`lineText`), not the whole CV. */
  type?: "line";
  lineText?: string;
  /** Every item the user added to the chat; the backend also sets the fields above from it. */
  items?: InvokeAgentContextItem[];
}

/** One chat context item as the backend reads it: its type, its label and its data fields. */
export interface InvokeAgentContextItem extends Record<string, unknown> {
  type: "cv" | "job" | "template" | "profile" | "line";
  label: string;
}

export interface InvokeAgentPayload {
  session_id?: string;
  user_message?: string;
  model_group?: ModelGroup;
  provider?: string;
  /** How hard the model thinks; absent means the model's default. */
  thinking_level?: ThinkingLevel;
  context?: InvokeAgentPayloadContext;
  setActiveAgent?: boolean;
}

/**
 * Starts an agent task. `file` is the chat input's single attachment (the
 * multipart field `file`); `files` are several (the field `files`, one
 * append per file, up to 3).
 */
export const createTask = async (
  payload: InvokeAgentPayload,
  file?: File,
  files?: File[]
): Promise<{ taskId: string }> => {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (key === "context" && value) {
      formData.append(key, JSON.stringify(value));
    } else if (value !== undefined && value !== null) {
      formData.append(key, String(value));
    }
  });

  if (file) {
    formData.append("file", file);
  }
  files?.forEach((attached) => formData.append("files", attached));

  const response = await axiosInstance.post("/api/v1/agent/tasks", formData, {
    withCredentials: true,
  });
  return response.data;
};

/**
 * The server's words when it refused a new run because the chat already has one (another tab or
 * device): a 409 with `{ message: { message, code: "CHAT_RUN_ACTIVE" } }`. Null for any other error.
 */
export function chatRunActiveMessage(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.statusCode !== 409) return null;
  const body = error.errorData.message;
  if (typeof body !== "object" || body === null || body.code !== "CHAT_RUN_ACTIVE") return null;
  return body.message || "Curri is still working on this chat.";
}

export const cancelTask = async (taskId: string): Promise<void> => {
  await axiosInstance.post(
    `/api/v1/agent/tasks/${taskId}/cancel`,
    undefined,
    { withCredentials: true }
  );
};

/**
 * A short-lived ticket (valid 60 s) that opens the task's event stream, in place of
 * the login token, which must not be in a URL.
 */
export const createStreamTicket = async (taskId: string): Promise<string> => {
  const response = await axiosInstance.post<{ ticket: string }>(
    `/api/v1/agent/tasks/${taskId}/stream-ticket`,
    undefined,
    { withCredentials: true }
  );
  return response.data.ticket;
};

export const getUserChatSessions = async (): Promise<ApiSessionSummary[]> => {
  const response = await axiosInstance.get<ApiSessionSummary[]>(
    "/api/v1/chat/sessions"
  );
  return response.data;
};

export const getChatMessagesForSession = async (
  sessionId: string
): Promise<ApiChatMessage[]> => {
  const response = await axiosInstance.get<ApiChatMessage[]>(
    `/api/v1/chat/sessions/${sessionId}`
  );
  return response.data;
};

export const summarizeSessionApi = async (
  sessionId: string,
  activeModelId?: string
): Promise<{ newSessionId: string }> => {
  const response = await axiosInstance.post<{ newSessionId: string }>(
    "/api/v1/agent/tasks/summarize",
    { session_id: sessionId, active_model_id: activeModelId }
  );
  return response.data;
};

export const getLatestSessionIdApi = async (
  sessionId: string
): Promise<{ sessionId: string }> => {
  const response = await axiosInstance.get<{ sessionId: string }>(
    `/api/v1/chat/sessions/${sessionId}/latest`
  );
  return response.data;
};

export interface TodoItem {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  owner: string | null;
  details: string | null;
}

export const getSessionTodos = async (
  sessionId: string
): Promise<TodoItem[]> => {
  // A new chat has no session row until its first message, and the backend
  // answers 404 for it, so a 404 means "no todos yet" rather than an error.
  const response = await axiosInstance.get<TodoItem[]>(
    `/api/v1/chat/sessions/${sessionId}/todos`,
    { validateStatus: (status) => (status >= 200 && status < 300) || status === 404 }
  );
  return response.status === 404 ? [] : response.data;
};

export const getAttachmentUrl = async (storageKey: string): Promise<string> => {
  const response = await axiosInstance.get<{ url: string }>(
    `/api/v1/agent/tasks/attachments`,
    { params: { key: storageKey } }
  );
  return response.data.url;
};

export const seedSessionApi = async (
  targetPercentage: number
): Promise<{ sessionId: string }> => {
  const response = await axiosInstance.post("/api/v1/testing/seed-session", {
    targetPercentage,
  });
  return response.data;
};

// Task reconnection APIs

export interface ActiveTaskInfo {
  taskId: string;
  sessionId: string;
  status: string;
  createdAt: string;
  canReconnect: boolean;
  /** The CV the task's run was started for (its context's cvId), when it names one. */
  cvId?: string | null;
}

export interface TaskStatusInfo {
  status: string;
  canReconnect: boolean;
  sessionId?: string;
}

/**
 * Get active task for a session (for reconnection after page refresh)
 */
export const getActiveTaskForSession = async (
  sessionId: string
): Promise<ActiveTaskInfo | null> => {
  const response = await axiosInstance.get<ActiveTaskInfo | null>(
    `/api/v1/agent/tasks/session/${sessionId}/active`,
    { withCredentials: true }
  );
  return response.data;
};

/**
 * Get task status with reconnection info
 */
export const getTaskStatus = async (
  taskId: string
): Promise<TaskStatusInfo> => {
  const response = await axiosInstance.get<TaskStatusInfo>(
    `/api/v1/agent/tasks/${taskId}/status`,
    { withCredentials: true }
  );
  return response.data;
};
