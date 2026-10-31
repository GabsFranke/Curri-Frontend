"use client";

import React, {
  useCallback,
  useMemo,
  useEffect,
  useRef,
  useState,
} from "react";
import { v4 as uuidv4 } from "uuid";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

import useSWR from "swr";

import { useApiClient } from "@/hooks/useApiClient";
import { ChatMessageRole } from "@/hooks/useStreamingAgent";
import { useSessionContext } from "./contexts/SessionContext";
import { useChatSessionState } from "@/hooks/useChatSessionState";
import { useUiActionHandler } from "@/hooks/useUiActionHandler";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useChatStore, selectTodos } from "@/store/chatStore";
import { toInvokeContext, useChatContextStore, type ChatContextItem } from "@/store/chatContextStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useContextWarning } from "@/hooks/useContextWarning";
import { useContextWarningState } from "@/hooks/useContextWarningState";

import { InvokeAgentPayload, ApiSessionSummary } from "@/lib/apiClient";
import { fetcherChatSessions } from "@/lib/swrFetchers";
import logger from "@/lib/logger";

import ChatMessages from "./components/ChatMessages";
import ChatInput from "./components/ChatInput";
import ContextWarningBanner from "./components/messages/ContextWarningBanner";
import { ChatMessage } from "./types/chat.types";
import { isRunning } from "./sessionStatus";
import { loadStoppedTurns, saveStoppedTurn } from "./stoppedTurns";
import { useChatStatus } from "@/hooks/useChatStatus";

interface InitialMessage {
  payload: Omit<InvokeAgentPayload, "session_id">;
  file?: File;
  files?: File[];
}

interface ChatInterfaceProps {
  isVisible: boolean;
  initialMessage?: InitialMessage | null;
  onInitialMessageConsumed?: () => void;
}

/** What a message carried, kept on it so the chat says so under the bubble. */
const carriedContext = (items: ChatContextItem[]) =>
  items.length > 0 ? { contextItems: items.map((item) => ({ ...item.data, type: item.type, label: item.label })) } : {};

const ChatInterface: React.FC<ChatInterfaceProps> = ({
  isVisible,
  initialMessage,
  onInitialMessageConsumed,
}) => {
  const { user, isAuthLoading, authError } = useApiClient();

  const {
    sessionId,
    messages,
    streamState,
    isLoadingMessages,
    uiAction: streamingUiAction,
    stopStreaming,
    streamAgent,
    addMessage,
  } = useSessionContext();

  // The session's plan, from the store (TODOS_UPDATED and the fetch below fill it)
  const currentTodos = useChatStore(selectTodos(sessionId || ""));

  // Note: taskContext removed - we now rely solely on CV management store for context
  const {
    model_group,
    fastModelId,
    qualityModelId,
    setModelGroup,
    setFastModel,
    setQualityModel,
  } = useChatSessionState(sessionId);

  // Consolidate model selection logic
  const activeModel = useActiveModel(model_group, fastModelId, qualityModelId);

  const { data: apiSessions } = useSWR(
    user?.sub ? "/api/v1/chat/sessions" : null,
    fetcherChatSessions,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
    }
  );
  const uiSessions: ApiSessionSummary[] | undefined = apiSessions as
    | ApiSessionSummary[]
    | undefined;

  const { processUiAction } = useUiActionHandler(sessionId);
  const dequeueUiAction = useChatStore((state) => state.dequeueUiAction);

  const isProcessingUiActionRef = useRef(false);

  useEffect(() => {
    if (!streamingUiAction || !sessionId || isProcessingUiActionRef.current) {
      return;
    }

    const processAction = async () => {
      isProcessingUiActionRef.current = true;
      
      try {
        await processUiAction(streamingUiAction);
        logger.debug(
          `[ChatInterface] Processed UI action ${streamingUiAction.type} (${streamingUiAction.id})`
        );
      } catch (error) {
        logger.error(
          `[ChatInterface] Error processing UI action ${streamingUiAction.id}:`,
          error
        );
      } finally {
        // Dequeue after processing
        dequeueUiAction(sessionId);
        isProcessingUiActionRef.current = false;
      }
    };

    processAction();
  }, [streamingUiAction, processUiAction, sessionId, dequeueUiAction]);

  const { showSnackbar } = useSnackbar();

  // The items the next message carries (Add to chat)
  const contextItems = useChatContextStore((state) => state.items);
  const markContextAsSent = useChatContextStore(
    (state) => state.markContextAsSent
  );

  // Fetch todos from API on mount/session change to catch any missed updates
  useEffect(() => {
    if (!sessionId) return;

    const fetchTodos = async () => {
      try {
        const { getSessionTodos } = await import("@/lib/api/agent");
        const todos = await getSessionTodos(sessionId);
        
        // Update chat store with fetched todos
        useChatStore.getState().updateTodosFromApi(sessionId, todos);
        
        logger.debug(
          `[ChatInterface] Fetched ${todos.length} todos for session ${sessionId} on mount`
        );
      } catch (error) {
        logger.error(
          `[ChatInterface] Error fetching todos for session ${sessionId}:`,
          error
        );
      }
    };

    fetchTodos();
  }, [sessionId]);

  const initialMessageConsumed = useRef(false);
  useEffect(() => {
    if (
      initialMessage &&
      sessionId &&
      streamState === "idle" &&
      !initialMessageConsumed.current
    ) {
      initialMessageConsumed.current = true;
      logger.debug(
        "[ChatInterface] Executing initial message action for session:",
        sessionId
      );

      // The payload's own context goes when it has one (New CV's tailoring), else the items added to the chat
      const sendsChips = !initialMessage.payload.context;
      const contextToSend = initialMessage.payload.context || toInvokeContext(contextItems);

      // Get selected agent from user settings (for advanced mode)
      const selectedAgent = useUserSettingsStore.getState().selectedAgent;
      const advancedMode = useUserSettingsStore.getState().advancedMode;

      const fullPayload: InvokeAgentPayload = {
        ...initialMessage.payload,
        session_id: sessionId,
        model_group: model_group,
        provider: activeModel.provider || 'openai',
        context: contextToSend,
        // Respect explicit target_agent_id from payload, otherwise use advanced mode selection
        target_agent_id: initialMessage.payload.target_agent_id || 
          (advancedMode && selectedAgent !== "auto" ? selectedAgent : "supervisor"),
      };
      streamAgent(fullPayload, initialMessage.file, initialMessage.files);

      // The chips clear only when they went with the message
      if (sendsChips && contextItems.length > 0) {
        markContextAsSent();
        logger.debug(
          "[ChatInterface] Marked chat context as sent and cleared active context"
        );
      }

      if (onInitialMessageConsumed) {
        onInitialMessageConsumed();
      }
    }
  }, [
    initialMessage,
    sessionId,
    streamState,
    streamAgent,
    onInitialMessageConsumed,
    model_group,
    activeModel.provider,
    contextItems,
    markContextAsSent,
  ]);

  const handleSendMessage = useCallback(
    (messageText: string) => {
      if (!user?.sub) {
        logger.warn("handleSendMessage called without user subscription.");
        return;
      }
      logger.debug("handleSendMessage called", { messageText });

      const userMessage: ChatMessage = {
        id: uuidv4(),
        role: "USER" as ChatMessageRole,
        content: messageText,
        timestamp: new Date().toISOString(),
        agent_type: null,
        metadata: contextItems.length > 0 ? carriedContext(contextItems) : null,
      };
      addMessage(userMessage);

      if (sessionId) {
        // Every item added to the chat goes with the message
        const context = toInvokeContext(contextItems);

        // Get selected agent from session state (persisted per session)
        // This ensures consistent routing throughout the conversation
        const sessionState = useChatStore.getState().sessions[sessionId];
        const sessionAgent = sessionState?.activeAgentId || "auto";
        
        // Map "auto" to "supervisor" for backend
        const targetAgentId = sessionAgent === "auto" ? "supervisor" : sessionAgent;

        const payload: InvokeAgentPayload = {
          target_agent_id: targetAgentId,
          session_id: sessionId,
          user_message: messageText,
          model_group: model_group,
          provider: activeModel.provider || 'openai',
          context: context,
        };
        logger.debug("Streaming agent with existing session", {
          payload,
          sessionAgent,
          targetAgentId,
          contextItemCount: contextItems.length,
        });
        streamAgent(payload);

        // Mark context as sent and clear it
        if (contextItems.length > 0) {
          markContextAsSent();
          logger.debug(
            "Marked chat context as sent and cleared active context"
          );
        }
        return;
      }

      logger.error(
        "handleSendMessage called without a session, which should not happen."
      );
    },
    [
      sessionId,
      user?.sub,
      model_group,
      contextItems,
      markContextAsSent,
      streamAgent,
      addMessage,
      activeModel.provider,
    ]
  );

  const handleSendFile = useCallback(
    (file: File, messageText: string) => {
      if (!user?.sub || !sessionId) {
        logger.warn("handleSendFile called without user or session.");
        return;
      }

      // Create a temporary blob URL for optimistic display
      const tempBlobUrl = URL.createObjectURL(file);

      const userMessage: ChatMessage = {
        id: `optimistic-${uuidv4()}`,
        role: "USER" as ChatMessageRole,
        content: messageText,
        timestamp: new Date().toISOString(),
        agent_type: null,
        metadata: {
          ...carriedContext(contextItems),
          fileName: file.name,
          attachment: {
            type: file.type.startsWith("image/") ? "image" : "pdf",
            filename: file.name,
            mimeType: file.type,
            storageKey: "", // Will be updated when saved to storage
            size: file.size,
            tempUrl: tempBlobUrl, // Temporary URL for optimistic display
          },
        },
      };
      addMessage(userMessage);

      // Every item added to the chat goes with the file
      const context = toInvokeContext(contextItems);

      // Get selected agent from user settings (for advanced mode)
      const selectedAgent = useUserSettingsStore.getState().selectedAgent;
      const advancedMode = useUserSettingsStore.getState().advancedMode;

      const payload: InvokeAgentPayload = {
        // Use advanced mode selection for file uploads (no explicit override)
        target_agent_id: advancedMode && selectedAgent !== "auto" ? selectedAgent : "supervisor",
        session_id: sessionId,
        user_message: messageText || `Importing profile from ${file.name}`,
        model_group: model_group,
        provider: activeModel.provider || 'openai',
        context: context,
      };

      logger.debug("Streaming agent with file", { payload });
      streamAgent(payload, file);

      // Mark context as sent and clear it
      if (contextItems.length > 0) {
        markContextAsSent();
        logger.debug("Marked chat context as sent and cleared active context");
      }
    },
    [
      user?.sub,
      sessionId,
      model_group,
      contextItems,
      markContextAsSent,
      streamAgent,
      addMessage,
      activeModel.provider,
    ]
  );

  // Busy while the stream runs or waits to reconnect: the composer, the meta line and pendingMessage agree.
  const isAgentProcessing = isRunning(streamState);

  // A message requested from elsewhere (Rewrite with Curri on a CV line):
  // the visible chat sends it once Curri is not busy (idle, or after a
  // finished or failed run), with the active context.
  const pendingMessage = useChatContextStore((state) => state.pendingMessage);
  useEffect(() => {
    if (!pendingMessage || !isVisible || !sessionId || isAgentProcessing) return;
    const text = useChatContextStore.getState().consumePendingMessage();
    if (text) handleSendMessage(text);
  }, [pendingMessage, isVisible, sessionId, isAgentProcessing, handleSendMessage]);

  // The input stays open while Curri works (Send turns into Stop); it waits only for an existing chat's messages.
  const chatInputDisabled = useMemo(() => {
    const isNewSession =
      sessionId && uiSessions && !uiSessions.find((s) => s.id === sessionId);
    return isNewSession ? false : isLoadingMessages;
  }, [sessionId, uiSessions, isLoadingMessages]);

  const chatInputPlaceholder = useMemo(
    () => (sessionId ? "Ask Curri to change anything..." : "Start a new conversation..."),
    [sessionId]
  );

  // Track current agent status from route_to messages
  const { mainStatus, subStatus, isWaitingForUser } = useChatStatus(messages, isAgentProcessing);

  // Stop: the run is cancelled, and the turn closes with a note saying what that means (kept in this browser).
  const [stoppedTurns, setStoppedTurns] = useState(() => loadStoppedTurns(sessionId));
  const handleStop = useCallback(async () => {
    const stopped = await stopStreaming();
    if (!stopped || !sessionId) return;
    const turn = messages.filter((message) => message.role === "USER").length;
    if (turn > 0) setStoppedTurns(saveStoppedTurn(sessionId, turn));
  }, [stopStreaming, sessionId, messages]);

  // What went wrong with the stream, apart from Curri's text
  const streamNotice = useChatStore((state) => (sessionId ? state.sessions[sessionId]?.streamNotice : "") || "");

  // The context window warning, over the composer
  const { showWarning, severity, percentage } = useContextWarning();
  const { shouldShow: showContextWarning, dismiss: dismissContextWarning } = useContextWarningState(severity, showWarning);

  if (isAuthLoading)
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        height="100%"
        p={2}
      >
        <CircularProgress sx={{ mr: 2 }} />
        <Typography>Authenticating...</Typography>
      </Box>
    );
  if (authError)
    return (
      <Box p={2} color="error.main">
        <Typography>Authentication Error: {authError.message}</Typography>
        <Typography>Please try logging out and back in.</Typography>
      </Box>
    );
  if (!user)
    return (
      <Box p={2} textAlign="center">
        <Typography>Please log in to use the chat feature.</Typography>
      </Box>
    );

  return (
    <Box
      sx={{
        height: "100%",
        width: "100%",
        display: isVisible ? "flex" : "none",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <ChatMessages
        messages={messages}
        isAgentProcessing={isAgentProcessing}
        todos={currentTodos}
        streamState={streamState}
        status={isAgentProcessing ? subStatus || mainStatus : null}
        isWaitingForUser={isWaitingForUser}
        notice={streamNotice}
        stoppedTurns={stoppedTurns}
        isVisible={isVisible}
        ready={!isLoadingMessages}
      />
      {showContextWarning && (
        <ContextWarningBanner severity={severity} percentage={percentage} onDismiss={dismissContextWarning} />
      )}
      <Box sx={{ px: 2, pt: 1.25, pb: "max(14px, env(safe-area-inset-bottom, 0px))" }}>
        <ChatInput
          sessionId={sessionId || undefined}
          onSendMessage={handleSendMessage}
          onStopSending={() => void handleStop()}
          isSending={isAgentProcessing}
          disabled={chatInputDisabled}
          placeholder={chatInputPlaceholder}
          onSendFile={handleSendFile}
          onError={(message) => showSnackbar(message, "error")}
          selectedModelGroup={model_group}
          onModelGroupChange={setModelGroup}
          selectedFastModelId={fastModelId}
          selectedQualityModelId={qualityModelId}
          onFastModelChange={setFastModel}
          onQualityModelChange={setQualityModel}
        />
      </Box>
    </Box>
  );
};

export default ChatInterface;
