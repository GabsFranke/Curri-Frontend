"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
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
        my: 1,
        px: 2,
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          color: theme.palette.text.secondary,
          maxWidth: "90%",
          textAlign: "center",
        }}
      >
        <InfoOutlinedIcon sx={{ fontSize: "1rem", opacity: 0.7 }} />
        <Typography
          variant="caption"
          component="div"
          sx={{
            whiteSpace: "pre-wrap",
            flexGrow: 1,
            fontSize: "0.8rem",
            fontStyle: "italic",
          }}
        >
          {typeof message.content === 'string' ? message.content : JSON.stringify(message.content)}
        </Typography>
        {showTimestamp && message.timestamp && (
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.7rem",
              color: theme.palette.text.disabled,
              ml: 1,
              whiteSpace: "nowrap",
            }}
          >
            {format(new Date(message.timestamp), "p")}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default SystemMessage;
