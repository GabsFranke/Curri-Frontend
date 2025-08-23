"use client";

import React, { useState, useRef, useEffect } from "react";
import Box from "@mui/material/Box";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { useTheme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import HistoryIcon from "@mui/icons-material/History";
import { SessionData } from "@/hooks/useSession";
import { StreamingAgentState } from "@/store/chatStore";

const StatusIndicator = ({ status }: { status: StreamingAgentState }) => {
  const theme = useTheme();
  const getColor = (status: StreamingAgentState) => {
    switch (status) {
      case "streaming":
        return theme.palette.success.main;
      case "connecting":
        return theme.palette.warning.main;
      case "error":
        return theme.palette.error.main;
      default:
        return theme.palette.grey[400];
    }
  };

  return (
    <Box
      sx={{
        width: 8,
        height: 8,
        borderRadius: "50%",
        backgroundColor: getColor(status),
        marginRight: 1,
      }}
    />
  );
};

interface SessionTabsProps {
  sessions: SessionData[]; // All sessions data, for looking up titles
  activeSessionIds: string[]; // IDs of sessions to display as tabs
  focusedSessionId: string | null;
  activeStreams: Record<string, StreamingAgentState>;
  onTabClick: (sessionId: string) => void;
  onTabClose: (sessionId: string) => void;
  onNewSession: () => void;
  isLoading?: boolean;
  onHistoryToggle: () => void;
  historyPanelOpen?: boolean;
}

const SessionTabs: React.FC<SessionTabsProps> = React.memo(
  ({
    sessions,
    activeSessionIds,
    focusedSessionId,
    activeStreams,
    onTabClick,
    onTabClose,
    onNewSession,
    isLoading = false,
    onHistoryToggle,
    historyPanelOpen,
  }) => {
    const theme = useTheme();
    const tabsRef = useRef<HTMLDivElement>(null);
    const [showScrollButtons, setShowScrollButtons] = useState(false);

    // Check if tabs overflow and need scroll buttons
    useEffect(() => {
      const checkOverflow = () => {
        if (tabsRef.current) {
          const { scrollWidth, clientWidth } = tabsRef.current;
          setShowScrollButtons(scrollWidth > clientWidth);
        }
      };

      checkOverflow();
      window.addEventListener("resize", checkOverflow);
      return () => window.removeEventListener("resize", checkOverflow);
    }, [activeSessionIds.length]);

    const getSessionTitle = (sessionId: string): string => {
      const session = sessions.find((s) => s.id === sessionId);
      if (session?.titlePreview) {
        return session.titlePreview.length > 20
          ? `${session.titlePreview.substring(0, 20)}...`
          : session.titlePreview;
      }
      // For new sessions that haven't been saved yet, show "New Chat"
      return "New Chat";
    };

    const handleTabChange = (
      _event: React.SyntheticEvent,
      newValue: string
    ) => {
      onTabClick(newValue);
    };

    const handleTabClose = (event: React.MouseEvent, sessionId: string) => {
      event.stopPropagation();
      onTabClose(sessionId);
    };

    if (activeSessionIds.length === 0 && !isLoading) {
      return null;
    }

    return (
      <Box
        sx={{
          borderBottom: 1,
          borderColor: "divider",
          backgroundColor: theme.palette.background.paper,
          display: "flex",
          alignItems: "center",
          minHeight: 48,
          px: 1,
        }}
      >
        {/* Session tabs */}
        <Box
          ref={tabsRef}
          sx={{
            flex: 1,
            overflow: "hidden",
            "& .MuiTabs-root": {
              minHeight: 48,
            },
            "& .MuiTab-root": {
              minHeight: 48,
              textTransform: "none",
              fontSize: "0.875rem",
              minWidth: 120,
              maxWidth: 200,
              padding: "6px 8px",
            },
          }}
        >
          <Tabs
            value={focusedSessionId || false}
            onChange={handleTabChange}
            variant={showScrollButtons ? "scrollable" : "standard"}
            scrollButtons={showScrollButtons ? "auto" : false}
            allowScrollButtonsMobile
            sx={{
              "& .MuiTabs-indicator": {
                backgroundColor: theme.palette.primary.main,
              },
            }}
          >
            {activeSessionIds.map((sessionId) => (
              <Tab
                component="div"
                key={sessionId}
                value={sessionId}
                label={
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      width: "100%",
                      justifyContent: "space-between",
                    }}
                  >
                    <Box
                      component="span"
                      sx={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        flex: 1,
                        textAlign: "left",
                        display: "flex",
                        alignItems: "center",
                      }}
                    >
                      <StatusIndicator
                        status={
                          (activeStreams[sessionId] as StreamingAgentState) ||
                          "idle"
                        }
                      />
                      {getSessionTitle(sessionId)}
                    </Box>
                    <Tooltip title="Close tab">
                      <IconButton
                        size="small"
                        onClick={(e) => handleTabClose(e, sessionId)}
                        sx={{
                          padding: "2px",
                          ml: 0.5,
                          opacity: 0.7,
                          "&:hover": {
                            opacity: 1,
                            backgroundColor: theme.palette.action.hover,
                          },
                        }}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                }
                sx={{
                  "&.Mui-selected": {
                    color: theme.palette.primary.main,
                    backgroundColor: theme.palette.action.selected,
                  },
                  "&:hover": {
                    backgroundColor: theme.palette.action.hover,
                  },
                }}
              />
            ))}
          </Tabs>
        </Box>

        {/* New session button */}
        <Tooltip title="Start new chat">
          <IconButton
            size="small"
            onClick={onNewSession}
            sx={{
              minWidth: "auto",
              fontSize: "0.75rem",
              textTransform: "none",
              borderColor: theme.palette.divider,
              color: theme.palette.text.secondary,
              "&:hover": {
                borderColor: theme.palette.primary.main,
                color: theme.palette.primary.main,
              },
            }}
          >
            <AddIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title={historyPanelOpen ? "Close History" : "Open History"}>
          <IconButton
            size="small"
            onClick={onHistoryToggle}
            sx={{
              minWidth: "auto",
              fontSize: "0.75rem",
              textTransform: "none",
              borderColor: theme.palette.divider,
              color: theme.palette.text.secondary,
              "&:hover": {
                borderColor: theme.palette.primary.main,
                color: theme.palette.primary.main,
              },
            }}
          >
            <HistoryIcon />
          </IconButton>
        </Tooltip>
      </Box>
    );
  }
);

export default SessionTabs;

SessionTabs.displayName = "SessionTabs";
