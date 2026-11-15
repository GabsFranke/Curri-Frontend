"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Box, Typography, useTheme } from "@mui/material";
import { ChatContextItem } from "@/store/chatContextStore";
import { isHttpUrl } from "@/lib/jobs/jobUtils";

const DESCRIPTION_TRUNCATION_LENGTH = 150;

interface ChatContextDetailsProps {
  item: ChatContextItem;
  truncationLength?: number;
}

/**
 * ChatContextDetails Component
 *
 * Renders the detailed information for a chat context item (CV or Job).
 * Handles common fields like jobTitle, companyName, jobDescription, and jobPostUrl.
 */
const ChatContextDetails: React.FC<ChatContextDetailsProps> = ({
  item,
  truncationLength = DESCRIPTION_TRUNCATION_LENGTH,
}) => {
  const t = useTranslations("chat");
  const theme = useTheme();

  if (item.type === "line") {
    return (
      <Box>
        {typeof item.data.cvName === "string" && item.data.cvName !== "" && (
          <Typography
            variant="caption"
            component="div"
            sx={{
              color: "text.secondary",
              mb: 0.5
            }}>
            {t("contextDetails.from", { name: item.data.cvName })}
          </Typography>
        )}
        <Typography variant="body2">{String(item.data.lineText ?? "")}</Typography>
      </Box>
    );
  }

  if (item.type === "cv") {
    return (
      <>
        {item.data.cvName && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              mb: 0.25,
              color: theme.palette.text.secondary
            }}>
            <strong>{t("contextDetails.cv")}</strong> {item.data.cvName as string}
          </Typography>
        )}
        {item.data.jobTitle && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              mb: 0.25,
              color: theme.palette.text.secondary
            }}>
            <strong>{t("contextDetails.jobTitle")}</strong> {item.data.jobTitle as string}
          </Typography>
        )}
        {item.data.companyName && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              mb: 0.25,
              color: theme.palette.text.secondary
            }}>
            <strong>{t("contextDetails.company")}</strong> {item.data.companyName as string}
          </Typography>
        )}
        {item.data.jobDescription && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              mb: 0.25,
              color: theme.palette.text.secondary
            }}>
            <strong>{t("contextDetails.description")}</strong>{" "}
            {(item.data.jobDescription as string).length > truncationLength
              ? `${(item.data.jobDescription as string).substring(
                  0,
                  truncationLength
                )}...`
              : (item.data.jobDescription as string)}
          </Typography>
        )}
        {typeof item.data.jobPostUrl === "string" && isHttpUrl(item.data.jobPostUrl) && (
          <Typography
            variant="caption"
            component="a"
            href={item.data.jobPostUrl as string}
            target="_blank"
            rel="noopener noreferrer"
            sx={{
              display: "block",
              color: theme.palette.primary.main,
              textDecoration: "none",
              "&:hover": {
                textDecoration: "underline",
              },
            }}
          >
            {t("contextDetails.viewJobPost")}
          </Typography>
        )}
      </>
    );
  }

  if (item.type === "job") {
    return (
      <>
        {item.data.jobTitle && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              mb: 0.25,
              color: theme.palette.text.secondary
            }}>
            <strong>{t("contextDetails.jobTitle")}</strong> {item.data.jobTitle as string}
          </Typography>
        )}
        {item.data.companyName && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              mb: 0.25,
              color: theme.palette.text.secondary
            }}>
            <strong>{t("contextDetails.company")}</strong> {item.data.companyName as string}
          </Typography>
        )}
        {item.data.jobDescription && (
          <Typography
            variant="caption"
            sx={{
              display: "block",
              mb: 0.25,
              color: theme.palette.text.secondary
            }}>
            <strong>{t("contextDetails.description")}</strong>{" "}
            {(item.data.jobDescription as string).length > truncationLength
              ? `${(item.data.jobDescription as string).substring(
                  0,
                  truncationLength
                )}...`
              : (item.data.jobDescription as string)}
          </Typography>
        )}
        {typeof item.data.jobPostUrl === "string" && isHttpUrl(item.data.jobPostUrl) && (
          <Typography
            variant="caption"
            component="a"
            href={item.data.jobPostUrl as string}
            target="_blank"
            rel="noopener noreferrer"
            sx={{
              display: "block",
              color: theme.palette.primary.main,
              textDecoration: "none",
              "&:hover": {
                textDecoration: "underline",
              },
            }}
          >
            {t("contextDetails.viewJobPost")}
          </Typography>
        )}
      </>
    );
  }

  return null;
};

export default ChatContextDetails;
