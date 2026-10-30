"use client";

import React from "react";
import Box from "@mui/material/Box";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweep";
import HistoryIcon from "@mui/icons-material/History";
import { SessionData } from "@/hooks/useSession";
import { StreamingAgentState } from "@/store/chatStore";

const mobileButtonSize = 24;
const normalButtonSize = 26;

const StatusIndicator = ({ status }: { status: StreamingAgentState }) => {
  const theme = useTheme();
  const getColor = (status: StreamingAgentState) => {
    switch (status) {
      case "streaming":
        return theme.palette.success.main;
      case "connecting":
      case "reconnecting":
        return theme.palette.warning.main;
      case "disconnected":
      case "interrupted":
        return theme.palette.warning.light;
      case "error":
        return theme.palette.error.main;
      case "closed":
      case "idle":
      default:
        return "transparent";
    }
  };

  const isActive =
    status !== "idle" && status !== "closed" && status !== undefined;
  const isPulsing =
    status === "reconnecting" ||
    status === "disconnected" ||
    status === "connecting";

  return (
    <Box
      sx={{
        width: 6,
        height: 6,
        borderRadius: "50%",
        backgroundColor: getColor(status),
        marginRight: 0.75,
        opacity: isActive ? 1 : 0,
        transition: "all 0.2s ease-in-out",
        boxShadow: isActive ? `0 0 6px ${getColor(status)}` : "none",
        flexShrink: 0,
        animation: isPulsing ? "pulse 1.5s ease-in-out infinite" : "none",
        "@keyframes pulse": {
          "0%, 100%": { opacity: 1 },
          "50%": { opacity: 0.4 },
        },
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
  onCloseAllTabs: () => void;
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
    onCloseAllTabs,
    isLoading = false,
    onHistoryToggle,
    historyPanelOpen,
  }) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("md"));

    const getSessionTitle = (sessionId: string): string => {
      const session = sessions.find((s) => s.id === sessionId);
      if (session?.titlePreview) {
        const maxLength = isMobile ? 15 : 25;
        return session.titlePreview.length > maxLength
          ? `${session.titlePreview.substring(0, maxLength)}...`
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
          borderBottom: `1px solid ${theme.palette.divider}`,
          backgroundColor: theme.palette.background.paper,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: isMobile ? 44 : 40,
          px: isMobile ? 0.5 : 1,
        }}
      >
        {/* Session tabs */}
        <Tabs
          value={focusedSessionId || false}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          sx={{
            minHeight: isMobile ? 44 : 40,
            height: isMobile ? 44 : 40,
            flex: 1,
            "& .MuiTabs-indicator": {
              backgroundColor: theme.palette.primary.main,
              height: 2,
            },
            "& .MuiTabs-scrollButtons": {
              width: isMobile ? 32 : 28,
              "&.Mui-disabled": {
                opacity: 0.3,
              },
            },
            "& .MuiTabs-flexContainer": {
              height: "100%",
            },
          }}
        >
          {activeSessionIds.map((sessionId) => (
            <Tab
              component="div"
              key={sessionId}
              value={sessionId}
              sx={{
                minHeight: isMobile ? 44 : 40,
                height: isMobile ? 44 : 40,
                px: isMobile ? 1 : 1.5,
                py: 0,
                minWidth: isMobile ? 120 : 140,
                maxWidth: isMobile ? 180 : 220,
                textTransform: "none",
                fontSize: isMobile ? "0.75rem" : "0.875rem",
                fontWeight: 500,
                transition: "all 0.2s ease-in-out",
                "&.Mui-selected": {
                  color: theme.palette.primary.main,
                  backgroundColor: theme.palette.action.selected,
                  fontWeight: 600,
                },
                "&:hover": {
                  backgroundColor: theme.palette.action.hover,
                },
              }}
              label={
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    gap: 0.5,
                  }}
                >
                  <Box
                    component="span"
                    sx={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      display: "flex",
                      alignItems: "center",
                      flex: 1,
                      gap: 0.5,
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
                        width: isMobile ? 20 : 18,
                        height: isMobile ? 20 : 18,
                        minWidth: isMobile ? 20 : 18,
                        opacity: 0.6,
                        transition: "all 0.2s ease-in-out",
                        "&:hover": {
                          opacity: 1,
                          backgroundColor: theme.palette.error.main,
                          color: theme.palette.error.contrastText,
                          transform: "scale(1.1)",
                        },
                      }}
                    >
                      <CloseIcon sx={{ fontSize: isMobile ? 14 : 12 }} />
                    </IconButton>
                  </Tooltip>
                </Box>
              }
            />
          ))}
        </Tabs>

        {/* Tab Action Buttons */}
        <Box
          sx={{
            display: "flex",
            gap: 0.5,
            flexShrink: 0,
            ml: 1,
          }}
        >
          <Tooltip title="Start new chat">
            <IconButton
              size="small"
              onClick={onNewSession}
              sx={{
                width: isMobile ? mobileButtonSize : normalButtonSize,
                height: isMobile ? mobileButtonSize : normalButtonSize,
                minWidth: isMobile ? mobileButtonSize : normalButtonSize,
                color: theme.palette.text.secondary,
                transition: "all 0.2s ease-in-out",
                "&:hover": {
                  backgroundColor: theme.palette.primary.main,
                  color: theme.palette.primary.contrastText,
                  transform: "scale(1.05)",
                },
              }}
            >
              <AddIcon fontSize={isMobile ? "inherit" : "small"} />
            </IconButton>
          </Tooltip>
          <Tooltip title={historyPanelOpen ? "Close History" : "Open History"}>
            <IconButton
              size="small"
              onClick={onHistoryToggle}
              sx={{
                width: isMobile ? mobileButtonSize : normalButtonSize,
                height: isMobile ? mobileButtonSize : normalButtonSize,
                minWidth: isMobile ? mobileButtonSize : normalButtonSize,
                color: historyPanelOpen
                  ? theme.palette.text.primary
                  : theme.palette.text.secondary,
                backgroundColor: historyPanelOpen
                  ? theme.palette.primary.soft
                  : "transparent",
                transition: "all 0.2s ease-in-out",
                "&:hover": {
                  backgroundColor: theme.palette.primary.soft,
                  color: theme.palette.text.primary,
                  transform: "scale(1.05)",
                },
              }}
            >
              <HistoryIcon fontSize={isMobile ? "inherit" : "small"} />
            </IconButton>
          </Tooltip>
          {activeSessionIds.length > 1 && (
            <Tooltip title="Close all tabs">
              <IconButton
                size="small"
                onClick={onCloseAllTabs}
                sx={{
                  width: isMobile ? mobileButtonSize : normalButtonSize,
                  height: isMobile ? mobileButtonSize : normalButtonSize,
                  minWidth: isMobile ? mobileButtonSize : normalButtonSize,
                  color: theme.palette.text.secondary,
                  transition: "all 0.2s ease-in-out",
                  "&:hover": {
                    backgroundColor: theme.palette.error.main,
                    color: theme.palette.error.contrastText,
                    transform: "scale(1.05)",
                  },
                }}
              >
                <DeleteSweepIcon fontSize={isMobile ? "inherit" : "small"} />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      </Box>
    );
  }
);

export default SessionTabs;

SessionTabs.displayName = "SessionTabs";
