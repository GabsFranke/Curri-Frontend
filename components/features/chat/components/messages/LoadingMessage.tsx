"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Avatar from "@mui/material/Avatar";
import { useTheme } from "@mui/material/styles";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import CircularProgress from "@mui/material/CircularProgress";

interface LoadingMessageProps {
  showAvatar?: boolean;
  agentName?: string;
}

const LoadingMessage: React.FC<LoadingMessageProps> = ({
  showAvatar = true,
  agentName = "Agent",
}) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "flex-start",
        mb: 1,
        alignItems: "center",
      }}
    >
      {showAvatar && (
        <Avatar
          sx={{
            bgcolor: theme.palette.secondary.main,
            color: theme.palette.secondary.contrastText,
            width: 32,
            height: 32,
            mr: 1.5,
          }}
        >
          <SmartToyIcon sx={{ fontSize: "1.25rem" }} />
        </Avatar>
      )}
      <Paper
        elevation={0}
        sx={{
          p: 1.5,
          backgroundColor: "transparent",
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        <CircularProgress
          size={20}
          sx={{ color: theme.palette.text.secondary }}
        />
        <Typography
          variant="body2"
          sx={{ color: theme.palette.text.secondary }}
        >
          {agentName} is thinking...
        </Typography>
      </Paper>
    </Box>
  );
};

export default LoadingMessage;
