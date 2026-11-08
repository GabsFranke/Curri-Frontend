import { v4 as uuidv4 } from "uuid";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { mutate } from "swr";

import { useChatStore } from "./chatStore";
import { useUserSettingsStore } from "./userSettingsStore";
import type { InvokeAgentPayload, ApiSessionSummary } from "@/lib/apiClient";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import { localAttachments } from "@/components/dashboard/chat/attachments";

interface InitialMessage {
  payload: Omit<InvokeAgentPayload, "session_id">;
  file?: File;
  /** Several attachments (the template design run's example images), sent as the `files` field. */
  files?: File[];
}

interface ChatSessionState {
  focusedSessionId: string | null;
  activeSessionIds: string[];
  initialMessageForSession: { [sessionId: string]: InitialMessage };
  error: string | null;
}

interface ChatSessionActions {
  setFocusedSessionId: (sessionId: string | null) => void;
  openSession: (sessionId: string) => void;
  closeSession: (sessionId: string) => void;
  closeAllSessions: () => void;
  isSessionActive: (sessionId: string) => boolean;
  createSessionWithInitialAction: (
    payload: Omit<InvokeAgentPayload, "session_id">,
    file?: File,
    files?: File[]
  ) => { sessionId: string };
  consumeInitialMessage: (sessionId: string) => void;
  getInitialMessage: (sessionId: string) => InitialMessage | null;
  clearError: () => void;
}

const initialState: ChatSessionState = {
  focusedSessionId: null,
  activeSessionIds: [],
  initialMessageForSession: {},
  error: null,
};

export const useChatSessionStore = create<
  ChatSessionState & ChatSessionActions
>()(
  persist(
    (set, get) => ({
      ...initialState,

      setFocusedSessionId: (sessionId: string | null) => {
        set({ focusedSessionId: sessionId });
      },

      openSession: (sessionId: string) => {
        const { activeSessionIds } = get();
        if (!activeSessionIds.includes(sessionId)) {
          set({
            activeSessionIds: [...activeSessionIds, sessionId],
            focusedSessionId: sessionId,
          });
          // After opening a new session, we should revalidate the sessions list
          // to ensure the new session's metadata is available.
          mutate("/api/v1/chat/sessions");
        } else {
          set({ focusedSessionId: sessionId });
        }
      },

      closeSession: (sessionId: string) => {
        const { activeSessionIds, focusedSessionId } = get();
        const newActiveIds = activeSessionIds.filter((id) => id !== sessionId);

        let newFocusedId: string | null = focusedSessionId;
        if (focusedSessionId === sessionId) {
          if (newActiveIds.length > 0) {
            const currentIndex = activeSessionIds.indexOf(sessionId);
            if (currentIndex > 0) {
              newFocusedId = newActiveIds[currentIndex - 1];
            } else {
              newFocusedId = newActiveIds[0];
            }
          } else {
            newFocusedId = null;
          }
        }

        set({
          activeSessionIds: newActiveIds,
          focusedSessionId: newFocusedId,
        });
      },

      closeAllSessions: () => {
        set({
          activeSessionIds: [],
          focusedSessionId: null,
        });
      },

      isSessionActive: (sessionId: string) => {
        return get().activeSessionIds.includes(sessionId);
      },

      createSessionWithInitialAction: (payload, file, files) => {
        const newSessionId = uuidv4();
        const {
          createNewSession,
          addMessage,
          setFastModel,
          setQualityModel,
          setBestModel,
        } = useChatStore.getState();

        // Get user settings for model IDs
        const { fastModelId, qualityModelId, bestModelId } =
          useUserSettingsStore.getState();

        createNewSession(newSessionId, payload.model_group || "fast");

        // Set model IDs from user settings
        if (fastModelId) {
          setFastModel(newSessionId, fastModelId);
        }
        if (qualityModelId) {
          setQualityModel(newSessionId, qualityModelId);
        }
        if (bestModelId) {
          setBestModel(newSessionId, bestModelId);
        }

        if (payload.user_message) {
          // The files go with the first message: it shows their local previews until the stored message is read.
          const attachments = localAttachments([...(file ? [file] : []), ...(files ?? [])]);
          const optimisticMessage: ChatMessage = {
            id: `optimistic-${newSessionId}`,
            role: "USER",
            content: payload.user_message,
            timestamp: new Date().toISOString(),
            agent_type: null,
            // The context it carries, so the chat says so under the message like it does for a normal send
            metadata:
              payload.context?.items?.length || attachments.length > 0
                ? {
                    ...(payload.context?.items?.length ? { contextItems: payload.context.items } : {}),
                    // The stored message keeps `attachment` (the first) and `attachments` (all); the filename is how the stored copy is matched to this one.
                    ...(attachments.length > 0
                      ? { fileName: attachments[0].filename, attachment: attachments[0], attachments }
                      : {}),
                  }
                : null,
          };
          addMessage(newSessionId, optimisticMessage);
          // Optimistically update the messages for the new session
          mutate(
            `/api/v1/chat/sessions/${newSessionId}/messages`,
            [optimisticMessage],
            { revalidate: false }
          );
        }

        set((state) => ({
          activeSessionIds: [...state.activeSessionIds, newSessionId],
          focusedSessionId: newSessionId,
          initialMessageForSession: {
            ...state.initialMessageForSession,
            [newSessionId]: {
              payload,
              file,
              files,
            },
          },
        }));
        // Optimistically update the sessions list
        mutate(
          "/api/v1/chat/sessions",
          (currentData: ApiSessionSummary[] = []) => {
            const optimisticSession = {
              id: newSessionId,
              titlePreview:
                (payload.user_message || "New Chat").substring(0, 50) + "...",
              lastActivity: new Date().toISOString(),
              messageCount: 1,
            };
            return [optimisticSession, ...currentData];
          },
          { revalidate: false }
        );

        return {
          sessionId: newSessionId,
        };
      },

      consumeInitialMessage: (sessionId) => {
        set((state) => {
          const newMessages = { ...state.initialMessageForSession };
          delete newMessages[sessionId];
          return { initialMessageForSession: newMessages };
        });
      },

      getInitialMessage: (sessionId) => {
        return get().initialMessageForSession[sessionId] || null;
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: "chat-session-storage",
      partialize: (state) => ({
        focusedSessionId: state.focusedSessionId,
        activeSessionIds: state.activeSessionIds,
      }),
      onRehydrateStorage: () => (state) => {
        if (state && state.activeSessionIds.length === 0) {
          state.focusedSessionId = null;
        }
      },
    }
  )
);
