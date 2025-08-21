"use client";

import React, {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

import useSWR from "swr";

import { useUiStore } from "@/store/uiStore";
import { useProfileStore, SuggestionData } from "@/store/profileStore";
import { useApiClient } from "@/hooks/useApiClient";
import { ChatMessageRole } from "@/hooks/useStreamingAgent";
import { useChatStore } from "@/store/chatStore";
import { useSessionContext } from "./contexts/SessionContext";
import { useTaskContext } from "@/hooks/useTaskContext";
import { useCvData } from "@/hooks/useCvData";

import { CvPreviewContentType } from "@/types/cv-content.types";
import {
  InvokeAgentPayload,
  ApiSessionSummary,
  UiAction,
} from "@/lib/apiClient";
import { fetcherChatSessions, fetcherChatMessages } from "@/lib/swrFetchers";
import logger from "@/lib/logger";

import ChatHeader from "./components/ChatHeader";
import ChatMessages from "./components/ChatMessages";
import ChatInput from "./components/ChatInput";
import HistoryPanel from "./components/HistoryPanel";
import { ChatMessage } from "./types/chat.types";

const agentOptions = [
  { id: "auto", name: "Auto" },
  { id: "cv-writer", name: "CV Writer" },
  { id: "profile-builder", name: "Profile Builder" },
];

const mapAgentTypeToId = (agentType: string | null | undefined): string => {
  switch (agentType) {
    case "CvWriterAgent":
      return "cv-writer";
    case "ProfileBuilderAgent":
      return "profile-builder";
    case "Auto":
      return "auto";
    default:
      return "auto";
  }
};

interface InitialMessage {
  payload: Omit<InvokeAgentPayload, "session_id">;
  file?: File;
}

interface ChatInterfaceProps {
  isVisible: boolean;
  onCreateNewSession?: () => Promise<string | null>;
  initialMessage?: InitialMessage | null;
  onInitialMessageConsumed?: () => void;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({
  isVisible,
  onCreateNewSession,
  initialMessage,
  onInitialMessageConsumed,
}) => {
  const theme = useTheme();

  const { user, isAuthLoading, authError } = useApiClient();
  const { selectedModelGroup, setSelectedModelGroup, showSnackbar } =
    useUiStore();
  const { applyAgentSuggestions, updateProfileItem } = useProfileStore();

  const {
    sessionId,
    streamState,
    uiAction: streamingUiAction,
    stopStreaming,
    streamAgent,
    addMessage,
  } = useSessionContext();

  const { taskContext, isLoading: isTaskContextLoading } = useTaskContext(
    sessionId || null
  );
  const { cvId, jobTitleContext } = taskContext;
  const [activeAgentId, setActiveAgentId] = useState<string>("auto");
  const { updateCvData } = useCvData(cvId);

  const [isHistoryPanelOpen, setIsHistoryPanelOpen] = useState(false);
  const router = useRouter();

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

  useEffect(() => {
    if (sessionId && uiSessions) {
      const currentSession = uiSessions.find((s) => s.id === sessionId);
      if (currentSession) {
        setActiveAgentId(mapAgentTypeToId(currentSession.lastAgentType));
      } else {
        setActiveAgentId(agentOptions[0].id);
      }
    } else if (!sessionId) {
      setActiveAgentId(agentOptions[0].id);
    }
  }, [sessionId, uiSessions]);

  const { data: apiMessages, isLoading: isLoadingMessagesSWR } = useSWR(
    sessionId ? `/api/v1/chat/sessions/${sessionId}` : null,
    fetcherChatMessages,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
      revalidateOnMount: !initialMessage,
    }
  );

  const processUiAction = useCallback(
    (uiAction: UiAction): boolean => {
      if (!uiAction) return false;
      logger.debug("Processing UI Action:", uiAction);
      switch (uiAction.type) {
        case "REDIRECT":
          if (uiAction.payload && typeof uiAction.payload.path === "string") {
            router.push(uiAction.payload.path);
            return true;
          }
          break;
        case "SET_AGENT_SELECTOR":
          if (
            uiAction.payload &&
            typeof uiAction.payload.agentId === "string"
          ) {
            setActiveAgentId(uiAction.payload.agentId);
          }
          break;
        case "SHOW_SNACKBAR":
          if (
            uiAction.payload &&
            typeof uiAction.payload.message === "string"
          ) {
            showSnackbar(
              uiAction.payload.message,
              uiAction.payload.severity as
                | "success"
                | "error"
                | "warning"
                | "info"
            );
          }
          break;
        case "UPDATE_STATE":
          if (uiAction.payload) {
            applyAgentSuggestions(
              uiAction.payload as Record<string, SuggestionData>
            );
          }
          break;
        case "UPDATE_PROFILE_ITEM":
          if (uiAction.payload) {
            updateProfileItem(uiAction.payload);
          }
          break;
        case "UPDATE_CV_SECTION":
          if (
            uiAction.payload &&
            typeof uiAction.payload.section === "string"
          ) {
            updateCvData({
              [uiAction.payload.section as keyof CvPreviewContentType]:
                uiAction.payload.content,
            });
          }
          break;
        default:
          logger.warn("Unknown uiAction type:", uiAction.type);
      }
      return false;
    },
    [
      router,
      setActiveAgentId,
      applyAgentSuggestions,
      updateCvData,
      showSnackbar,
      updateProfileItem,
    ]
  );

  useEffect(() => {
    if (streamingUiAction) {
      processUiAction(streamingUiAction);
    }
  }, [streamingUiAction, processUiAction]);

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

      const fullPayload: InvokeAgentPayload = {
        ...initialMessage.payload,
        session_id: sessionId,
      };
      streamAgent(fullPayload, initialMessage.file);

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
  ]);

  const handleSendMessage = useCallback(
    (messageText: string) => {
      if (!user?.sub) return;

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "USER" as ChatMessageRole,
        content: messageText,
        timestamp: new Date().toISOString(),
        agent_type: null,
        metadata: null,
      };
      addMessage(userMessage);

      if (sessionId) {
        const payload: InvokeAgentPayload = {
          target_agent_id: activeAgentId,
          session_id: sessionId,
          user_message: messageText,
          selected_model_group: selectedModelGroup,
          context: {
            cvId: cvId || undefined,
            jobTitle: jobTitleContext || undefined,
          },
        };
        streamAgent(payload);
        return;
      }

      if (onCreateNewSession) {
        onCreateNewSession().then((newSessionId) => {
          if (newSessionId) {
            const payload: InvokeAgentPayload = {
              target_agent_id: activeAgentId,
              session_id: newSessionId,
              user_message: messageText,
              selected_model_group: selectedModelGroup,
              context: {
                cvId: cvId || undefined,
                jobTitle: jobTitleContext || undefined,
              },
            };
            streamAgent(payload);
          } else {
            logger.error(
              "Failed to create a new session for the first message."
            );
          }
        });
      }
    },
    [
      sessionId,
      user?.sub,
      onCreateNewSession,
      activeAgentId,
      selectedModelGroup,
      cvId,
      jobTitleContext,
      streamAgent,
      addMessage,
    ]
  );

  const handleHistoryToggle = useCallback(
    () => setIsHistoryPanelOpen((prev) => !prev),
    []
  );
  const handleHistoryClose = useCallback(
    () => setIsHistoryPanelOpen(false),
    []
  );

  const handleNewChatFromHistory = useCallback(async () => {
    if (onCreateNewSession) {
      await onCreateNewSession();
    }
  }, [onCreateNewSession]);

  const activeSessionTitle = useMemo(
    () => uiSessions?.find((s) => s.id === sessionId)?.titlePreview,
    [uiSessions, sessionId]
  );
  const isAgentProcessing =
    streamState === "connecting" || streamState === "streaming";
  const chatInputDisabled = useMemo(() => {
    const isNewSession =
      sessionId && uiSessions && !uiSessions.find((s) => s.id === sessionId);
    if (isNewSession) {
      return isAgentProcessing || isTaskContextLoading;
    }
    return isLoadingMessagesSWR || isAgentProcessing || isTaskContextLoading;
  }, [
    sessionId,
    uiSessions,
    isLoadingMessagesSWR,
    isAgentProcessing,
    isTaskContextLoading,
  ]);

  const messages = useMemo(() => {
    const baseMessages = (apiMessages as ChatMessage[]) || [];
    const sessionState = useChatStore.getState().sessions[sessionId || ""];
    const optimisticMessages = sessionState?.messages || [];
    const streamingMessage = sessionState?.streamingMessage;

    const combined = [...baseMessages];
    const apiMessageIds = new Set(baseMessages.map((m) => m.id));

    optimisticMessages.forEach((msg) => {
      if (!apiMessageIds.has(msg.id)) {
        combined.push(msg);
      }
    });

    if (streamingMessage) {
      combined.push({
        id: `streaming-agent-message`,
        role: "AGENT",
        content: streamingMessage,
        timestamp: new Date().toISOString(),
        agent_type: null,
        metadata: null,
      });
    }
    return combined;
  }, [apiMessages, sessionId]);
  const chatInputPlaceholder = useMemo(
    () => (sessionId ? "Type your message..." : "Start a new conversation..."),
    [sessionId]
  );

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

  if (!sessionId) {
    return (
      <Box
        sx={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: theme.palette.background.default,
        }}
      >
        <ChatHeader
          onHistoryToggle={handleHistoryToggle}
          isConnected={navigator.onLine}
          historyPanelOpen={isHistoryPanelOpen}
          isSessionLoading={false}
          isAgentProcessing={false}
        />
        <Box
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            p: 4,
          }}
        >
          <Typography
            variant="h4"
            sx={{ mb: 2, color: theme.palette.text.primary }}
          >
            Welcome to the Chat
          </Typography>
          <Typography
            variant="body1"
            sx={{
              mb: 3,
              color: theme.palette.text.secondary,
              textAlign: "center",
              maxWidth: 450,
            }}
          >
            Start a new conversation by typing your message below, or open a
            previous chat from the history.
          </Typography>
        </Box>
        <ChatInput
          onSendMessage={handleSendMessage}
          onStopSending={stopStreaming}
          isSending={isAgentProcessing}
          disabled={false}
          placeholder={chatInputPlaceholder}
          agentOptions={agentOptions}
          selectedAgentId={activeAgentId}
          onAgentChange={setActiveAgentId}
          selectedModelGroup={selectedModelGroup}
          onModelGroupChange={setSelectedModelGroup}
        />
        <HistoryPanel
          isOpen={isHistoryPanelOpen}
          onClose={handleHistoryClose}
          onNewChat={handleNewChatFromHistory}
        />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        height: "100%",
        width: "100%",
        display: isVisible ? "flex" : "none",
        flexDirection: "column",
        overflow: "hidden",
        backgroundColor: theme.palette.background.default,
      }}
    >
      <ChatHeader
        onHistoryToggle={handleHistoryToggle}
        sessionTitle={activeSessionTitle}
        isSessionLoading={isLoadingMessagesSWR}
        isAgentProcessing={isAgentProcessing}
        isConnected={navigator.onLine}
        historyPanelOpen={isHistoryPanelOpen}
      />
      <ChatMessages messages={messages} isAgentProcessing={isAgentProcessing} />
      <ChatInput
        onSendMessage={handleSendMessage}
        onStopSending={stopStreaming}
        isSending={isAgentProcessing}
        disabled={chatInputDisabled}
        placeholder={chatInputPlaceholder}
        agentOptions={agentOptions}
        selectedAgentId={activeAgentId}
        onAgentChange={setActiveAgentId}
        selectedModelGroup={selectedModelGroup}
        onModelGroupChange={setSelectedModelGroup}
      />
      <HistoryPanel
        isOpen={isHistoryPanelOpen}
        onClose={handleHistoryClose}
        onNewChat={handleNewChatFromHistory}
      />
    </Box>
  );
};

export default ChatInterface;
