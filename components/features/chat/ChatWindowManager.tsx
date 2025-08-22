"use client";

import React, { useCallback, useEffect } from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";

import { ChatInterfaceSkeleton } from "@/components/ui/SkeletonLoaders";
import { SessionErrorMessage } from "@/components/ui/ErrorComponents";

import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore } from "@/store/chatStore";
import { useSession, SessionData } from "@/hooks/useSession";
import logger from "@/lib/logger";
import ChatInterface from "./ChatInterface";
import SessionTabs from "./components/SessionTabs";
import { SessionProvider } from "./contexts/SessionProvider";

interface ChatWindowManagerProps {
  className?: string;
}

const ChatWindowManager: React.FC<ChatWindowManagerProps> = ({ className }) => {
  const theme = useTheme();

  // Use SWR for session data, but primarily for the history panel now
  const { sessions, isLoading, error, mutate } = useSession();
  const { cleanupSession, selectActiveStreams } = useChatStore();
  const activeStreams = selectActiveStreams();

  // Zustand store for UI state
  const {
    focusedSessionId,
    activeSessionIds,
    openSession,
    closeSession,
    setFocusedSessionId,
    getInitialMessage,
    consumeInitialMessage,
  } = useChatSessionStore();
  useEffect(() => {
    logger.debug("ChatWindowManager mounted", {
      focusedSessionId,
      activeSessionIds,
    });
  }, [focusedSessionId, activeSessionIds]);

  useEffect(() => {
    logger.debug("Focused session changed", { focusedSessionId });
  }, [focusedSessionId]);

  useEffect(() => {
    logger.debug("Active sessions changed", { activeSessionIds });
  }, [activeSessionIds]);

  const handleCreateNewSession = useCallback(async (): Promise<
    string | null
  > => {
    try {
      const newSessionId = crypto.randomUUID();
      openSession(newSessionId);
      logger.debug("Created new session for new chat:", {
        newSessionId,
      });
      return newSessionId;
    } catch (error) {
      logger.error("Failed to create new session:", error);
      return null;
    }
  }, [openSession]);

  // Handle tab interactions
  const handleTabClick = useCallback(
    (sessionId: string) => {
      setFocusedSessionId(sessionId);
    },
    [setFocusedSessionId]
  );

  const handleTabClose = useCallback(
    (sessionId: string) => {
      closeSession(sessionId);
      cleanupSession(sessionId);
      logger.debug("Session close requested:", { sessionId });
    },
    [closeSession, cleanupSession]
  );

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
        (id) => id === focusedSessionId || activeStreams[id]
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
        backgroundColor: theme.palette.background.default,
      }}
    >
      {activeSessionIds.length > 0 && (
        <SessionTabs
          sessions={activeSessions}
          activeSessionIds={activeSessionIds}
          focusedSessionId={focusedSessionId}
          activeStreams={activeStreams}
          onTabClick={handleTabClick}
          onTabClose={handleTabClose}
          onNewSession={() => handleCreateNewSession()}
          isLoading={isLoading}
        />
      )}

      <Box sx={{ flex: 1, position: "relative", overflow: "hidden" }}>
        {activeSessionIds.length > 0
          ? sessionsToRender.map((sessionId) => (
              <SessionProvider key={sessionId} sessionId={sessionId}>
                <ChatInterface
                  isVisible={sessionId === focusedSessionId}
                  initialMessage={getInitialMessage(sessionId)}
                  onInitialMessageConsumed={() =>
                    consumeInitialMessage(sessionId)
                  }
                />
              </SessionProvider>
            ))
          : // Render a single interface for creating a new session if none are active
            focusedSessionId === null && (
              <SessionProvider sessionId={null}>
                <ChatInterface
                  isVisible={true}
                  onCreateNewSession={handleCreateNewSession}
                />
              </SessionProvider>
            )}
      </Box>
    </Box>
  );
};

export default ChatWindowManager;
