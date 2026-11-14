"use client";

import React, { useState, ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
import CircularProgress from "@mui/material/CircularProgress";
import { useTheme, alpha } from "@mui/material/styles";
import { timeOfDay } from "../../clockText";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import UnfoldLessIcon from "@mui/icons-material/UnfoldLess";

export interface SystemMessageProps {
  icon: ReactNode;
  label: string;
  children?: ReactNode;
  timestamp?: string | Date;
  showTimestamp?: boolean;
  state?: "loading" | "success" | "error" | "info";
  defaultExpanded?: boolean;
  collapsible?: boolean;
}

const SystemMessage: React.FC<SystemMessageProps> = ({
  icon,
  label,
  children,
  timestamp,
  showTimestamp = true,
  state = "info",
  defaultExpanded = false,
  collapsible = true,
}) => {
  const t = useTranslations("chat");
  const locale = useLocale();
  const theme = useTheme();
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const handleToggle = () => {
    if (collapsible) {
      setIsExpanded(!isExpanded);
    }
  };

  const getStateColor = () => {
    switch (state) {
      case "loading":
        return theme.palette.info.main;
      case "success":
        return theme.palette.success.main;
      case "error":
        return theme.palette.error.main;
      case "info":
      default:
        return theme.palette.primary.main;
    }
  };

  const stateColor = getStateColor();
  const shouldShowExpandButton = collapsible && children;

  return (
    <Box
      sx={{
        width: "100%",
        mb: 1.5,
      }}
    >
      {/* System message chip header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.5,
        }}
      >
        <Chip
          icon={
            state === "loading" ? (
              <CircularProgress size={12} sx={{ color: stateColor }} />
            ) : (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  color: stateColor,
                }}
              >
                {icon}
              </Box>
            )
          }
          label={label}
          size="small"
          variant="outlined"
          sx={{
            justifyContent: "flex-start",
            fontSize: theme.typography.caption.fontSize,
            height: "24px",
            width: "100%",
            py: 1.5,
            borderRadius: theme.spacing(0.5),
            borderColor: alpha(stateColor, 0.3),
            color: theme.palette.text.secondary,
            backgroundColor: alpha(stateColor, 0.05),
            "& .MuiChip-icon": {
              fontSize: theme.typography.body2.fontSize,
              ml: 0.5,
            },
          }}
        />

        {shouldShowExpandButton && (
          <IconButton
            size="small"
            onClick={handleToggle}
            sx={{
              color: theme.palette.text.secondary,
              p: 0.25,
              opacity: 0.6,
              "&:hover": {
                opacity: 1,
              },
            }}
            title={isExpanded ? t("system.collapse") : t("system.expand")}
          >
            {isExpanded ? (
              <UnfoldLessIcon fontSize="small" />
            ) : (
              <UnfoldMoreIcon fontSize="small" />
            )}
          </IconButton>
        )}
      </Box>

      {/* Collapsible content */}
      {children && (
        <Collapse in={isExpanded}>
          <Box
            sx={{
              mt: 1,
              p: 2,
              borderRadius: 1,
              backgroundColor: alpha(stateColor, 0.03),
              border: `1px solid ${alpha(stateColor, 0.15)}`,
            }}
          >
            {children}
          </Box>
        </Collapse>
      )}

      {/* Timestamp */}
      {showTimestamp && timestamp && (
        <Typography
          variant="caption"
          sx={{
            display: "block",
            color: theme.palette.text.secondary,
            opacity: 0.6,
            mt: 0.25,
            ml: isExpanded ? 0 : 1,
          }}
        >
          {timeOfDay(new Date(timestamp), locale)}
        </Typography>
      )}
    </Box>
  );
};

export default SystemMessage;
