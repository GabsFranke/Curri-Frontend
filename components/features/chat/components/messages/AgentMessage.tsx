"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Avatar from "@mui/material/Avatar";
import { useTheme } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import { format } from "date-fns";
import SmartToyIcon from "@mui/icons-material/SmartToy";

const AgentMessage: React.FC<MessageComponentProps> = ({
  message,
  showTimestamp = true,
  showAvatar = true,
}) => {
  const theme = useTheme();

  const getAvatarContent = () => {
    return <SmartToyIcon sx={{ fontSize: "1.25rem" }} />;
  };

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "flex-start",
        mb: 1,
        alignItems: "flex-start",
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
            mt: 0.5,
          }}
        >
          {getAvatarContent()}
        </Avatar>
      )}
      <Paper
        elevation={1}
        sx={{
          p: 1.5,
          backgroundColor: theme.palette.background.paper,
          color: theme.palette.text.primary,
          borderRadius: "4px 16px 16px 16px",
          maxWidth: "80%",
          wordBreak: "break-word",
          border: `1px solid ${theme.palette.divider}`,
          position: "relative",
        }}
      >
        <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
          {typeof message.content === 'string' ? message.content : JSON.stringify(message.content)}
        </Typography>
        {showTimestamp && message.timestamp && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              textAlign: "right",
              fontSize: "0.7rem",
              color: theme.palette.text.secondary,
              mt: 0.5,
            }}
          >
            {format(new Date(message.timestamp), "p")}
          </Typography>
        )}
      </Paper>
    </Box>
  );
};

export default AgentMessage;
