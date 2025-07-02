"use client";

import React, { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

import useSWR, { useSWRConfig } from "swr";
import { useChatSessionStore, SessionSummary } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import { useProfileStore } from "@/store/profileStore";
import { useActiveTaskStore } from "@/store/activeTaskStore";
import { usePanelStore } from "@/store/panelStore";
import { useApiClient } from "@/hooks/useApiClient";
import { UserProfileDataForImportDto } from "@/types/agent.types";
import {
  InvokeAgentPayload,
  ApiSessionSummary,
  ApiChatMessage,
  UiAction,
  AgentResponse,
} from "@/lib/apiClient";
import { fetcherChatSessions, fetcherChatMessages } from "@/lib/swrFetchers";
import logger from "@/lib/logger";

import ChatHeader from "./components/ChatHeader";
import ChatMessages from "./components/ChatMessages";
import ChatInput from "./components/ChatInput";
import HistoryPanel from "./components/HistoryPanel";
import { ChatMessage } from "./types/chat.types";

const agentOptions = [
  { id: "agent-orchestrator", name: "General Assistant" },
  { id: "cv-writer", name: "CV Writer" },
  { id: "profile-builder-agent", name: "Profile Builder" },
];

const mapAgentTypeToId = (agentType: string | null | undefined): string => {
  switch (agentType) {
    case "CvWriterAgent":
      return "cv-writer";
    case "ProfileImportAgent":
      return "profile-builder-agent";
    case "AgentOrchestrator":
    default:
      return "agent-orchestrator";
  }
};

const ChatInterface: React.FC = () => {
  const theme = useTheme();
  const { user, isAuthLoading, authError, invokeAgent } = useApiClient();

  const { selectedModelGroup, setSelectedModelGroup } = useUiStore();

  const { currentCvId, currentTemplateId, jobTitleContext, setCurrentCvId } =
    useActiveTaskStore();
  const { applyBulkAgentSuggestions } = useProfileStore();
  const { setHighlightedPanel } = usePanelStore();

  const {
    activeSessionId,
    createNewChatSession,
    setActiveSessionId: setStoreActiveSessionId,
    uiActionToProcess,
    clearUiActionToProcess,
  } = useChatSessionStore();

  const [isHistoryPanelOpen, setIsHistoryPanelOpen] = useState(false);
  const [isAgentProcessing, setIsAgentProcessing] = useState(false);
  const [currentSelectedAgentId, setCurrentSelectedAgentId] = useState<string>(
    agentOptions[0].id
  );
  const [_localError, setLocalError] = useState<string | null>(null);
  const newlyCreatedSessionIdRef = React.useRef<string | null>(null);
  const { mutate: globalMutate } = useSWRConfig();
  const router = useRouter();

  const {
    data: apiSessions,
    error: sessionsSWRError,
    isLoading: isLoadingSessionsSWR,
  } = useSWR<ApiSessionSummary[], Error>(
    user?.sub ? "/api/v1/chat/sessions" : null,
    fetcherChatSessions,
    { revalidateOnFocus: false }
  );

  const uiSessions: SessionSummary[] | undefined = useMemo(() => {
    return apiSessions?.map((s) => ({
      id: s.id,
      titlePreview: s.titlePreview,
      lastActivity: s.lastActivity,
      messageCount: s.messageCount,
      lastAgentType: s.lastAgentType,
    }));
  }, [apiSessions]);

  React.useEffect(() => {
    if (activeSessionId && uiSessions) {
      const currentSession = uiSessions.find((s) => s.id === activeSessionId);
      if (currentSession) {
        const agentId = mapAgentTypeToId(currentSession.lastAgentType);
        setCurrentSelectedAgentId(agentId);
      } else {
        setCurrentSelectedAgentId(agentOptions[0].id);
      }
    } else if (!activeSessionId) {
      setCurrentSelectedAgentId(agentOptions[0].id);
    }
  }, [activeSessionId, uiSessions]);

  // SWR hook for fetching messages for the active session
  const messagesKey = activeSessionId
    ? `/api/v1/chat/sessions/${activeSessionId}`
    : null;
  const {
    data: apiMessages,
    error: _messagesSWRError,
    isLoading: isLoadingMessagesSWR,
  } = useSWR<ApiChatMessage[], Error>(messagesKey, fetcherChatMessages, {
    revalidateOnFocus: false,
  });

  console.log(apiMessages);
  const uiCurrentChatMessages: ChatMessage[] | undefined = useMemo(() => {
    if (!apiMessages) return undefined;
    return apiMessages.map(
      (apiMsg): ChatMessage => ({
        id: apiMsg.id || `msg-${Math.random()}`,
        role: apiMsg.role,
        text:
          typeof apiMsg.content === "string"
            ? apiMsg.content
            : JSON.stringify(apiMsg.content, null, 2),
        timestamp: apiMsg.timestamp,
        agent_type: apiMsg.agent_type,
        metadata: apiMsg.metadata,
        isLoading: false,
      })
    );
  }, [apiMessages]);

  const handleHistoryToggle = () => {
    setIsHistoryPanelOpen(!isHistoryPanelOpen);
  };

  const handleSelectSession = useCallback(
    (sessionId: string) => {
      if (user?.sub) {
        setLocalError(null);
        setStoreActiveSessionId(sessionId); // This will trigger SWR for messages via messagesKey change
      }
    },
    [user, setStoreActiveSessionId]
  );

  const handleCreateNewChat = useCallback(async () => {
    if (user?.sub) {
      setLocalError(null);
      try {
        newlyCreatedSessionIdRef.current = await createNewChatSession();
      } catch (error) {
        logger.error("Failed to create new chat session:", error);
        setLocalError("Failed to start a new chat. Please try again.");
      }
    }
  }, [user, createNewChatSession]);

  const processUiAction = useCallback(
    (uiAction: UiAction): boolean => {
      if (!uiAction) return false; // Return a boolean to indicate if we should stop further processing

      logger.debug("Processing UI Action:", uiAction);

      switch (uiAction.type) {
        case "REDIRECT":
          if (uiAction.payload && typeof uiAction.payload.path === "string") {
            if (typeof uiAction.payload.currentCvId === "string") {
              setCurrentCvId(uiAction.payload.currentCvId);
              setHighlightedPanel("cv-lists");
              globalMutate("/api/v1/cvs?page=1&limit=100");
              globalMutate(`/api/v1/cvs/${uiAction.payload.currentCvId}`);
            }
            router.push(uiAction.payload.path);
            return true; // Stop further processing
          }
          break;
        case "SET_AGENT_SELECTOR":
          if (
            uiAction.payload &&
            typeof uiAction.payload.agentId === "string"
          ) {
            setCurrentSelectedAgentId(uiAction.payload.agentId);
          }
          break;
        case "UPDATE_STATE":
          if (
            uiAction.payload &&
            typeof uiAction.payload.profileImportData === "object" &&
            uiAction.payload.profileImportData !== null
          ) {
            applyBulkAgentSuggestions(
              uiAction.payload.profileImportData as UserProfileDataForImportDto
            );
          }
          break;
        // case 'SHOW_SNACKBAR':
        //     // Future implementation
        //     break;
        default:
          logger.warn("Unknown uiAction type:", uiAction.type);
      }
      return false;
    },
    [
      router,
      setCurrentCvId,
      globalMutate,
      setCurrentSelectedAgentId,
      applyBulkAgentSuggestions,
      setHighlightedPanel,
    ]
  );

  React.useEffect(() => {
    if (uiActionToProcess) {
      processUiAction(uiActionToProcess);
      clearUiActionToProcess();
    }
  }, [uiActionToProcess, processUiAction, clearUiActionToProcess]);

  const handleSendMessage = async (messageText: string) => {
    if (!activeSessionId || !user?.sub) {
      setLocalError("No active chat session or user not found.");
      logger.warn("handleSendMessage: No activeSessionId or user found.");
      return;
    }
    setLocalError(null);
    setIsAgentProcessing(true);

    const payload: InvokeAgentPayload = {
      target_agent_id: currentSelectedAgentId,
      session_id: activeSessionId,
      user_message: messageText,
      selected_model_group: selectedModelGroup,
      context: {
        cvId: currentCvId || undefined,
        templateId: currentTemplateId || undefined,
        jobTitle: jobTitleContext || undefined,
      },
    };

    // We are not using the centralized action here because the session already exists.
    // The logic is similar but acts on an existing session.
    const tempUserMessageId = `optimistic-user-${Date.now()}`;
    const optimisticUserApiMessage: ApiChatMessage = {
      id: tempUserMessageId,
      role: "USER",
      content: messageText,
      timestamp: new Date().toISOString(),
      agent_type: null,
      metadata: null,
    };

    const sessionMessagesKey = `/api/v1/chat/sessions/${activeSessionId}`;
    globalMutate(
      sessionMessagesKey,
      (currentMessages: ApiChatMessage[] = []) => [
        ...currentMessages,
        optimisticUserApiMessage,
      ],
      false
    );

    try {
      const response = await invokeAgent(payload);
      logger.debug("Received response from invokeAgent:", response);
      const agentResponse = response.data as AgentResponse;

      if (agentResponse && agentResponse.agentMessages) {
        if (agentResponse.uiAction) {
          processUiAction(agentResponse.uiAction);
        }
        globalMutate(sessionMessagesKey, agentResponse.agentMessages, true);
      } else {
        // Handle no message content
      }
    } catch (e) {
      // Handle error
      logger.error("Error invoking agent in ChatInterface:", e);
    } finally {
      setIsAgentProcessing(false);
    }
  };

  if (isAuthLoading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        height="100%"
        p={2}
      >
        <CircularProgress sx={{ mr: 2 }} />{" "}
        <Typography>Authenticating...</Typography>
      </Box>
    );
  }
  if (authError) {
    return (
      <Box p={2} color="error.main">
        <Typography>Authentication Error: {authError.message}</Typography>
        <Typography>Please try logging out and back in.</Typography>
      </Box>
    );
  }
  if (!user) {
    return (
      <Box p={2} textAlign="center">
        <Typography>Please log in to use the chat feature.</Typography>
      </Box>
    );
  }

  const activeSessionTitle = uiSessions?.find(
    (s) => s.id === activeSessionId
  )?.titlePreview;

  return (
    <Box
      sx={{
        height: "100%",
        width: "100%",
        display: "flex",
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
      <ChatMessages
        messages={uiCurrentChatMessages || []}
        isAgentProcessing={
          isAgentProcessing &&
          (uiCurrentChatMessages?.length || 0) > 0 &&
          uiCurrentChatMessages![uiCurrentChatMessages!.length - 1].role ===
            "USER"
        }
      />
      {/* TODO: Add a dedicated error display bar here if needed, using messagesSWRError or localError */}
      <ChatInput
        onSendMessage={handleSendMessage}
        isSending={isAgentProcessing}
        disabled={!activeSessionId || isLoadingMessagesSWR}
        placeholder={
          activeSessionId ? "Type your message..." : "Select or start a chat"
        }
        agentOptions={agentOptions}
        selectedAgentId={currentSelectedAgentId}
        onAgentChange={setCurrentSelectedAgentId}
        selectedModelGroup={selectedModelGroup}
        onModelGroupChange={setSelectedModelGroup}
      />
      <HistoryPanel
        isOpen={isHistoryPanelOpen}
        onClose={() => setIsHistoryPanelOpen(false)}
        sessions={uiSessions || []}
        activeSessionId={activeSessionId}
        isLoadingSessions={isLoadingSessionsSWR}
        sessionError={sessionsSWRError?.message || null}
        onSelectSession={handleSelectSession}
        onNewChat={handleCreateNewChat}
      />
    </Box>
  );
};

export default ChatInterface;
