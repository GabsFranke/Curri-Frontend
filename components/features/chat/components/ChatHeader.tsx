"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import MenuIcon from "@mui/icons-material/Menu";
import CircularProgress from "@mui/material/CircularProgress";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useTheme } from "@mui/material/styles";
import Tooltip from "@mui/material/Tooltip";

interface ChatHeaderProps {
  onHistoryToggle: () => void;
  sessionTitle?: string | null;
  isSessionLoading: boolean;
  isAgentProcessing: boolean;
  isConnected: boolean;
  historyPanelOpen?: boolean;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({
  onHistoryToggle,
  sessionTitle,
  isSessionLoading,
  isAgentProcessing,
  isConnected,
  historyPanelOpen,
}) => {
  const theme = useTheme();

  const getStatusIndicator = () => {
    if (isSessionLoading) {
      return (
        <Tooltip title="Loading chat session...">
          <CircularProgress
            size={20}
            sx={{ color: theme.palette.text.secondary }}
          />
        </Tooltip>
      );
    }
    if (isAgentProcessing) {
      return (
        <Tooltip title="Agent is processing...">
          <CircularProgress size={20} color="secondary" />
        </Tooltip>
      );
    }
    if (!isConnected) {
      return (
        <Tooltip title="Disconnected">
          <WifiOffIcon sx={{ color: theme.palette.error.main }} />
        </Tooltip>
      );
    }
    return null;
  };

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        p: 1.5,
        borderBottom: `1px solid ${theme.palette.divider}`,
        backgroundColor: theme.palette.background.paper,
        minHeight: 56,
        boxSizing: "border-box",
      }}
    >
      <Tooltip title={historyPanelOpen ? "Close History" : "Open History"}>
        <IconButton
          edge="start"
          color="inherit"
          aria-label="toggle chat history"
          onClick={onHistoryToggle}
          sx={{ mr: 1 }}
        >
          <MenuIcon />
        </IconButton>
      </Tooltip>
      <Typography
        variant="h6"
        component="div"
        sx={{
          flexGrow: 1,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          fontSize: "1.1rem",
          fontWeight: 500,
        }}
      >
        {sessionTitle || "Chat"}
      </Typography>
      <Box sx={{ ml: 1, display: "flex", alignItems: "center" }}>
        {getStatusIndicator()}
      </Box>
    </Box>
  );
};

export default ChatHeader;
