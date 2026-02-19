"use client";

import React, {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
} from "react";
import { v4 as uuidv4 } from "uuid";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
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
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore, selectTodos } from "@/store/chatStore";
import { useContextWarning } from "@/hooks/useContextWarning";
import { useChatContextStore } from "@/store/chatContextStore";

import { InvokeAgentPayload, ApiSessionSummary } from "@/lib/apiClient";
import { fetcherChatSessions } from "@/lib/swrFetchers";
import logger from "@/lib/logger";

import ChatHeader from "./components/ChatHeader";
import ChatMessages from "./components/ChatMessages";
import ChatInput from "./components/ChatInput";
import ChatStatusBar from "./components/ChatStatusBar";
import HistoryPanel from "./components/HistoryPanel";
import { TodoPanel } from "./components/TodoPanel";
import { useContextGathering } from "@/hooks/useContextGathering";
import { ChatMessage } from "./types/chat.types";
import { useChatStatus } from "@/hooks/useChatStatus";

interface InitialMessage {
  payload: Omit<InvokeAgentPayload, "session_id">;
  file?: File;
}

interface ChatInterfaceProps {
  isVisible: boolean;
  initialMessage?: InitialMessage | null;
  onInitialMessageConsumed?: () => void;
  isHistoryPanelOpen: boolean;
  onHistoryToggle: () => void;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({
  isVisible,
  initialMessage,
  onInitialMessageConsumed,
  isHistoryPanelOpen,
  onHistoryToggle,
}) => {
  const theme = useTheme();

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

  // Get todos directly from store instead of deriving from messages
  const currentTodos = useChatStore(selectTodos(sessionId || ""));

  const [isSummarizing, setIsSummarizing] = useState(false);

  // Extract context groups from messages
  const { contextGroups } = useContextGathering(messages);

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
  const { openSession } = useChatSessionStore();
  const { summarizeSession } = useApiClient();
  const { percentage } = useContextWarning();

  // Read active chat context from Chat Context Store
  const activeContext = useChatContextStore((state) => state.activeContext);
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

  const handleSummarize = useCallback(async () => {
    if (!sessionId) {
      logger.warn("Summarize button clicked without an active session.");
      return;
    }
    setIsSummarizing(true);

    // Create a pending summary message immediately
    const pendingSummaryMessage: ChatMessage = {
      id: uuidv4(),
      role: "SYSTEM" as ChatMessageRole,
      content: "Summarizing conversation...",
      timestamp: new Date().toISOString(),
      agent_type: "summarizer",
      metadata: null,
      status: "pending",
    };
    addMessage(pendingSummaryMessage);

    try {
      logger.debug(
        `[ChatInterface] Summarize initiated for session: ${sessionId}, model: ${activeModel.modelId}`
      );
      const { newSessionId } = await summarizeSession(
        sessionId,
        activeModel.modelId
      );
      openSession(newSessionId);
      showSnackbar(
        "Conversation summarized. Continuing in a new tab.",
        "success"
      );
    } catch (error) {
      logger.error("Summarization failed:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      showSnackbar(`Failed to summarize: ${errorMessage}`, "error");

      // Add an error message to replace the pending one
      const errorChatMessage: ChatMessage = {
        id: uuidv4(),
        role: "SYSTEM" as ChatMessageRole,
        content: `Failed to summarize conversation: ${errorMessage}`,
        timestamp: new Date().toISOString(),
        agent_type: "summarizer",
        metadata: null,
        status: "confirmed",
      };
      addMessage(errorChatMessage);
    } finally {
      setIsSummarizing(false);
    }
  }, [
    sessionId,
    summarizeSession,
    openSession,
    showSnackbar,
    addMessage,
    activeModel.modelId,
  ]);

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

      // Build context: prioritize payload context, fallback to active context from store
      const contextFromStore = activeContext ? activeContext.data : undefined;
      const contextToSend = initialMessage.payload.context || contextFromStore;

      const fullPayload: InvokeAgentPayload = {
        ...initialMessage.payload,
        session_id: sessionId,
        model_group: model_group,
        provider: activeModel.provider,
        context: contextToSend,
      };
      streamAgent(fullPayload, initialMessage.file);

      // Mark context as sent and clear it
      if (activeContext) {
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
    activeContext,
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
        metadata: null,
      };
      addMessage(userMessage);

      if (sessionId) {
        // Build context from active context item
        const context = activeContext ? activeContext.data : undefined;

        const payload: InvokeAgentPayload = {
          target_agent_id: "supervisor",
          session_id: sessionId,
          user_message: messageText,
          model_group: model_group,
          provider: activeModel.provider,
          context: context,
        };
        logger.debug("Streaming agent with existing session", {
          payload,
          hasActiveContext: !!activeContext,
        });
        streamAgent(payload);

        // Mark context as sent and clear it
        if (activeContext) {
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
      activeContext,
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

      // Build context from active context item
      const context = activeContext ? activeContext.data : undefined;

      const payload: InvokeAgentPayload = {
        target_agent_id: "supervisor",
        session_id: sessionId,
        user_message: messageText || `Importing profile from ${file.name}`,
        model_group: model_group,
        provider: activeModel.provider,
        context: context,
      };

      logger.debug("Streaming agent with file", { payload });
      streamAgent(payload, file);

      // Mark context as sent and clear it
      if (activeContext) {
        markContextAsSent();
        logger.debug("Marked chat context as sent and cleared active context");
      }
    },
    [
      user?.sub,
      sessionId,
      model_group,
      activeContext,
      markContextAsSent,
      streamAgent,
      addMessage,
      activeModel.provider,
    ]
  );

  const handleHistoryClose = useCallback(() => {
    if (isHistoryPanelOpen) {
      onHistoryToggle();
    }
  }, [isHistoryPanelOpen, onHistoryToggle]);

  const isAgentProcessing =
    streamState === "connecting" ||
    streamState === "streaming" ||
    streamState === "reconnecting";
  
  const isDisconnected = streamState === "disconnected";
  const isReconnecting = streamState === "reconnecting";
  const chatInputDisabled = useMemo(() => {
    const isNewSession =
      sessionId && uiSessions && !uiSessions.find((s) => s.id === sessionId);
    if (isNewSession) {
      return isAgentProcessing || isSummarizing;
    }
    return isLoadingMessages || isAgentProcessing || isSummarizing;
  }, [
    sessionId,
    uiSessions,
    isLoadingMessages,
    isAgentProcessing,
    isSummarizing,
  ]);

  const chatInputPlaceholder = useMemo(
    () => (sessionId ? "Type your message..." : "Start a new conversation..."),
    [sessionId]
  );

  // Track current agent status from route_to messages
  const { mainStatus, subStatus, isWaitingForUser } = useChatStatus(messages, isAgentProcessing);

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
        backgroundColor: "background.default",
      }}
    >
      <ChatHeader
        onHistoryToggle={onHistoryToggle}
        isSessionLoading={isLoadingMessages}
        isAgentProcessing={isAgentProcessing}
        isConnected={navigator.onLine && !isDisconnected}
        historyPanelOpen={isHistoryPanelOpen}
        onSummarize={handleSummarize}
        isSummarizing={isSummarizing}
        contextPercentage={percentage}
        showBalance={true}
        isReconnecting={isReconnecting}
      />
      {/* TodoPanel positioned between ChatHeader and ChatMessages (Requirements: 1.1, 1.5) */}
      <TodoPanel todos={currentTodos} />
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          minHeight: 0,
        }}
      >
        <ChatMessages
          messages={messages}
          isAgentProcessing={isAgentProcessing}
        />
        {/* Unified status bar shows both agent activity and context */}
        <ChatStatusBar
          statusMessage={mainStatus}
          subStatusMessage={subStatus}
          isVisible={isAgentProcessing}
          isWaitingForUser={isWaitingForUser}
          contextGroups={contextGroups}
        />
      </Box>
      <Box
        sx={{
          p: 1.5,
          borderTop: `1px solid ${theme.palette.divider}`,
          backgroundColor: "background.default",
        }}
      >
        <ChatInput
          onSendMessage={handleSendMessage}
          onStopSending={stopStreaming}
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
      <HistoryPanel isOpen={isHistoryPanelOpen} onClose={handleHistoryClose} />
    </Box>
  );
};

export default ChatInterface;
