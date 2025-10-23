"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useTheme } from "@mui/material/styles";
import Tooltip from "@mui/material/Tooltip";
import { stylePatterns } from "@/styles/themeUtils";
import SummarizeButton from "./SummarizeButton";
import ContextWarningBanner from "./messages/ContextWarningBanner";
import { useContextWarning } from "@/hooks/useContextWarning";
import { useContextWarningState } from "@/hooks/useContextWarningState";
import { CONTEXT_WARNING_THRESHOLDS } from "@/hooks/contextWarningConfig";

interface ChatHeaderProps {
  onHistoryToggle: () => void;
  sessionTitle?: string | null;
  isSessionLoading: boolean;
  isAgentProcessing: boolean;
  isConnected: boolean;
  historyPanelOpen?: boolean;
  onSummarize?: () => void;
  isSummarizing?: boolean;
  contextPercentage?: number;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({
  sessionTitle,
  isSessionLoading,
  isAgentProcessing,
  isConnected,
  onSummarize,
  isSummarizing = false,
  contextPercentage = 0,
}) => {
  const theme = useTheme();
  const { showWarning, severity, percentage } = useContextWarning();
  const { shouldShow, dismiss } = useContextWarningState(severity, showWarning);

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
    <Box>
      <Box
        sx={{
          ...stylePatterns.header(theme),
          p: theme.spacing(1),
        }}
      >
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
            color: "text.primary",
          }}
        >
          {sessionTitle || "Chat"}
        </Typography>
        <Box sx={{ ml: 1, display: "flex", alignItems: "center", gap: 1 }}>
          {onSummarize && (
            <SummarizeButton
              onSummarize={onSummarize}
              isSummarizing={isSummarizing}
              disabled={isSessionLoading}
              contextPercentage={contextPercentage}
              showBadge={contextPercentage >= CONTEXT_WARNING_THRESHOLDS.LOW}
            />
          )}
          {getStatusIndicator()}
        </Box>
      </Box>
      {shouldShow && (
        <ContextWarningBanner
          severity={severity}
          percentage={percentage}
          onDismiss={dismiss}
        />
      )}
    </Box>
  );
};

export default ChatHeader;
