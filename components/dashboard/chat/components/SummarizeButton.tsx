"use client";

import React from "react";
import {
  IconButton,
  Tooltip,
  CircularProgress,
  Badge,
  useTheme,
} from "@mui/material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { CONTEXT_WARNING_THRESHOLDS } from "@/hooks/contextWarningConfig";

interface SummarizeButtonProps {
  onSummarize: () => void;
  isSummarizing: boolean;
  disabled?: boolean;
  contextPercentage?: number;
  showBadge?: boolean;
}

const SummarizeButton: React.FC<SummarizeButtonProps> = ({
  onSummarize,
  isSummarizing,
  disabled = false,
  contextPercentage = 0,
  showBadge = false,
}) => {
  const theme = useTheme();

  const getTooltipText = () => {
    if (isSummarizing) return "Summarizing conversation...";
    if (contextPercentage >= CONTEXT_WARNING_THRESHOLDS.HIGH) {
      return "Summarize now to save costs and continue smoothly";
    }
    if (contextPercentage >= CONTEXT_WARNING_THRESHOLDS.MEDIUM) {
      return "Summarize to reduce context and save credits";
    }
    if (contextPercentage >= CONTEXT_WARNING_THRESHOLDS.LOW) {
      return "Summarize conversation to start fresh";
    }
    return "Summarize conversation";
  };

  const getBadgeColor = () => {
    if (contextPercentage >= CONTEXT_WARNING_THRESHOLDS.HIGH)
      return theme.palette.error.main;
    if (contextPercentage >= CONTEXT_WARNING_THRESHOLDS.MEDIUM)
      return theme.palette.warning.main;
    if (contextPercentage >= CONTEXT_WARNING_THRESHOLDS.LOW)
      return theme.palette.info.main;
    return theme.palette.primary.main;
  };

  return (
    <Tooltip title={getTooltipText()} arrow>
      <span>
        <Badge
          variant="dot"
          color="error"
          invisible={
            !showBadge || contextPercentage < CONTEXT_WARNING_THRESHOLDS.LOW
          }
          sx={{
            "& .MuiBadge-badge": {
              backgroundColor: getBadgeColor(),
            },
          }}
        >
          <IconButton
            onClick={onSummarize}
            disabled={disabled || isSummarizing}
            size="small"
            sx={{
              color: theme.palette.primary.main,
              "&:hover": {
                backgroundColor:
                  contextPercentage >= CONTEXT_WARNING_THRESHOLDS.LOW
                    ? `${getBadgeColor()}15`
                    : undefined,
              },
            }}
          >
            {isSummarizing ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              <AutoAwesomeIcon fontSize="small" />
            )}
          </IconButton>
        </Badge>
      </span>
    </Tooltip>
  );
};

export default SummarizeButton;
