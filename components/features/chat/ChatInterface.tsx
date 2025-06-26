"use client";

import React, { useState, useCallback, useMemo } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

import useSWR, { useSWRConfig } from "swr";
import { useChatSessionStore, SessionSummary } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import { useActiveTaskStore } from "@/store/activeTaskStore";
import { useApiClient } from "@/hooks/useApiClient";
import {
  InvokeAgentPayload,
  ApiSessionSummary,
  ApiChatMessage,
} from "@/lib/apiClient";
import { fetcherChatSessions, fetcherChatMessages } from "@/lib/swrFetchers";
import logger from "@/lib/logger";

import ChatHeader from "./components/ChatHeader";
import ChatMessages from "./components/ChatMessages";
import ChatInput from "./components/ChatInput";
import HistoryPanel from "./components/HistoryPanel";
import { ChatMessage } from "./types/chat.types";

const mapBackendRoleToFrontendType = (
  backendRole?: string,
  agentType?: string | null
): ChatMessage["type"] => {
  const upperBackendRole = backendRole?.toUpperCase();
  if (upperBackendRole === "TOOL_CALL") return "TOOL_CALL";
  if (upperBackendRole === "TOOL_RESULT") return "TOOL_RESULT";
  switch (upperBackendRole) {
    case "USER":
      return "USER";
    case "AGENT":
      return "AGENT";
    case "ASSISTANT":
      return "AGENT";
    case "SYSTEM":
      return "SYSTEM";
    default:
      logger.warn(
        `Unknown backend role: ${backendRole} (agent_type: ${agentType}), defaulting to AGENT.`
      );
      return "AGENT";
  }
};

const agentOptions = [
  { id: "agent-orchestrator", name: "General Assistant" },
  { id: "cv-writer", name: "CV Writer" },
  { id: "profile-builder-agent", name: "Profile Builder" },
];

const ChatInterface: React.FC = () => {
  const theme = useTheme();
  const { user, isAuthLoading, authError, invokeAgent } = useApiClient();

  const { selectedModelGroup, setSelectedModelGroup } = useUiStore();

  const { currentCvId, currentTemplateId, jobTitleContext } =
    useActiveTaskStore();

  const {
    activeSessionId,
    createNewChatSession,
    setActiveSessionId: setStoreActiveSessionId,
  } = useChatSessionStore();

  const [isHistoryPanelOpen, setIsHistoryPanelOpen] = useState(false);
  const [isAgentProcessing, setIsAgentProcessing] = useState(false);
  const [currentSelectedAgentId, setCurrentSelectedAgentId] = useState<string>(
    agentOptions[0].id
  );
  const [activeAgent, setActiveAgent] = useState<
    "Orchestrator" | "CVWriterAgent"
  >("Orchestrator");
  
  // Update agent selector when active agent changes
  React.useEffect(() => {
    if (activeAgent === "CVWriterAgent") {
      setCurrentSelectedAgentId("cv-writer");
    } else {
      setCurrentSelectedAgentId("agent-orchestrator");
    }
  }, [activeAgent]);
  const [_localError, setLocalError] = useState<string | null>(null);
  const newlyCreatedSessionIdRef = React.useRef<string | null>(null);
  const { mutate: globalMutate } = useSWRConfig();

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
    }));
  }, [apiSessions]);

  // SWR hook for fetching messages for the active session
  const messagesKey = activeSessionId
    ? `/api/v1/chat/sessions/${activeSessionId}`
    : null;
  const {
    data: apiMessages,
    error: _messagesSWRError,
    isLoading: isLoadingMessagesSWR,
    mutate: mutateMessages,
  } = useSWR<ApiChatMessage[], Error>(messagesKey, fetcherChatMessages, {
    revalidateOnFocus: false,
  });

  const uiCurrentChatMessages: ChatMessage[] | undefined = useMemo(() => {
    return apiMessages?.map(
      (apiMsg): ChatMessage => ({
        id: apiMsg.id || `msg-${Math.random()}`,
        type: mapBackendRoleToFrontendType(apiMsg.role, apiMsg.agent_type),
        text: apiMsg.content,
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

  const handleSendMessage = async (messageText: string) => {
    if (!activeSessionId || !user?.sub) {
      setLocalError("No active chat session or user not found.");
      logger.warn("handleSendMessage: No activeSessionId or user found.");
      return;
    }
    setLocalError(null);

    // if (currentSelectedAgentId === "cv-writer" && !currentTemplateId) {
    //   const validationErrorMsg =
    //     "CV Writer Agent requires a template. Please select or create a CV with a template first.";
    //   const validationErrorApiMsg: ApiChatMessage = {
    //     id: `error-validation-${Date.now()}`,
    //     role: "ERROR",
    //     content: validationErrorMsg,
    //     timestamp: new Date().toISOString(),
    //     agent_type: null,
    //     metadata: null,
    //   };
    //   mutateMessages(
    //     (currentApiMessages = []) => [
    //       ...currentApiMessages,
    //       validationErrorApiMsg,
    //     ],
    //     false
    //   );
    //   setLocalError(validationErrorMsg);
    //   return;
    // }

    setIsAgentProcessing(true);
    const tempUserMessageId = `optimistic-user-${Date.now()}-${Math.random()
      .toString(36)
      .substr(2, 9)}`;
    const optimisticUserApiMessage: ApiChatMessage = {
      id: tempUserMessageId,
      role: "USER",
      content: messageText,
      timestamp: new Date().toISOString(),
      agent_type: null,
      metadata: null,
    };

    // Optimistically update messages in SWR cache
    mutateMessages(
      (currentApiMessages = []) => [
        ...currentApiMessages,
        optimisticUserApiMessage,
      ],
      false
    );

    const payload: InvokeAgentPayload = {
      target_agent_id:
        activeAgent === "CVWriterAgent" ? "cv-writer" : currentSelectedAgentId,
      session_id: activeSessionId,
      user_message: messageText,
      selected_model_group: selectedModelGroup,
      currentCvId: currentCvId || undefined,
      currentTemplateId: currentTemplateId || undefined,
      jobTitleContext: jobTitleContext || undefined,
    };

    try {
      const response = await invokeAgent(payload);
      logger.debug("Received response from invokeAgent:", response);

      let messageProcessed = false;
      if (response.data) {
        if (response.data.activeAgent) {
          setActiveAgent(response.data.activeAgent);
        }
        const agentApiMessages: ApiChatMessage[] = [];
        if (
          response.data.agentMessages &&
          Array.isArray(response.data.agentMessages)
        ) {
          response.data.agentMessages.forEach((msg: ApiChatMessage) => {
            if (msg.content && typeof msg.content === "string") {
              agentApiMessages.push({
                id:
                  msg.id ||
                  `agent-${Date.now()}-${Math.random()
                    .toString(36)
                    .substr(2, 9)}`,
                role: msg.role,
                content: msg.content,
                timestamp: new Date(msg.timestamp || Date.now()).toISOString(),
                agent_type: msg.agent_type || null,
                metadata: msg.metadata || null,
              });
            } else {
              logger.warn(
                "Skipping agent message due to missing or invalid content:",
                msg
              );
            }
          });
        }

        if (agentApiMessages.length > 0) {
          mutateMessages((currentCachedMessages = []) => {
            const filteredMessages = currentCachedMessages.filter(
              (m) => m.id !== tempUserMessageId
            );
            return [...filteredMessages, ...agentApiMessages];
          }, true);
          messageProcessed = true;
        }
      }

      if (!messageProcessed) {
        logger.warn(
          "No displayable message content found in agent response.",
          response.data
        );
        const systemMessage: ApiChatMessage = {
          id: `agent-noresponse-${Date.now()}`,
          role: "SYSTEM",
          content:
            "Received an empty or non-displayable response from the agent.",
          timestamp: new Date().toISOString(),
          agent_type: null,
          metadata: null,
        };
        mutateMessages((currentCachedMessages = []) => {
          const filteredMessages = currentCachedMessages.filter(
            (m) => m.id !== tempUserMessageId
          );
          return [...filteredMessages, systemMessage];
        }, false);
      }

      if (activeSessionId === newlyCreatedSessionIdRef.current) {
        await globalMutate("/api/v1/chat/sessions");
        newlyCreatedSessionIdRef.current = null;
      }
    } catch (e: unknown) {
      logger.error("Error invoking agent in ChatInterface:", e);
      let errorMessageText =
        "Sorry, something went wrong while contacting the AI assistant.";

      if (typeof e === "object" && e !== null) {
        const errorObj = e as {
          response?: { data?: { message?: string } };
          message?: string;
        };
        if (
          errorObj.response &&
          typeof errorObj.response === "object" &&
          errorObj.response.data &&
          typeof errorObj.response.data === "object" &&
          typeof errorObj.response.data.message === "string"
        ) {
          errorMessageText = errorObj.response.data.message;
        } else if (typeof errorObj.message === "string") {
          errorMessageText = errorObj.message;
        }
      } else if (e instanceof Error) {
        errorMessageText = e.message;
      }

      const errorApiMessage: ApiChatMessage = {
        id: `error-api-${Date.now()}`,
        role: "ERROR",
        content: errorMessageText,
        timestamp: new Date().toISOString(),
        agent_type: null,
        metadata: null,
      };
      mutateMessages((currentCachedMessages = []) => {
        const filteredMessages = currentCachedMessages.filter(
          (m) => m.id !== tempUserMessageId
        );
        return [...filteredMessages, errorApiMessage];
      }, false);
      setLocalError(errorMessageText);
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
          uiCurrentChatMessages![uiCurrentChatMessages!.length - 1].type ===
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
        agentSelectorDisabled={
          // Allow switching to CV Writer when active agent is CVWriterAgent
          // Otherwise disable after messages exist
          activeAgent === "CVWriterAgent" 
            ? false 
            : (uiCurrentChatMessages ? uiCurrentChatMessages.length > 0 : false)
        }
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
