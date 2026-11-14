"use client";

import React from "react";
import { useLocale } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { MessageComponentProps } from "../../types/chat.types";
import { timeOfDay } from "../../clockText";
import { attachmentsOf } from "../../attachments";
import { messageInSx } from "../turn/CurriRow";
import MessageAttachment from "./MessageAttachment";

interface UserMessageProps extends MessageComponentProps {
  isLastInGroup?: boolean;
  /** Under the text, inside the bubble: the context the message carried. */
  context?: React.ReactNode;
  /** Fades in as it arrives (off with reduced motion). */
  animate?: boolean;
}

/** The user's message: a bubble on the right with its attachments, its text and the context it carried. */
const UserMessage: React.FC<UserMessageProps> = ({
  message,
  context,
  animate = false,
}) => {
  const locale = useLocale();
  const theme = useTheme();
  const attachments = attachmentsOf(message.metadata);

  return (
    <Box
      data-testid="user-message"
      title={message.timestamp ? timeOfDay(new Date(message.timestamp), locale) : undefined}
      sx={[
        (theme) => ({
          alignSelf: "flex-end",
          flexShrink: 0,
          maxWidth: "86%",
          minWidth: 0,
          px: 1.5,
          py: 1,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.alternate",
          borderRadius: `${theme.tokens.radius.md + 2}px ${theme.tokens.radius.md + 2}px ${theme.tokens.radius.sm - 2}px ${theme.tokens.radius.md + 2}px`,
        }),
        messageInSx(animate),
      ]}
    >
      <Box sx={{ textAlign: "left" }}>
        {/* One attachment shows as it always did, several as a row of thumbnails and file chips */}
        {attachments.length === 1 && (
          <Box sx={{ mb: 1 }}>
            <MessageAttachment attachment={attachments[0]} />
          </Box>
        )}
        {attachments.length > 1 && (
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1, mb: 1 }}>
            {attachments.map((attachment, index) => (
              <MessageAttachment key={`${attachment.storageKey || attachment.tempUrl}-${index}`} attachment={attachment} thumbnail />
            ))}
          </Box>
        )}

        {/* Message text */}
        {message.content &&
          (typeof message.content !== "string" ||
            message.content.trim() !== "") && (
            <Typography
              variant="body2"
              sx={{
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                color: theme.palette.text.primary,
              }}
            >
              {typeof message.content === "string"
                ? message.content
                : JSON.stringify(message.content)}
            </Typography>
          )}

        {context}
      </Box>
    </Box>
  );
};

export default UserMessage;
