"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { useTheme } from "@mui/material/styles";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ErrorIcon from "@mui/icons-material/Error";
import MarkdownRenderer from "@/lib/markdown/MarkdownRenderer";
import { MessageComponentProps } from "../../types/chat.types";
import BoundedArea from "../turn/BoundedArea";
import SystemMessage from "./SystemMessage";

export interface SummaryMessageProps extends MessageComponentProps {
  state?: "loading" | "success" | "error";
}

const SummaryMessage: React.FC<SummaryMessageProps> = ({
  message,
  showTimestamp = true,
  state = "success",
}) => {
  const t = useTranslations("chat");
  const theme = useTheme();

  const content =
    typeof message.content === "string"
      ? message.content
      : JSON.stringify(message.content);

  const getIcon = () => {
    switch (state) {
      case "success":
        return <AutoAwesomeIcon sx={{ fontSize: theme.typography.body2.fontSize }} />;
      case "error":
        return <ErrorIcon sx={{ fontSize: theme.typography.body2.fontSize }} />;
      default:
        return <AutoAwesomeIcon sx={{ fontSize: theme.typography.body2.fontSize }} />;
    }
  };

  const getLabel = () => {
    switch (state) {
      case "loading":
        return t("summary.loading");
      case "success":
        return t("summary.title");
      case "error":
        return t("summary.failed");
      default:
        return t("summary.title");
    }
  };

  const getState = (): "loading" | "success" | "error" | "info" => {
    return state;
  };

  return (
    <SystemMessage
      icon={getIcon()}
      label={getLabel()}
      timestamp={message.timestamp}
      showTimestamp={showTimestamp}
      state={getState()}
      defaultExpanded={false}
      collapsible={state !== "loading"}
    >
      {state !== "loading" && (
        <BoundedArea label={t("summary.areaLabel")}>
          <MarkdownRenderer
            content={content}
            className="summary-message-content"
            style={{
              fontSize: theme.typography.body2.fontSize,
              color:
                state === "error"
                  ? theme.palette.error.dark
                  : theme.palette.text.primary,
            }}
          />
        </BoundedArea>
      )}
    </SystemMessage>
  );
};

export default SummaryMessage;
