"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { useTheme } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import { format } from "date-fns";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";

const ErrorMessage: React.FC<MessageComponentProps> = ({
  message,
  showTimestamp = false,
}) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "center",
        my: 1,
        width: "100%",
      }}
    >
      <Alert
        severity="error"
        icon={<ErrorOutlineIcon fontSize="inherit" />}
        sx={{
          width: "100%",
          maxWidth: "calc(100% - 16px)",
          boxSizing: "border-box",
          borderRadius: theme.shape.borderRadius,
          alignItems: "flex-start",
          "& .MuiAlert-message": {
            width: "100%",
          },
        }}
      >
        <AlertTitle sx={{ fontWeight: "bold" }}>Error</AlertTitle>
        <Typography
          variant="body2"
          sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
        >
          {typeof message.content === 'string' ? message.content : JSON.stringify(message.content)}
        </Typography>
        {showTimestamp && message.timestamp && (
          <Typography
            variant="caption"
            display="block"
            textAlign="right"
            sx={{
              fontSize: "0.7rem",
              color: theme.palette.error.contrastText,
              opacity: 0.8,
              mt: 0.5,
            }}
          >
            {format(new Date(message.timestamp), "p")}
          </Typography>
        )}
      </Alert>
    </Box>
  );
};

export default ErrorMessage;
