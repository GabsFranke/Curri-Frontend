"use client";

import React, { useState, useEffect } from "react";
import { Box, Typography, IconButton, Collapse, useTheme } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

interface ContextWarningBannerProps {
  severity: "low" | "medium" | "high";
  percentage: number;
  onDismiss?: () => void;
}

const ContextWarningBanner: React.FC<ContextWarningBannerProps> = ({
  severity,
  percentage,
  onDismiss,
}) => {
  const theme = useTheme();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    setTimeout(() => {
      onDismiss?.();
    }, 200);
  };

  const getContent = () => {
    const displayPercentage = Math.min(Math.round(percentage), 100);

    switch (severity) {
      case "low":
        return {
          icon: "💡",
          message: `${displayPercentage}% context used. Tip: Keep conversations short to save credits.`,
        };
      case "medium":
        return {
          icon: "⚠️",
          message: `${displayPercentage}% context used. Reminder: Consider new chat or summarize soon.`,
        };
      case "high":
        return {
          icon: "🚨",
          message: `This conversation has grown too long for this agent. Start a new one or summarize.`,
        };
    }
  };

  const content = getContent();

  return (
    <Collapse in={isVisible} timeout={200}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          px: 1.5,
          py: 0.75,
          borderBottom: `1px solid ${theme.palette.divider}`,
          backgroundColor: theme.palette.background.default,
        }}
      >
        <Typography sx={{ fontSize: "0.875rem", lineHeight: 1 }}>
          {content.icon}
        </Typography>
        <Typography
          variant="body2"
          sx={{
            fontSize: "0.8125rem",
            color: theme.palette.text.secondary,
            flexGrow: 1,
          }}
        >
          {content.message}
        </Typography>
        <IconButton
          aria-label="dismiss"
          size="small"
          onClick={handleDismiss}
          sx={{
            p: 0.25,
            color: theme.palette.text.disabled,
            "&:hover": {
              color: theme.palette.text.secondary,
              backgroundColor: theme.palette.action.hover,
            },
          }}
        >
          <CloseIcon sx={{ fontSize: "1rem" }} />
        </IconButton>
      </Box>
    </Collapse>
  );
};

export default ContextWarningBanner;
