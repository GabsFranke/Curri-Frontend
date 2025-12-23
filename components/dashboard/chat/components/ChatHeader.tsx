"use client";

import React, { memo, useMemo } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import Fade from "@mui/material/Fade";
import { useTheme } from "@mui/material/styles";
import Tooltip from "@mui/material/Tooltip";
import { stylePatterns } from "@/styles/themeUtils";
import SummarizeButton from "./SummarizeButton";
import ContextWarningBanner from "./messages/ContextWarningBanner";
import { useContextWarning } from "@/hooks/useContextWarning";
import { useContextWarningState } from "@/hooks/useContextWarningState";
import { CONTEXT_WARNING_THRESHOLDS } from "@/hooks/contextWarningConfig";
import CompactBalanceDisplay from "@/components/billing/CompactBalanceDisplay";

interface ChatHeaderProps {
  onHistoryToggle: () => void;
  isSessionLoading: boolean;
  isAgentProcessing: boolean;
  isConnected: boolean;
  historyPanelOpen?: boolean;
  onSummarize?: () => void;
  isSummarizing?: boolean;
  contextPercentage?: number;
  showBalance?: boolean;
  isReconnecting?: boolean;
}

// Memoized status indicator component
const StatusIndicator = memo<{
  isSessionLoading: boolean;
  isAgentProcessing: boolean;
  isConnected: boolean;
  isReconnecting?: boolean;
}>(({ isSessionLoading, isAgentProcessing, isConnected, isReconnecting }) => {
  const theme = useTheme();

  if (isReconnecting) {
    return (
      <Tooltip title="Reconnecting to server...">
        <Box
          role="status"
          aria-live="polite"
          aria-label="Reconnecting to server"
          sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
        >
          <CircularProgress
            size={16}
            sx={{ color: theme.palette.warning.main }}
            aria-hidden="true"
          />
        </Box>
      </Tooltip>
    );
  }
  if (isSessionLoading) {
    return (
      <Tooltip title="Loading chat session...">
        <Box
          role="status"
          aria-live="polite"
          aria-label="Loading chat session"
          sx={{ display: "flex", alignItems: "center" }}
        >
          <CircularProgress
            size={20}
            sx={{ color: theme.palette.text.secondary }}
            aria-hidden="true"
          />
        </Box>
      </Tooltip>
    );
  }
  if (isAgentProcessing) {
    return (
      <Tooltip title="Agent is processing...">
        <Box
          role="status"
          aria-live="polite"
          aria-label="Agent is processing"
          sx={{ display: "flex", alignItems: "center" }}
        >
          <CircularProgress size={20} color="secondary" aria-hidden="true" />
        </Box>
      </Tooltip>
    );
  }
  if (!isConnected) {
    return (
      <Tooltip title="Disconnected - will reconnect automatically">
        <Box
          role="alert"
          aria-live="assertive"
          aria-label="Disconnected from server"
          sx={{ display: "flex", alignItems: "center" }}
        >
          <WifiOffIcon
            sx={{ color: theme.palette.error.main }}
            aria-hidden="true"
          />
        </Box>
      </Tooltip>
    );
  }
  return null;
});

StatusIndicator.displayName = "StatusIndicator";

const ChatHeader: React.FC<ChatHeaderProps> = memo(
  ({
    isSessionLoading,
    isAgentProcessing,
    isConnected,
    onSummarize,
    isSummarizing = false,
    contextPercentage = 0,
    showBalance = false,
    isReconnecting = false,
  }) => {
    const theme = useTheme();
    const { showWarning, severity, percentage } = useContextWarning();
    const { shouldShow, dismiss } = useContextWarningState(
      severity,
      showWarning
    );

    // Memoized show badge check
    const showSummarizeBadge = useMemo(
      () => contextPercentage >= CONTEXT_WARNING_THRESHOLDS.LOW,
      [contextPercentage]
    );

    return (
      <Box component="header" role="banner">
        <Box
          sx={{
            ...stylePatterns.header(theme),
            p: theme.spacing(1),
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 1,
            minHeight: "48px",
          }}
        >
          {/* Spacer */}
          <Box sx={{ flexGrow: 1 }} />

          {/* Controls - Fixed size, won't shrink */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              flexShrink: 0,
            }}
          >
            {showBalance && (
              <Fade in={showBalance} timeout={300}>
                <Box sx={{ flexShrink: 0 }}>
                  <CompactBalanceDisplay showRefresh={true} />
                </Box>
              </Fade>
            )}
            {onSummarize && (
              <SummarizeButton
                onSummarize={onSummarize}
                isSummarizing={isSummarizing}
                disabled={isSessionLoading}
                contextPercentage={contextPercentage}
                showBadge={showSummarizeBadge}
              />
            )}
            <StatusIndicator
              isSessionLoading={isSessionLoading}
              isAgentProcessing={isAgentProcessing}
              isConnected={isConnected}
              isReconnecting={isReconnecting}
            />
          </Box>
        </Box>
        {shouldShow && (
          <Fade in={shouldShow} timeout={300}>
            <Box>
              <ContextWarningBanner
                severity={severity}
                percentage={percentage}
                onDismiss={dismiss}
              />
            </Box>
          </Fade>
        )}
      </Box>
    );
  }
);

ChatHeader.displayName = "ChatHeader";

export default ChatHeader;
