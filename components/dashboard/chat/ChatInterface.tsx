"use client";

import React, {
  useCallback,
  useMemo,
  useEffect,
  useRef,
  useState,
} from "react";
import { v4 as uuidv4 } from "uuid";
import { useTranslations } from "next-intl";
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
import { useModelConfig } from "@/hooks/useModelConfig";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useChatStore, selectTodos } from "@/store/chatStore";
import { selectTurnStream } from "@/store/chat/selectors";
import { toInvokeContext, useChatContextStore, type ChatContextItem } from "@/store/chatContextStore";
import { useContextWarning } from "@/hooks/useContextWarning";
import { useContextWarningState } from "@/hooks/useContextWarningState";

import { InvokeAgentPayload, ApiSessionSummary } from "@/lib/apiClient";
import { fetcherChatSessions } from "@/lib/swrFetchers";
import logger from "@/lib/logger";

import ChatMessages from "./components/ChatMessages";
import ChatInput, { type ReturnedInput } from "./components/ChatInput";
import ContextWarningBanner from "./components/messages/ContextWarningBanner";
import { ChatMessage } from "./types/chat.types";
import { isRunning } from "./sessionStatus";
import { loadStoppedTurns, saveStoppedTurn } from "./stoppedTurns";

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
  const t = useTranslations("chat");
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
    bestModelId,
    thinkingLevel,
    setModelGroup,
    setFastModel,
    setQualityModel,
    setBestModel,
    setThinkingLevel,
  } = useChatSessionState(sessionId);

  // Consolidate model selection logic
  const activeModel = useActiveModel(model_group, fastModelId, qualityModelId, bestModelId);

  // The level goes with a message only when the active model lists it; otherwise the model's default applies.
  const { getModelById } = useModelConfig();
  const activeThinking = activeModel.modelId ? getModelById(activeModel.modelId)?.thinking : undefined;
  const thinkingLevelToSend =
    thinkingLevel && activeThinking?.levels.includes(thinkingLevel) ? thinkingLevel : undefined;

  // A model change keeps the level if the new model lists it, else it falls back to that model's default.
  const modelLoaded = !!activeModel.modelId && !!getModelById(activeModel.modelId);
  useEffect(() => {
    if (thinkingLevel && modelLoaded && !activeThinking?.levels.includes(thinkingLevel)) {
      setThinkingLevel(undefined);
    }
  }, [thinkingLevel, modelLoaded, activeThinking, setThinkingLevel]);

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

      const fullPayload: InvokeAgentPayload = {
        ...initialMessage.payload,
        session_id: sessionId,
        model_group: model_group,
        provider: activeModel.provider,
        thinking_level: thinkingLevelToSend,
        context: contextToSend,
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
    thinkingLevelToSend,
    contextItems,
    markContextAsSent,
  ]);

  // A message the server refused (the chat already has a run) goes back to the input, with the chips it carried, and its row leaves the chat.
  const [returned, setReturned] = useState<ReturnedInput | null>(null);
  const takeReturned = useCallback(() => setReturned(null), []);
  const giveBack = useCallback(
    (messageId: string, input: ReturnedInput, sentItems: ChatContextItem[]) => {
      if (!sessionId) return;
      sentItems.forEach((item) => useChatContextStore.getState().addToContext(item));
      const { messages: shown } = useChatStore.getState().getSessionState(sessionId);
      useChatStore.getState().updateSessionState(sessionId, { messages: shown.filter((message) => message.id !== messageId) });
      setReturned(input);
    },
    [sessionId]
  );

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

        const payload: InvokeAgentPayload = {
          session_id: sessionId,
          user_message: messageText,
          model_group: model_group,
          provider: activeModel.provider,
          thinking_level: thinkingLevelToSend,
          context: context,
        };
        logger.debug("Streaming agent with existing session", {
          payload,
          contextItemCount: contextItems.length,
        });
        void streamAgent(payload).then((refused) => {
          if (refused) giveBack(userMessage.id, { text: messageText }, contextItems);
        });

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
      giveBack,
      addMessage,
      activeModel.provider,
      thinkingLevelToSend,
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

      const payload: InvokeAgentPayload = {
        session_id: sessionId,
        user_message: messageText || `Importing profile from ${file.name}`,
        model_group: model_group,
        provider: activeModel.provider,
        thinking_level: thinkingLevelToSend,
        context: context,
      };

      logger.debug("Streaming agent with file", { payload });
      void streamAgent(payload, file).then((refused) => {
        if (refused) giveBack(userMessage.id, { text: messageText, file }, contextItems);
      });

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
      giveBack,
      addMessage,
      activeModel.provider,
      thinkingLevelToSend,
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
    () => (sessionId ? t("interface.askPlaceholder") : t("interface.newConversationPlaceholder")),
    [sessionId, t]
  );

  // Stop: the run is cancelled, and the turn closes with a note saying what that means (kept in this browser).
  const [stoppedTurns, setStoppedTurns] = useState(() => loadStoppedTurns(sessionId));
  const handleStop = useCallback(async () => {
    const stopped = await stopStreaming();
    if (!stopped || !sessionId) return;
    // Read at call time: a dependency on the messages would give the composer a new handler on every streamed frame.
    const turn = useChatStore.getState().getSessionState(sessionId).messages.filter((message) => message.role === "USER").length;
    if (turn > 0) setStoppedTurns(saveStoppedTurn(sessionId, turn));
  }, [stopStreaming, sessionId]);
  const onStopSending = useCallback(() => void handleStop(), [handleStop]);
  const onInputError = useCallback((message: string) => showSnackbar(message, "error"), [showSnackbar]);

  // What went wrong with the stream, apart from Curri's text
  const streamNotice = useChatStore((state) => (sessionId ? state.sessions[sessionId]?.streamNotice : "") || "");

  // The running turn as elements, built from the stream's block events
  const turnStream = useChatStore(selectTurnStream(sessionId || ""));

  // The context window warning, over the composer
  const { showWarning, severity, percentage } = useContextWarning();
  const { shouldShow: showContextWarning, dismiss: dismissContextWarning } = useContextWarningState(severity, showWarning);

  if (isAuthLoading)
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100%",
          p: 2
        }}>
        <CircularProgress sx={{ mr: 2 }} />
        <Typography>{t("interface.authenticating")}</Typography>
      </Box>
    );
  if (authError)
    return (
      <Box
        sx={{
          p: 2,
          color: "error.main"
        }}>
        <Typography>{t("interface.authError", { message: authError.message })}</Typography>
        <Typography>{t("interface.authErrorHint")}</Typography>
      </Box>
    );
  if (!user)
    return (
      <Box
        sx={{
          p: 2,
          textAlign: "center"
        }}>
        <Typography>{t("interface.loginRequired")}</Typography>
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
        turnStream={turnStream}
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
          onSendMessage={handleSendMessage}
          onStopSending={onStopSending}
          isSending={isAgentProcessing}
          disabled={chatInputDisabled}
          placeholder={chatInputPlaceholder}
          onSendFile={handleSendFile}
          returned={returned}
          onReturnedTaken={takeReturned}
          onError={onInputError}
          selectedModelGroup={model_group}
          onModelGroupChange={setModelGroup}
          selectedFastModelId={fastModelId}
          selectedQualityModelId={qualityModelId}
          selectedBestModelId={bestModelId}
          onFastModelChange={setFastModel}
          onQualityModelChange={setQualityModel}
          onBestModelChange={setBestModel}
          selectedThinkingLevel={thinkingLevel}
          onThinkingLevelChange={setThinkingLevel}
        />
      </Box>
    </Box>
  );
};

export default ChatInterface;
