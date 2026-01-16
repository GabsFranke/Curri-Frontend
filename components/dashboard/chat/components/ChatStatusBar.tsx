"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import Collapse from "@mui/material/Collapse";
import Chip from "@mui/material/Chip";
import { useTheme, alpha, keyframes } from "@mui/material/styles";
import { ContextGroup } from "@/types/context-gathering.types";
import { ContextGatheringItem } from "./ContextGatheringItem";

interface ChatStatusBarProps {
  statusMessage: string | null;
  subStatusMessage: string | null;
  isVisible: boolean;
  isWaitingForUser: boolean;
  contextGroups: ContextGroup[];
}

const pulseAnimation = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
`;

const slideIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

/**
 * Unified ChatStatusBar with clean design and proper state management
 */
const ChatStatusBar: React.FC<ChatStatusBarProps> = ({
  statusMessage,
  subStatusMessage,
  isVisible,
  isWaitingForUser,
  contextGroups,
}) => {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);

  const hasContext = contextGroups.length > 0;
  const isProcessing = isVisible && statusMessage;
  const showBar = isProcessing || hasContext || isWaitingForUser;

  if (!showBar) {
    return null;
  }

  return (
    <Box
      sx={{
        borderTop: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`,
        backgroundColor: alpha(theme.palette.primary.main, 0.08),
        backdropFilter: "blur(8px)",
        animation: `${slideIn} 0.3s ease-out`,
      }}
    >
      {/* Main Bar */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          px: 2,
          py: 1.5,
          cursor: hasContext ? "pointer" : "default",
          transition: "background-color 0.2s ease",
          "&:hover": hasContext
            ? {
                backgroundColor: alpha(theme.palette.action.hover, 0.3),
              }
            : {},
        }}
        onClick={hasContext ? () => setExpanded(!expanded) : undefined}
      >
        {/* Left: Status */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flex: 1, minWidth: 0 }}>
          {(isProcessing || isWaitingForUser) && (
            <>
              {isWaitingForUser ? (
                // Waiting state: show pause icon instead of spinner
                <Box
                  sx={{
                    width: 14,
                    height: 14,
                    borderRadius: "50%",
                    border: `2px solid ${theme.palette.warning.main}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Box
                    sx={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      backgroundColor: theme.palette.warning.main,
                      animation: `${pulseAnimation} 1.5s ease-in-out infinite`,
                    }}
                  />
                </Box>
              ) : (
                <CircularProgress
                  size={14}
                  thickness={5}
                  sx={{
                    color: theme.palette.primary.main,
                    flexShrink: 0,
                  }}
                />
              )}
              <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25, flex: 1, minWidth: 0 }}>
                <Typography
                  variant="body2"
                  sx={{
                    fontSize: "0.8125rem",
                    color: isWaitingForUser ? theme.palette.warning.main : theme.palette.text.secondary,
                    fontWeight: 500,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    animation: isWaitingForUser ? `${pulseAnimation} 1.5s ease-in-out infinite` : `${pulseAnimation} 2s ease-in-out infinite`,
                  }}
                >
                  {statusMessage}
                </Typography>
                {subStatusMessage && (
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: "0.75rem",
                      color: theme.palette.text.disabled,
                      fontWeight: 400,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      fontStyle: "italic",
                    }}
                  >
                    {subStatusMessage}
                  </Typography>
                )}
              </Box>
            </>
          )}

          {!isProcessing && !isWaitingForUser && hasContext && (
            <Typography
              variant="body2"
              sx={{
                fontSize: "0.8125rem",
                fontWeight: 500,
                color: theme.palette.text.primary,
              }}
            >
              Context gathered
            </Typography>
          )}
        </Box>

        {/* Right: Context chips */}
        {hasContext && (
          <Box 
            sx={{ 
              display: "flex", 
              alignItems: "center", 
              gap: 0.75, 
              flexShrink: 0,
              maxWidth: { xs: "60%", sm: "70%" },
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.75,
                flexWrap: "wrap",
                justifyContent: "flex-end",
              }}
            >
              {contextGroups.slice(0, 3).map((group, index) => (
                <Chip
                  key={`${group.category}-${index}`}
                  label={`${group.category} (${group.items.length})`}
                  size="small"
                  sx={{
                    height: 22,
                    fontSize: "0.75rem",
                    fontWeight: 500,
                    backgroundColor: alpha(theme.palette.primary.main, 0.08),
                    color: theme.palette.text.primary,
                    border: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`,
                    transition: "all 0.2s ease",
                    "& .MuiChip-label": {
                      px: 1,
                    },
                    "&:hover": {
                      backgroundColor: alpha(theme.palette.primary.main, 0.12),
                      borderColor: alpha(theme.palette.primary.main, 0.3),
                    },
                  }}
                />
              ))}
              {contextGroups.length > 3 && (
                <Chip
                  label={`+${contextGroups.length - 3}`}
                  size="small"
                  sx={{
                    height: 22,
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    backgroundColor: alpha(theme.palette.text.secondary, 0.08),
                    color: theme.palette.text.secondary,
                    border: `1px solid ${alpha(theme.palette.text.secondary, 0.2)}`,
                    "& .MuiChip-label": {
                      px: 1,
                    },
                  }}
                />
              )}
            </Box>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "transform 0.2s ease",
                transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
                flexShrink: 0,
                ml: 0.5,
              }}
            >
              <Box
                component="svg"
                sx={{ 
                  width: 16, 
                  height: 16, 
                  color: theme.palette.text.secondary,
                  opacity: 0.7,
                  transition: "opacity 0.2s ease",
                  "&:hover": {
                    opacity: 1,
                  },
                }}
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M7 10l5 5 5-5z" />
              </Box>
            </Box>
          </Box>
        )}
      </Box>

      {/* Expanded Details */}
      {hasContext && (
        <Collapse in={expanded} timeout={300}>
          <Box
            sx={{
              borderTop: `1px solid ${theme.palette.divider}`,
              px: 2,
              py: 2,
              maxHeight: "200px",
              overflowY: "auto",
              backgroundColor: alpha(theme.palette.background.default, 0.5),
              "&::-webkit-scrollbar": {
                width: "6px",
              },
              "&::-webkit-scrollbar-track": {
                backgroundColor: "transparent",
              },
              "&::-webkit-scrollbar-thumb": {
                backgroundColor: alpha(theme.palette.text.secondary, 0.2),
                borderRadius: "3px",
                "&:hover": {
                  backgroundColor: alpha(theme.palette.text.secondary, 0.3),
                },
              },
            }}
          >
            {contextGroups.map((group, index) => (
              <Box
                key={`${group.category}-${index}`}
                sx={{
                  mb: 2.5,
                  "&:last-child": { mb: 0 },
                  animation: `${slideIn} 0.3s ease-out ${index * 0.05}s both`,
                }}
              >
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: 600,
                    mb: 1.5,
                    color: theme.palette.text.primary,
                    fontSize: "0.8125rem",
                    letterSpacing: "0.01em",
                  }}
                >
                  {group.category}
                </Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  {group.items.map((item, itemIndex) => (
                    <ContextGatheringItem key={`${item.id}-${itemIndex}`} item={item} />
                  ))}
                </Box>
              </Box>
            ))}
          </Box>
        </Collapse>
      )}
    </Box>
  );
};

export default ChatStatusBar;
