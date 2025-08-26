"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import { useTheme } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import { format } from "date-fns";

const UserMessage: React.FC<MessageComponentProps> = ({
  message,
  showTimestamp = true,
}) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "flex-end",
        mb: 1,
      }}
    >
      <Paper
        elevation={2}
        sx={{
          p: 1.5,
          backgroundColor: theme.palette.primary.main,
          color: theme.palette.primary.contrastText,
          borderRadius: "16px 16px 4px 16px",
          maxWidth: "80%",
          wordBreak: "break-word",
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
              color: theme.palette.primary.contrastText,
              opacity: 0.7,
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

export default UserMessage;
