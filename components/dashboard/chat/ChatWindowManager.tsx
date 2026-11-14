"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";

import { ChatInterfaceSkeleton } from "@/components/ui/SkeletonLoaders";
import { SessionErrorMessage } from "@/components/ui/ErrorComponents";

import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore, StreamingAgentState } from "@/store/chatStore";
import { useSession } from "@/hooks/useSession";
import { getActiveTaskForSession } from "@/lib/api";
import logger from "@/lib/logger";
import ChatInterface from "./ChatInterface";
import ChatHistory from "./components/ChatHistory";
import { SessionProvider } from "./contexts/SessionProvider";
import { startNewChat } from "./newChat";
import { isRunning } from "./sessionStatus";

interface ChatWindowManagerProps {
  className?: string;
  /** History shows over the messages. */
  historyOpen?: boolean;
  /** Closes History; `returnFocus` puts focus back on its button (Escape, or a chat picked). */
  onHistoryClose?: () => void;
}

/**
 * The open chats: the one shown, plus every chat Curri still runs in, kept
 * mounted (hidden) so background runs carry on. History lists them and the
 * earlier chats.
 */
const ChatWindowManager: React.FC<ChatWindowManagerProps> = ({ className, historyOpen = false, onHistoryClose = () => {} }) => {
  // Use SWR for session data (History and new chat detection)
  const { sessions, isLoading, error, mutate } = useSession();
  // One selector per action: the whole store would re-render every open chat on each stream frame.
  const cleanupSession = useChatStore((state) => state.cleanupSession);
  const revalidateMessages = useChatStore((state) => state.revalidateMessages);
  const getSessionState = useChatStore((state) => state.getSessionState);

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
    const keysChanged = Object.keys(activeStreams).length !== Object.keys(prev).length;
    const valuesChanged = Object.keys(activeStreams).some((key) => activeStreams[key] !== prev[key]);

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

  // Sessions with a pending initial message count as connecting
  const activeStreams = React.useMemo(() => {
    const enhanced = { ...baseActiveStreams };
    activeSessionIds.forEach((sessionId) => {
      const hasInitialMessage = getInitialMessage(sessionId) !== null;
      if (hasInitialMessage && (!enhanced[sessionId] || enhanced[sessionId] === "idle")) {
        enhanced[sessionId] = "connecting";
      }
    });
    return enhanced;
  }, [baseActiveStreams, activeSessionIds, getInitialMessage]);

  // There is always a chat to show.
  useEffect(() => {
    if (activeSessionIds.length === 0) {
      const sessionId = startNewChat();
      logger.debug("Created new session for new chat:", { sessionId });
    }
  }, [activeSessionIds]);

  /** Shows a chat: an open one (its messages refreshed unless it runs), or a saved one, opened. */
  const handleSelect = useCallback(
    (sessionId: string) => {
      if (activeSessionIds.includes(sessionId)) {
        setFocusedSessionId(sessionId);
        const existsOnServer = sessions.some((s) => s.id === sessionId);
        const streamState = getSessionState(sessionId).streamState;
        if (!isRunning(streamState) && existsOnServer) {
          revalidateMessages(sessionId);
        }
      } else {
        openSession(sessionId);
      }
      onHistoryClose();
    },
    [activeSessionIds, sessions, setFocusedSessionId, getSessionState, revalidateMessages, openSession, onHistoryClose]
  );

  /** Closes an open chat; a run in it stops. */
  const handleCloseSession = useCallback(
    (sessionId: string) => {
      closeSession(sessionId);
      cleanupSession(sessionId);
      logger.debug("Session close requested:", { sessionId });
    },
    [closeSession, cleanupSession]
  );

  const handleCloseAll = useCallback(() => {
    activeSessionIds.forEach((sessionId) => cleanupSession(sessionId));
    closeAllSessions();
    logger.debug("All sessions closed");
  }, [activeSessionIds, closeAllSessions, cleanupSession]);

  // Chats with UI actions still to apply (a finished run's last ones), as "a,b".
  const pendingUiKey = useChatStore((state) =>
    Object.keys(state.sessions)
      .filter((id) => state.sessions[id].uiAction || state.sessions[id].uiActionQueue.length > 0)
      .join(",")
  );

  // After a refresh only the chat shown mounts. Each other open chat with a run
  // still going on the server mounts too, and its provider reconnects to it.
  const [resumeIds, setResumeIds] = useState<string[]>([]);
  const resumeCheckedRef = useRef(false);
  useEffect(() => {
    if (resumeCheckedRef.current || isLoading) return;
    resumeCheckedRef.current = true;
    activeSessionIds
      .filter((id) => id !== focusedSessionId && sessions.some((session) => session.id === id))
      .forEach((id) => {
        getActiveTaskForSession(id)
          .then((task) => {
            if (task?.canReconnect) setResumeIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
          })
          .catch((err) => logger.debug("Could not check the active task of an open chat", { id, err }));
      });
  }, [isLoading, activeSessionIds, focusedSessionId, sessions]);

  // A resumed chat leaves the list once its stream starts: from then on it stays mounted while it runs.
  useEffect(() => {
    setResumeIds((ids) => {
      const waiting = ids.filter((id) => (baseActiveStreams[id] ?? "idle") === "idle");
      return waiting.length === ids.length ? ids : waiting;
    });
  }, [baseActiveStreams]);

  // The chat shown, every chat Curri still runs in (hidden) so background runs
  // continue, the chats reconnecting after a refresh, and finished ones until
  // their last UI actions are applied.
  const sessionsToRender = React.useMemo(() => {
    const pendingUi = new Set(pendingUiKey ? pendingUiKey.split(",") : []);
    return activeSessionIds.filter(
      (id) => id === focusedSessionId || isRunning(activeStreams[id]) || resumeIds.includes(id) || pendingUi.has(id)
    );
  }, [activeSessionIds, focusedSessionId, activeStreams, resumeIds, pendingUiKey]);

  const history = historyOpen && (
    <ChatHistory
      sessions={sessions}
      isLoading={isLoading}
      error={error}
      onRetry={() => mutate()}
      activeSessionIds={activeSessionIds}
      focusedSessionId={focusedSessionId}
      streamStates={activeStreams}
      onSelect={handleSelect}
      onCloseSession={handleCloseSession}
      onCloseAll={handleCloseAll}
      onClose={onHistoryClose}
    />
  );

  // Render loading skeleton on initial load
  if (isLoading && sessions.length === 0) {
    return (
      <Box className={className} data-testid="loading-skeleton" sx={{ position: "relative", height: "100%", width: "100%" }}>
        <ChatInterfaceSkeleton />
        {history}
      </Box>
    );
  }

  // Render error state if the first session fetch fails. A failed refetch keeps the list: the open chats stay mounted.
  if (error && sessions.length === 0) {
    return (
      <Box
        className={className}
        sx={{ position: "relative", height: "100%", width: "100%", display: "flex", alignItems: "center", justifyContent: "center", p: 4 }}
      >
        <Box inert={historyOpen}>
          <SessionErrorMessage error={error} onRetry={() => mutate()} onCreateNew={() => startNewChat()} />
        </Box>
        {history}
      </Box>
    );
  }

  return (
    <Box className={className} sx={{ position: "relative", height: "100%", width: "100%", overflow: "hidden" }}>
      {/* Under History, the chat takes no focus. */}
      <Box inert={historyOpen} data-testid="chat-sessions" sx={{ height: "100%", width: "100%" }}>
        {sessionsToRender.map((sessionId) => (
          <SessionProvider key={sessionId} sessionId={sessionId}>
            <ChatInterface
              isVisible={sessionId === focusedSessionId}
              initialMessage={getInitialMessage(sessionId)}
              onInitialMessageConsumed={() => consumeInitialMessage(sessionId)}
            />
          </SessionProvider>
        ))}
      </Box>
      {history}
    </Box>
  );
};

export default ChatWindowManager;
