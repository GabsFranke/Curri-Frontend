"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

import useSWR from "swr";
import { useChatSessionStore, SessionSummary } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import { useProfileStore, SuggestionData } from "@/store/profileStore";
import { useActiveTaskStore } from "@/store/activeTaskStore";
import { useCvStore } from "@/store/cv-editor-store";
import { useApiClient } from "@/hooks/useApiClient";
import { useStreamingAgent } from "@/hooks/useStreamingAgent";
import { CvPreviewContentType } from "@/types/cv-content.types";
import {
  InvokeAgentPayload,
  ApiSessionSummary,
  ApiChatMessage,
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
    case "Auto": // Keep this for backward compatibility with old sessions
      return "auto";
    default:
      return "auto";
  }
};

const ChatInterface: React.FC = () => {
  const theme = useTheme();
  const { user, isAuthLoading, authError } = useApiClient();
  const {
    state: streamState,
    streamingMessage: streamedMessageContent,
    messages: streamingMessages,
    uiAction: streamingUiAction,
    stopStreaming,
    streamAgent,
  } = useStreamingAgent();

  const {
    selectedModelGroup,
    setSelectedModelGroup,
    showSnackbar,
    addRecentlyUpdatedItem,
  } = useUiStore();

  const {
    cvId,
    currentCvName,
    currentTemplateId,
    jobTitleContext,
    activeAgentId,
    setActiveAgentId,
  } = useActiveTaskStore();
  const {
    applyAgentSuggestions,
    // AboutMe actions
    addAboutMeHighlight,
    updateAboutMeHighlight,
    removeAboutMeHighlight,
    addAboutMeMetadataField,
    updateAboutMeMetadataField,
    removeAboutMeMetadataField,
    // Experience actions
    addExperienceHighlight,
    updateExperienceHighlight,
    removeExperienceHighlight,
    addExperienceMetadataField,
    updateExperienceMetadataField,
    removeExperienceMetadataField,
    // Education actions
    addEducationHighlight,
    updateEducationHighlight,
    removeEducationHighlight,
    addEducationMetadataField,
    updateEducationMetadataField,
    removeEducationMetadataField,
    // Projects actions
    addProjectsHighlight,
    updateProjectsHighlight,
    removeProjectsHighlight,
    addProjectsMetadataField,
    updateProjectsMetadataField,
    removeProjectsMetadataField,
    // Publications actions
    addPublicationsHighlight,
    updatePublicationsHighlight,
    removePublicationsHighlight,
    addPublicationsMetadataField,
    updatePublicationsMetadataField,
    removePublicationsMetadataField,
    // Awards actions
    addAwardsHighlight,
    updateAwardsHighlight,
    removeAwardsHighlight,
    addAwardsMetadataField,
    updateAwardsMetadataField,
    removeAwardsMetadataField,
    // Volunteer Experience actions
    addVolunteerExperienceHighlight,
    updateVolunteerExperienceHighlight,
    removeVolunteerExperienceHighlight,
    addVolunteerExperienceMetadataField,
    updateVolunteerExperienceMetadataField,
    removeVolunteerExperienceMetadataField,
    // Skills Summary actions
    addSkillsSummaryHighlight,
    updateSkillsSummaryHighlight,
    removeSkillsSummaryHighlight,
    addSkillsSummaryMetadataField,
    updateSkillsSummaryMetadataField,
    removeSkillsSummaryMetadataField,
  } = useProfileStore();
  const { updateCvContent } = useCvStore();

  const {
    activeSessionId,
    createNewChatSession,
    setActiveSessionId: setStoreActiveSessionId,
    addMessage,
  } = useChatSessionStore();

  const [isHistoryPanelOpen, setIsHistoryPanelOpen] = useState(false);
  const [_localError, setLocalError] = useState<string | null>(null);
  const newlyCreatedSessionIdRef = React.useRef<string | null>(null);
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

  useEffect(() => {
    if (activeSessionId && uiSessions) {
      const currentSession = uiSessions.find((s) => s.id === activeSessionId);
      if (currentSession) {
        const agentId = mapAgentTypeToId(currentSession.lastAgentType);
        setActiveAgentId(agentId);
      } else {
        setActiveAgentId(agentOptions[0].id);
      }
    } else if (!activeSessionId) {
      setActiveAgentId(agentOptions[0].id);
    }
  }, [activeSessionId, uiSessions, setActiveAgentId]);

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

  const uiCurrentChatMessages: ChatMessage[] = useMemo(() => {
    if (!apiMessages) return [];
    const messages = apiMessages.map(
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

    // Add streaming messages when actively streaming
    if (
      streamState === "streaming" ||
      streamState === "connecting" ||
      streamState === "error"
    ) {
      // Add individual streaming messages (tool calls, tool results, agent responses)
      const streamingChatMessages: ChatMessage[] = streamingMessages.map(
        (streamMsg, index) => ({
          id: `streaming-${index}-${streamMsg.metadata?.type || "message"}`,
          role: streamMsg.role,
          text: streamMsg.content,
          timestamp: new Date().toISOString(),
          metadata: streamMsg.metadata,
          isLoading: false,
        })
      );

      // Add the ongoing streaming message if there's content (or an error message)
      if (streamedMessageContent) {
        const streamingMsg: ChatMessage = {
          id: "streaming-agent-message",
          role: streamState === "error" ? "ERROR" : "AGENT",
          text: streamedMessageContent,
          timestamp: new Date().toISOString(),
          isLoading: streamState !== "error",
        };
        return [...messages, ...streamingChatMessages, streamingMsg];
      }

      return [...messages, ...streamingChatMessages];
    }

    return messages;
  }, [apiMessages, streamState, streamedMessageContent, streamingMessages]);

  // Type definitions for better type safety
  type OperationType = 'ADD_HIGHLIGHT' | 'UPDATE_HIGHLIGHT' | 'REMOVE_HIGHLIGHT' | 'ADD_METADATA_FIELD' | 'UPDATE_METADATA_FIELD' | 'REMOVE_METADATA_FIELD';
  type SectionKey = 'aboutMe' | 'experience' | 'education' | 'projects' | 'publications' | 'awards' | 'volunteerExperience' | 'skillsSummary';
  
  interface SectionConfig {
    requiresItemId: boolean;
    actions: Record<OperationType, (...args: unknown[]) => void>;
  }
  
  type SectionActionMap = Record<SectionKey, SectionConfig>;

  // Define section action mappings for data-driven operation handling
  const sectionActionMap: SectionActionMap = useMemo(() => ({
    aboutMe: {
      requiresItemId: false,
      actions: {
        ADD_HIGHLIGHT: addAboutMeHighlight as (...args: unknown[]) => void,
        UPDATE_HIGHLIGHT: updateAboutMeHighlight as (...args: unknown[]) => void,
        REMOVE_HIGHLIGHT: removeAboutMeHighlight as (...args: unknown[]) => void,
        ADD_METADATA_FIELD: addAboutMeMetadataField as (...args: unknown[]) => void,
        UPDATE_METADATA_FIELD: updateAboutMeMetadataField as (...args: unknown[]) => void,
        REMOVE_METADATA_FIELD: removeAboutMeMetadataField as (...args: unknown[]) => void,
      },
    },
    experience: {
      requiresItemId: true,
      actions: {
        ADD_HIGHLIGHT: addExperienceHighlight as (...args: unknown[]) => void,
        UPDATE_HIGHLIGHT: updateExperienceHighlight as (...args: unknown[]) => void,
        REMOVE_HIGHLIGHT: removeExperienceHighlight as (...args: unknown[]) => void,
        ADD_METADATA_FIELD: addExperienceMetadataField as (...args: unknown[]) => void,
        UPDATE_METADATA_FIELD: updateExperienceMetadataField as (...args: unknown[]) => void,
        REMOVE_METADATA_FIELD: removeExperienceMetadataField as (...args: unknown[]) => void,
      },
    },
    education: {
      requiresItemId: true,
      actions: {
        ADD_HIGHLIGHT: addEducationHighlight as (...args: unknown[]) => void,
        UPDATE_HIGHLIGHT: updateEducationHighlight as (...args: unknown[]) => void,
        REMOVE_HIGHLIGHT: removeEducationHighlight as (...args: unknown[]) => void,
        ADD_METADATA_FIELD: addEducationMetadataField as (...args: unknown[]) => void,
        UPDATE_METADATA_FIELD: updateEducationMetadataField as (...args: unknown[]) => void,
        REMOVE_METADATA_FIELD: removeEducationMetadataField as (...args: unknown[]) => void,
      },
    },
    projects: {
      requiresItemId: true,
      actions: {
        ADD_HIGHLIGHT: addProjectsHighlight as (...args: unknown[]) => void,
        UPDATE_HIGHLIGHT: updateProjectsHighlight as (...args: unknown[]) => void,
        REMOVE_HIGHLIGHT: removeProjectsHighlight as (...args: unknown[]) => void,
        ADD_METADATA_FIELD: addProjectsMetadataField as (...args: unknown[]) => void,
        UPDATE_METADATA_FIELD: updateProjectsMetadataField as (...args: unknown[]) => void,
        REMOVE_METADATA_FIELD: removeProjectsMetadataField as (...args: unknown[]) => void,
      },
    },
    publications: {
      requiresItemId: true,
      actions: {
        ADD_HIGHLIGHT: addPublicationsHighlight as (...args: unknown[]) => void,
        UPDATE_HIGHLIGHT: updatePublicationsHighlight as (...args: unknown[]) => void,
        REMOVE_HIGHLIGHT: removePublicationsHighlight as (...args: unknown[]) => void,
        ADD_METADATA_FIELD: addPublicationsMetadataField as (...args: unknown[]) => void,
        UPDATE_METADATA_FIELD: updatePublicationsMetadataField as (...args: unknown[]) => void,
        REMOVE_METADATA_FIELD: removePublicationsMetadataField as (...args: unknown[]) => void,
      },
    },
    awards: {
      requiresItemId: true,
      actions: {
        ADD_HIGHLIGHT: addAwardsHighlight as (...args: unknown[]) => void,
        UPDATE_HIGHLIGHT: updateAwardsHighlight as (...args: unknown[]) => void,
        REMOVE_HIGHLIGHT: removeAwardsHighlight as (...args: unknown[]) => void,
        ADD_METADATA_FIELD: addAwardsMetadataField as (...args: unknown[]) => void,
        UPDATE_METADATA_FIELD: updateAwardsMetadataField as (...args: unknown[]) => void,
        REMOVE_METADATA_FIELD: removeAwardsMetadataField as (...args: unknown[]) => void,
      },
    },
    volunteerExperience: {
      requiresItemId: true,
      actions: {
        ADD_HIGHLIGHT: addVolunteerExperienceHighlight as (...args: unknown[]) => void,
        UPDATE_HIGHLIGHT: updateVolunteerExperienceHighlight as (...args: unknown[]) => void,
        REMOVE_HIGHLIGHT: removeVolunteerExperienceHighlight as (...args: unknown[]) => void,
        ADD_METADATA_FIELD: addVolunteerExperienceMetadataField as (...args: unknown[]) => void,
        UPDATE_METADATA_FIELD: updateVolunteerExperienceMetadataField as (...args: unknown[]) => void,
        REMOVE_METADATA_FIELD: removeVolunteerExperienceMetadataField as (...args: unknown[]) => void,
      },
    },
    skillsSummary: {
      requiresItemId: false,
      actions: {
        ADD_HIGHLIGHT: addSkillsSummaryHighlight as (...args: unknown[]) => void,
        UPDATE_HIGHLIGHT: updateSkillsSummaryHighlight as (...args: unknown[]) => void,
        REMOVE_HIGHLIGHT: removeSkillsSummaryHighlight as (...args: unknown[]) => void,
        ADD_METADATA_FIELD: addSkillsSummaryMetadataField as (...args: unknown[]) => void,
        UPDATE_METADATA_FIELD: updateSkillsSummaryMetadataField as (...args: unknown[]) => void,
        REMOVE_METADATA_FIELD: removeSkillsSummaryMetadataField as (...args: unknown[]) => void,
      },
    },
  }), [
    // AboutMe functions
    addAboutMeHighlight, updateAboutMeHighlight, removeAboutMeHighlight,
    addAboutMeMetadataField, updateAboutMeMetadataField, removeAboutMeMetadataField,
    // Experience functions
    addExperienceHighlight, updateExperienceHighlight, removeExperienceHighlight,
    addExperienceMetadataField, updateExperienceMetadataField, removeExperienceMetadataField,
    // Education functions
    addEducationHighlight, updateEducationHighlight, removeEducationHighlight,
    addEducationMetadataField, updateEducationMetadataField, removeEducationMetadataField,
    // Projects functions
    addProjectsHighlight, updateProjectsHighlight, removeProjectsHighlight,
    addProjectsMetadataField, updateProjectsMetadataField, removeProjectsMetadataField,
    // Publications functions
    addPublicationsHighlight, updatePublicationsHighlight, removePublicationsHighlight,
    addPublicationsMetadataField, updatePublicationsMetadataField, removePublicationsMetadataField,
    // Awards functions
    addAwardsHighlight, updateAwardsHighlight, removeAwardsHighlight,
    addAwardsMetadataField, updateAwardsMetadataField, removeAwardsMetadataField,
    // Volunteer Experience functions
    addVolunteerExperienceHighlight, updateVolunteerExperienceHighlight, removeVolunteerExperienceHighlight,
    addVolunteerExperienceMetadataField, updateVolunteerExperienceMetadataField, removeVolunteerExperienceMetadataField,
    // Skills Summary functions
    addSkillsSummaryHighlight, updateSkillsSummaryHighlight, removeSkillsSummaryHighlight,
    addSkillsSummaryMetadataField, updateSkillsSummaryMetadataField, removeSkillsSummaryMetadataField,
  ]);

  // Operation validators for type checking
  const operationValidators = useMemo(() => ({
    ADD_HIGHLIGHT: (data: Record<string, unknown>) => 
      typeof data.highlight === "string",
    UPDATE_HIGHLIGHT: (data: Record<string, unknown>) => 
      typeof data.highlightIndex === "number" && typeof data.newHighlight === "string",
    REMOVE_HIGHLIGHT: (data: Record<string, unknown>) => 
      typeof data.highlightIndex === "number",
    ADD_METADATA_FIELD: (data: Record<string, unknown>) => 
      typeof data.field === "string" && data.value !== undefined,
    UPDATE_METADATA_FIELD: (data: Record<string, unknown>) => 
      typeof data.field === "string" && data.value !== undefined,
    REMOVE_METADATA_FIELD: (data: Record<string, unknown>) => 
      typeof data.field === "string",
  }), []);

  // Helper function to build arguments based on operation type
  const buildActionArguments = (
    operation: string,
    operationData: Record<string, unknown>,
    itemId?: string
  ) => {
    const args: unknown[] = [];
    
    // Add itemId as first argument if required
    if (itemId) {
      args.push(itemId);
    }

    // Add operation-specific arguments
    switch (operation) {
      case "ADD_HIGHLIGHT":
        args.push(operationData.highlight);
        break;
      case "UPDATE_HIGHLIGHT":
        args.push(operationData.highlightIndex, operationData.newHighlight);
        break;
      case "REMOVE_HIGHLIGHT":
        args.push(operationData.highlightIndex);
        break;
      case "ADD_METADATA_FIELD":
      case "UPDATE_METADATA_FIELD":
        args.push(operationData.field, operationData.value);
        break;
      case "REMOVE_METADATA_FIELD":
        args.push(operationData.field);
        break;
    }
    
    return args;
  };

  // Helper function to determine update type from operation
  const getUpdateType = (operation: string): string => {
    return operation.includes("HIGHLIGHT") ? "highlight" : "metadata";
  };

  const handleProfileItemUpdate = useCallback(
    (payload: Record<string, unknown>) => {
      for (const sectionKey in payload) {
        if (Object.prototype.hasOwnProperty.call(payload, sectionKey)) {
          const sectionData = payload[sectionKey] as Record<string, unknown>;
          const { operation, itemId, ...operationData } = sectionData;

          if (typeof operation !== "string") {
            logger.warn(
              `Invalid operation data for section ${sectionKey}:`,
              sectionData
            );
            continue;
          }

          try {
            // Type-safe section key checking
            if (!(sectionKey in sectionActionMap)) {
              logger.warn(`Unknown section: ${sectionKey}`);
              continue;
            }

            // Get section configuration with type safety
            const sectionConfig = sectionActionMap[sectionKey as SectionKey];

            // Type-safe operation checking
            if (!(operation as OperationType in sectionConfig.actions)) {
              logger.warn(`Unknown operation: ${operation} for section: ${sectionKey}`);
              continue;
            }

            // Get action function with type safety
            const actionFunction = sectionConfig.actions[operation as OperationType];

            // Validate operation data with type safety
            if (!(operation as OperationType in operationValidators)) {
              logger.warn(`No validator for operation: ${operation}`);
              continue;
            }

            const validator = operationValidators[operation as OperationType];
            if (!validator(operationData)) {
              logger.warn(
                `Invalid operation data for ${operation} in section ${sectionKey}:`,
                operationData
              );
              continue;
            }

            // Validate itemId requirement
            if (sectionConfig.requiresItemId && typeof itemId !== "string") {
              logger.warn(
                `ItemId is required for operation ${operation} in section ${sectionKey}`
              );
              continue;
            }

            // Execute the action
            const actionArgs = buildActionArguments(
              operation, 
              operationData, 
              sectionConfig.requiresItemId ? itemId as string : undefined
            );
            actionFunction(...actionArgs);

            // Update recently updated items
            const updateType = getUpdateType(operation) as "highlight" | "metadata";
            const updateItem: {
              sectionKey: string;
              updateType: "highlight" | "metadata";
              itemId?: string;
            } = {
              sectionKey,
              updateType,
            };
            if (sectionConfig.requiresItemId) {
              updateItem.itemId = itemId as string;
            }
            addRecentlyUpdatedItem(updateItem);

          } catch (error) {
            logger.error(
              `Error processing ${operation} for section ${sectionKey}:`,
              error
            );
          }
        }
      }
    },
    [
      sectionActionMap,
      operationValidators,
      addRecentlyUpdatedItem,
    ]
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
            handleProfileItemUpdate(uiAction.payload);
          }
          break;
        case "UPDATE_CV_SECTION":
          if (
            uiAction.payload &&
            typeof uiAction.payload.section === "string"
          ) {
            updateCvContent({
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
      updateCvContent,
      showSnackbar,
      handleProfileItemUpdate,
    ]
  );

  // Effect to handle UI actions that come from the streaming hook
  useEffect(() => {
    if (streamingUiAction) {
      processUiAction(streamingUiAction);
    }
  }, [streamingUiAction, processUiAction]);

  // Effect to refetch messages once streaming is complete
  useEffect(() => {
    if (streamState === "closed") {
      mutateMessages();
    }
  }, [streamState, mutateMessages]);

  const handleSendMessage = async (messageText: string) => {
    if (!activeSessionId || !user?.sub) {
      setLocalError("No active chat session or user not found.");
      return;
    }
    setLocalError(null);

    const optimisticUserMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "USER",
      text: messageText,
      timestamp: new Date().toISOString(),
    };
    addMessage(activeSessionId, optimisticUserMessage);

    const payload: InvokeAgentPayload = {
      target_agent_id: activeAgentId,
      session_id: activeSessionId,
      user_message: messageText,
      selected_model_group: selectedModelGroup,
      context: {
        cvId: cvId || undefined,
        currentCvName: currentCvName || undefined,
        templateId: currentTemplateId || undefined,
        jobTitle: jobTitleContext || undefined,
      },
    };

    streamAgent(payload);
  };

  const handleHistoryToggle = () => setIsHistoryPanelOpen(!isHistoryPanelOpen);
  const handleSelectSession = (sessionId: string) => {
    if (user?.sub) {
      setLocalError(null);
      setStoreActiveSessionId(sessionId);
    }
  };
  const handleCreateNewChat = async () => {
    if (user?.sub) {
      setLocalError(null);
      try {
        newlyCreatedSessionIdRef.current = await createNewChatSession();
      } catch (error) {
        logger.error("Failed to create new chat session:", error);
        setLocalError("Failed to start a new chat. Please try again.");
      }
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
        <CircularProgress sx={{ mr: 2 }} />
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
  const isAgentProcessing =
    streamState === "connecting" || streamState === "streaming";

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
        messages={uiCurrentChatMessages}
        isAgentProcessing={isAgentProcessing}
      />
      <ChatInput
        onSendMessage={handleSendMessage}
        onStopSending={stopStreaming}
        isSending={isAgentProcessing}
        disabled={!activeSessionId || isLoadingMessagesSWR || isAgentProcessing}
        placeholder={
          activeSessionId ? "Type your message..." : "Select or start a chat"
        }
        agentOptions={agentOptions}
        selectedAgentId={activeAgentId}
        onAgentChange={setActiveAgentId}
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
