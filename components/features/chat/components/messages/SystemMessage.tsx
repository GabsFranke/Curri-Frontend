"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import { useTheme } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import { format } from "date-fns";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

const SystemMessage: React.FC<MessageComponentProps> = ({
  message,
  showTimestamp = false,
}) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "center",
        my: 1.5,
        px: 2,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          p: 1,
          backgroundColor:
            theme.palette.mode === "light"
              ? theme.palette.grey[200]
              : theme.palette.grey[800],
          color: theme.palette.text.secondary,
          borderRadius: theme.shape.borderRadius,
          maxWidth: "90%",
          textAlign: "center",
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        <InfoOutlinedIcon sx={{ fontSize: "1.1rem", opacity: 0.8 }} />
        <Typography
          variant="caption"
          component="div"
          sx={{
            whiteSpace: "pre-wrap",
            flexGrow: 1,
          }}
        >
          {typeof message.content === 'string' ? message.content : JSON.stringify(message.content)}
        </Typography>
        {showTimestamp && message.timestamp && (
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.65rem",
              color: theme.palette.text.disabled,
              ml: 1,
              whiteSpace: "nowrap",
            }}
          >
            {format(new Date(message.timestamp), "p")}
          </Typography>
        )}
      </Paper>
    </Box>
  );
};

export default SystemMessage;
