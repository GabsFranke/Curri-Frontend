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

          // Call the appropriate function based on operation type
          try {
            switch (operation) {
              case "ADD_HIGHLIGHT":
                if (typeof operationData.highlight === "string") {
                  switch (sectionKey) {
                    case "aboutMe":
                      addAboutMeHighlight(operationData.highlight);
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "highlight",
                      });
                      break;
                    case "experience":
                      if (typeof itemId === "string") {
                        addExperienceHighlight(itemId, operationData.highlight);
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "education":
                      if (typeof itemId === "string") {
                        addEducationHighlight(itemId, operationData.highlight);
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "projects":
                      if (typeof itemId === "string") {
                        addProjectsHighlight(itemId, operationData.highlight);
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "publications":
                      if (typeof itemId === "string") {
                        addPublicationsHighlight(
                          itemId,
                          operationData.highlight
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "awards":
                      if (typeof itemId === "string") {
                        addAwardsHighlight(itemId, operationData.highlight);
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "volunteerExperience":
                      if (typeof itemId === "string") {
                        addVolunteerExperienceHighlight(
                          itemId,
                          operationData.highlight
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "skillsSummary":
                      addSkillsSummaryHighlight(operationData.highlight);
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "highlight",
                      });
                      break;
                    default:
                      logger.warn(
                        `Unknown section for ADD_HIGHLIGHT: ${sectionKey}`
                      );
                  }
                }
                break;

              case "UPDATE_HIGHLIGHT":
                if (
                  typeof operationData.highlightIndex === "number" &&
                  typeof operationData.newHighlight === "string"
                ) {
                  switch (sectionKey) {
                    case "aboutMe":
                      updateAboutMeHighlight(
                        operationData.highlightIndex,
                        operationData.newHighlight
                      );
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "highlight",
                      });
                      break;
                    case "experience":
                      if (typeof itemId === "string") {
                        updateExperienceHighlight(
                          itemId,
                          operationData.highlightIndex,
                          operationData.newHighlight
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "education":
                      if (typeof itemId === "string") {
                        updateEducationHighlight(
                          itemId,
                          operationData.highlightIndex,
                          operationData.newHighlight
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "projects":
                      if (typeof itemId === "string") {
                        updateProjectsHighlight(
                          itemId,
                          operationData.highlightIndex,
                          operationData.newHighlight
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "publications":
                      if (typeof itemId === "string") {
                        updatePublicationsHighlight(
                          itemId,
                          operationData.highlightIndex,
                          operationData.newHighlight
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "awards":
                      if (typeof itemId === "string") {
                        updateAwardsHighlight(
                          itemId,
                          operationData.highlightIndex,
                          operationData.newHighlight
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "volunteerExperience":
                      if (typeof itemId === "string") {
                        updateVolunteerExperienceHighlight(
                          itemId,
                          operationData.highlightIndex,
                          operationData.newHighlight
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "skillsSummary":
                      updateSkillsSummaryHighlight(
                        operationData.highlightIndex,
                        operationData.newHighlight
                      );
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "highlight",
                      });
                      break;
                    default:
                      logger.warn(
                        `Unknown section for UPDATE_HIGHLIGHT: ${sectionKey}`
                      );
                  }
                }
                break;

              case "UPDATE_METADATA_FIELD":
                if (
                  typeof operationData.field === "string" &&
                  operationData.value !== undefined
                ) {
                  switch (sectionKey) {
                    case "aboutMe":
                      updateAboutMeMetadataField(
                        operationData.field,
                        operationData.value
                      );
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "metadata",
                      });
                      break;
                    case "experience":
                      if (typeof itemId === "string") {
                        updateExperienceMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "education":
                      if (typeof itemId === "string") {
                        updateEducationMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "projects":
                      if (typeof itemId === "string") {
                        updateProjectsMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "publications":
                      if (typeof itemId === "string") {
                        updatePublicationsMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "awards":
                      if (typeof itemId === "string") {
                        updateAwardsMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "volunteerExperience":
                      if (typeof itemId === "string") {
                        updateVolunteerExperienceMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "skillsSummary":
                      updateSkillsSummaryMetadataField(
                        operationData.field,
                        operationData.value
                      );
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "metadata",
                      });
                      break;
                    default:
                      logger.warn(
                        `Unknown section for UPDATE_METADATA_FIELD: ${sectionKey}`
                      );
                  }
                }
                break;

              case "REMOVE_HIGHLIGHT":
                if (typeof operationData.highlightIndex === "number") {
                  switch (sectionKey) {
                    case "aboutMe":
                      removeAboutMeHighlight(operationData.highlightIndex);
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "highlight",
                      });
                      break;
                    case "experience":
                      if (typeof itemId === "string") {
                        removeExperienceHighlight(
                          itemId,
                          operationData.highlightIndex
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "education":
                      if (typeof itemId === "string") {
                        removeEducationHighlight(
                          itemId,
                          operationData.highlightIndex
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "projects":
                      if (typeof itemId === "string") {
                        removeProjectsHighlight(
                          itemId,
                          operationData.highlightIndex
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "publications":
                      if (typeof itemId === "string") {
                        removePublicationsHighlight(
                          itemId,
                          operationData.highlightIndex
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "awards":
                      if (typeof itemId === "string") {
                        removeAwardsHighlight(
                          itemId,
                          operationData.highlightIndex
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "volunteerExperience":
                      if (typeof itemId === "string") {
                        removeVolunteerExperienceHighlight(
                          itemId,
                          operationData.highlightIndex
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "highlight",
                        });
                      }
                      break;
                    case "skillsSummary":
                      removeSkillsSummaryHighlight(
                        operationData.highlightIndex
                      );
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "highlight",
                      });
                      break;
                    default:
                      logger.warn(
                        `Unknown section for REMOVE_HIGHLIGHT: ${sectionKey}`
                      );
                  }
                }
                break;

              case "ADD_METADATA_FIELD":
                if (
                  typeof operationData.field === "string" &&
                  operationData.value !== undefined
                ) {
                  switch (sectionKey) {
                    case "aboutMe":
                      addAboutMeMetadataField(
                        operationData.field,
                        operationData.value
                      );
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "metadata",
                      });
                      break;
                    case "experience":
                      if (typeof itemId === "string") {
                        addExperienceMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "education":
                      if (typeof itemId === "string") {
                        addEducationMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "projects":
                      if (typeof itemId === "string") {
                        addProjectsMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "publications":
                      if (typeof itemId === "string") {
                        addPublicationsMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "awards":
                      if (typeof itemId === "string") {
                        addAwardsMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "volunteerExperience":
                      if (typeof itemId === "string") {
                        addVolunteerExperienceMetadataField(
                          itemId,
                          operationData.field,
                          operationData.value
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "skillsSummary":
                      addSkillsSummaryMetadataField(
                        operationData.field,
                        operationData.value
                      );
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "metadata",
                      });
                      break;
                    default:
                      logger.warn(
                        `Unknown section for ADD_METADATA_FIELD: ${sectionKey}`
                      );
                  }
                }
                break;

              case "REMOVE_METADATA_FIELD":
                if (typeof operationData.field === "string") {
                  switch (sectionKey) {
                    case "aboutMe":
                      removeAboutMeMetadataField(operationData.field);
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "metadata",
                      });
                      break;
                    case "experience":
                      if (typeof itemId === "string") {
                        removeExperienceMetadataField(
                          itemId,
                          operationData.field
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "education":
                      if (typeof itemId === "string") {
                        removeEducationMetadataField(
                          itemId,
                          operationData.field
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "projects":
                      if (typeof itemId === "string") {
                        removeProjectsMetadataField(
                          itemId,
                          operationData.field
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "publications":
                      if (typeof itemId === "string") {
                        removePublicationsMetadataField(
                          itemId,
                          operationData.field
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "awards":
                      if (typeof itemId === "string") {
                        removeAwardsMetadataField(itemId, operationData.field);
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "volunteerExperience":
                      if (typeof itemId === "string") {
                        removeVolunteerExperienceMetadataField(
                          itemId,
                          operationData.field
                        );
                        addRecentlyUpdatedItem({
                          sectionKey,
                          itemId,
                          updateType: "metadata",
                        });
                      }
                      break;
                    case "skillsSummary":
                      removeSkillsSummaryMetadataField(operationData.field);
                      addRecentlyUpdatedItem({
                        sectionKey,
                        updateType: "metadata",
                      });
                      break;
                    default:
                      logger.warn(
                        `Unknown section for REMOVE_METADATA_FIELD: ${sectionKey}`
                      );
                  }
                }
                break;

              default:
                logger.warn(
                  `Unknown operation: ${operation} for section: ${sectionKey}`
                );
            }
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
      // AboutMe functions
      addAboutMeHighlight,
      updateAboutMeHighlight,
      removeAboutMeHighlight,
      addAboutMeMetadataField,
      updateAboutMeMetadataField,
      removeAboutMeMetadataField,
      // Experience functions
      addExperienceHighlight,
      updateExperienceHighlight,
      removeExperienceHighlight,
      addExperienceMetadataField,
      updateExperienceMetadataField,
      removeExperienceMetadataField,
      // Education functions
      addEducationHighlight,
      updateEducationHighlight,
      removeEducationHighlight,
      addEducationMetadataField,
      updateEducationMetadataField,
      removeEducationMetadataField,
      // Projects functions
      addProjectsHighlight,
      updateProjectsHighlight,
      removeProjectsHighlight,
      addProjectsMetadataField,
      updateProjectsMetadataField,
      removeProjectsMetadataField,
      // Publications functions
      addPublicationsHighlight,
      updatePublicationsHighlight,
      removePublicationsHighlight,
      addPublicationsMetadataField,
      updatePublicationsMetadataField,
      removePublicationsMetadataField,
      // Awards functions
      addAwardsHighlight,
      updateAwardsHighlight,
      removeAwardsHighlight,
      addAwardsMetadataField,
      updateAwardsMetadataField,
      removeAwardsMetadataField,
      // Volunteer Experience functions
      addVolunteerExperienceHighlight,
      updateVolunteerExperienceHighlight,
      removeVolunteerExperienceHighlight,
      addVolunteerExperienceMetadataField,
      updateVolunteerExperienceMetadataField,
      removeVolunteerExperienceMetadataField,
      // Skills Summary functions
      addSkillsSummaryHighlight,
      updateSkillsSummaryHighlight,
      removeSkillsSummaryHighlight,
      addSkillsSummaryMetadataField,
      updateSkillsSummaryMetadataField,
      removeSkillsSummaryMetadataField,
      // UI functions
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
