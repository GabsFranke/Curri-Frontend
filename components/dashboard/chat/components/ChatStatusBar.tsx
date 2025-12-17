"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import { useTheme, alpha } from "@mui/material/styles";
import Collapse from "@mui/material/Collapse";

interface ChatStatusBarProps {
  statusMessage: string | null;
  isVisible: boolean;
}

/**
 * ChatStatusBar displays the current agent activity in a fixed bar above the chat input.
 * Shows user_facing_msg from route_to calls while the agent is processing.
 */
const ChatStatusBar: React.FC<ChatStatusBarProps> = ({
  statusMessage,
  isVisible,
}) => {
  const theme = useTheme();

  return (
    <Collapse in={isVisible && !!statusMessage} timeout={300}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: { xs: 1.5, sm: 2 },
          py: { xs: 1, sm: 1.25 },
          backgroundColor: alpha(theme.palette.primary.main, 0.08),
          borderTop: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`,
          backdropFilter: "blur(8px)",
          transition: "all 0.3s ease-in-out",
          maxHeight: "60px",
          overflow: "hidden",
        }}
      >
        <CircularProgress
          size={16}
          thickness={4}
          sx={{
            color: theme.palette.primary.main,
            flexShrink: 0,
          }}
        />
        <Typography
          variant="body2"
          sx={{
            fontSize: { xs: "0.75rem", sm: "0.8125rem" },
            color: theme.palette.text.primary,
            fontWeight: 500,
            lineHeight: 1.4,
            flex: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
          }}
        >
          {statusMessage}
        </Typography>
      </Box>
    </Collapse>
  );
};

export default ChatStatusBar;
