"use client";

import { v4 as uuidv4 } from "uuid";
import React, { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";

import { ChatInterfaceSkeleton } from "@/components/ui/SkeletonLoaders";
import { SessionErrorMessage } from "@/components/ui/ErrorComponents";

import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore, StreamingAgentState } from "@/store/chatStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useSession, SessionData } from "@/hooks/useSession";
import logger from "@/lib/logger";
import ChatInterface from "./ChatInterface";
import SessionTabs from "./components/SessionTabs";
import { SessionProvider } from "./contexts/SessionProvider";
import ConfirmationDialog from "@/components/common/ConfirmationDialog";

interface ChatWindowManagerProps {
  className?: string;
}

const ChatWindowManager: React.FC<ChatWindowManagerProps> = ({ className }) => {
  const theme = useTheme();

  // Use SWR for session data, but primarily for the history panel now
  const { sessions, isLoading, error, mutate } = useSession();
  const {
    cleanupSession,
    createNewSession,
    revalidateMessages,
    getSessionState,
  } = useChatStore();

  // Use a ref to store the previous activeStreams to avoid unnecessary re-renders
  const prevActiveStreamsRef = React.useRef<Record<string, StreamingAgentState>>({});

  // Subscribe to all sessions' stream states
  const baseActiveStreams = useChatStore((state) => {
    const activeStreams: Record<string, StreamingAgentState> = {};
    for (const sessionId in state.sessions) {
      activeStreams[sessionId] = state.sessions[sessionId].streamState;
    }

    // Only return new object if values actually changed
    const prev = prevActiveStreamsRef.current;
    const keysChanged =
      Object.keys(activeStreams).length !== Object.keys(prev).length;
    const valuesChanged = Object.keys(activeStreams).some(
      (key) => activeStreams[key] !== prev[key]
    );

    if (keysChanged || valuesChanged) {
      prevActiveStreamsRef.current = activeStreams;
      return activeStreams;
    }
    return prev;
  });

  // Zustand store for UI state
  const {
    focusedSessionId,
    activeSessionIds,
    openSession,
    closeSession,
    closeAllSessions,
    setFocusedSessionId,
    getInitialMessage,
    consumeInitialMessage,
  } = useChatSessionStore();

  // Enhance activeStreams to include sessions with pending initial messages
  const activeStreams = React.useMemo(() => {
    const enhanced = { ...baseActiveStreams };
    activeSessionIds.forEach((sessionId) => {
      const hasInitialMessage = getInitialMessage(sessionId) !== null;
      // If session has initial message but no stream state yet, mark as connecting
      if (
        hasInitialMessage &&
        (!enhanced[sessionId] || enhanced[sessionId] === "idle")
      ) {
        enhanced[sessionId] = "connecting";
      }
    });
    return enhanced;
  }, [baseActiveStreams, activeSessionIds, getInitialMessage]);

  const handleCreateNewSession = useCallback(async (): Promise<
    string | null
  > => {
    try {
      const newSessionId = uuidv4();
      
      // New sessions always start with "auto" (supervisor decides)
      // Users can manually change the agent after session is created
      const modelGroup = useUserSettingsStore.getState().modelGroup;
      
      // Create session in chat store with "auto" as default
      createNewSession(newSessionId, "auto", modelGroup);
      
      openSession(newSessionId);
      logger.debug("Created new session for new chat:", {
        newSessionId,
        initialAgent: "auto",
      });
      return newSessionId;
    } catch (error) {
      logger.error("Failed to create new session:", error);
      return null;
    }
  }, [openSession, createNewSession]);

  useEffect(() => {
    logger.debug("ChatWindowManager mounted", {
      focusedSessionId,
      activeSessionIds,
    });
    if (activeSessionIds.length === 0) {
      handleCreateNewSession();
    }
  }, [focusedSessionId, activeSessionIds, handleCreateNewSession]);

  useEffect(() => {
    logger.debug("Focused session changed", { focusedSessionId });
  }, [focusedSessionId]);

  useEffect(() => {
    logger.debug("Active sessions changed", { activeSessionIds });
  }, [activeSessionIds]);

  const [isConfirmDialogOpen, setConfirmDialogOpen] = useState(false);

  const [isHistoryPanelOpen, setIsHistoryPanelOpen] = useState(false);
  const handleHistoryToggle = useCallback(
    () => setIsHistoryPanelOpen((prev) => !prev),
    []
  );

  // Handle tab interactions
  const handleTabClick = useCallback(
    (sessionId: string) => {
      setFocusedSessionId(sessionId);

      const sessionExistsOnBackend = sessions.some((s) => s.id === sessionId);
      const sessionState = getSessionState(sessionId);
      const isStreaming =
        sessionState.streamState === "streaming" ||
        sessionState.streamState === "connecting";

      if (!isStreaming && sessionExistsOnBackend) {
        revalidateMessages(sessionId);
      }
    },
    [
      setFocusedSessionId,
      getSessionState,
      revalidateMessages,
      sessions,
    ]
  );

  const handleTabClose = useCallback(
    (sessionId: string) => {
      closeSession(sessionId);
      cleanupSession(sessionId);
      logger.debug("Session close requested:", { sessionId });
    },
    [closeSession, cleanupSession]
  );

  const handleCloseAllTabs = useCallback(() => {
    setConfirmDialogOpen(true);
  }, []);

  const handleConfirmCloseAll = useCallback(() => {
    activeSessionIds.forEach((sessionId) => {
      cleanupSession(sessionId);
    });
    closeAllSessions();
    logger.debug("All sessions closed");
    setConfirmDialogOpen(false);
  }, [activeSessionIds, closeAllSessions, cleanupSession]);

  // Create a list of session data for active tabs, including temporary ones
  const activeSessions = React.useMemo(() => {
    const sessionMap = new Map(sessions.map((s) => [s.id, s]));
    return activeSessionIds
      .map((id) => {
        if (sessionMap.has(id)) {
          return sessionMap.get(id)!;
        }
        // Create a session object for new chats that aren't in the sessions list yet
        return {
          id,
          titlePreview: "New Chat",
          lastActivity: new Date().toISOString(),
          // Add other required SessionData fields with default values
          userId: "",
          createdAt: new Date().toISOString(),
          lastAgentType: "auto",
        };
      })
      .filter(Boolean) as SessionData[];
  }, [sessions, activeSessionIds]);

  const sessionsToRender = React.useMemo(
    () =>
      activeSessionIds.filter(
        (id) =>
          id === focusedSessionId ||
          activeStreams[id] === "streaming" ||
          activeStreams[id] === "connecting" ||
          activeStreams[id] === "reconnecting" ||
          activeStreams[id] === "disconnected"
      ),
    [activeSessionIds, focusedSessionId, activeStreams]
  );

  useEffect(() => {
    logger.debug("ChatWindowManager props changed", { className });
  }, [className]);

  // Use SwrWrapper for consistent loading and error handling on initial load
  // Render loading skeleton on initial load
  if (isLoading && sessions.length === 0) {
    return (
      <Box
        className={className}
        data-testid="loading-skeleton"
        sx={{
          height: "100%",
          width: "100%",
          backgroundColor: theme.palette.background.default,
        }}
      >
        <ChatInterfaceSkeleton />
      </Box>
    );
  }

  // Render error state if initial session fetch fails
  if (error) {
    return (
      <Box
        className={className}
        sx={{
          height: "100%",
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.palette.background.default,
          p: 4,
        }}
      >
        <SessionErrorMessage
          error={error}
          onRetry={() => mutate()}
          onCreateNew={() => handleCreateNewSession()}
        />
      </Box>
    );
  }

  // Main render logic
  return (
    <Box
      className={className}
      sx={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        borderLeft: "1px solid",
        borderColor: theme.palette.divider,
        backgroundColor: theme.palette.background.default,
      }}
    >
      <SessionTabs
        sessions={activeSessions}
        activeSessionIds={activeSessionIds}
        focusedSessionId={focusedSessionId}
        activeStreams={activeStreams}
        onTabClick={handleTabClick}
        onTabClose={handleTabClose}
        onCloseAllTabs={handleCloseAllTabs}
        onNewSession={() => handleCreateNewSession()}
        isLoading={isLoading}
        onHistoryToggle={handleHistoryToggle}
        historyPanelOpen={isHistoryPanelOpen}
      />
      <ConfirmationDialog
        open={isConfirmDialogOpen}
        onClose={() => setConfirmDialogOpen(false)}
        onConfirm={handleConfirmCloseAll}
        title="Close All Tabs?"
        description="Are you sure you want to close all chat tabs? This action cannot be undone."
      />
      <Box sx={{ flex: 1, position: "relative", overflow: "hidden" }}>
        {sessionsToRender.map((sessionId) => (
          <SessionProvider key={sessionId} sessionId={sessionId}>
            <ChatInterface
              isVisible={sessionId === focusedSessionId}
              initialMessage={getInitialMessage(sessionId)}
              onInitialMessageConsumed={() => consumeInitialMessage(sessionId)}
              isHistoryPanelOpen={isHistoryPanelOpen}
              onHistoryToggle={handleHistoryToggle}
            />
          </SessionProvider>
        ))}
      </Box>
    </Box>
  );
};

export default ChatWindowManager;
