"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import { format } from "date-fns";

interface UserMessageProps extends MessageComponentProps {
  isLastInGroup?: boolean;
}

const UserMessage: React.FC<UserMessageProps> = ({
  message,
  showTimestamp = true,
  isLastInGroup = false,
}) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "flex-end",
        mb: isLastInGroup ? 1.5 : 0.25,
        maxWidth: "100%",
      }}
    >
      <Box
        sx={{
          maxWidth: "75%",
          textAlign: "right",
        }}
      >
        <Typography
          variant="body2"
          sx={{
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            color: theme.palette.text.primary,
            lineHeight: 1.5,
            fontWeight: 500,
          }}
        >
          {typeof message.content === "string"
            ? message.content
            : JSON.stringify(message.content)}
        </Typography>

        {showTimestamp && message.timestamp && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              textAlign: "right",
              fontSize: "0.7rem",
              color: theme.palette.text.secondary,
              opacity: 0.6,
              mt: 0.25,
            }}
          >
            {format(new Date(message.timestamp), "p")}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default UserMessage;
