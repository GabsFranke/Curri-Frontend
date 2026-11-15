"use client";

import React from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { MessageComponentProps } from "../../types/chat.types";

interface ErrorMessageProps extends MessageComponentProps {
  /** `warning` for a passing problem (the connection dropped and Curri waits for it). */
  tone?: "error" | "warning";
  /** The heading over the text. */
  title?: string;
}

/** A failed step or run, in Curri's column: a tinted block with a heading and the text. */
const ErrorMessage: React.FC<ErrorMessageProps> = ({ message, tone = "error", title }) => {
  const t = useTranslations("chat");
  return (
  <Box
    role="alert"
    sx={(theme) => ({
      px: 1.25,
      py: 1,
      border: 1,
      borderColor: `${tone}.line`,
      bgcolor: `${tone}.soft`,
      borderRadius: `${theme.tokens.radius.md}px`,
    })}
  >
    <Typography variant="caption" component="div" sx={{ color: `${tone}.text`, fontWeight: 600 }}>
      {title ?? t("errorMessage.title")}
    </Typography>
    <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word", color: "text.primary" }}>
      {typeof message.content === "string" ? message.content : JSON.stringify(message.content)}
    </Typography>
  </Box>
  );
};

export default ErrorMessage;
