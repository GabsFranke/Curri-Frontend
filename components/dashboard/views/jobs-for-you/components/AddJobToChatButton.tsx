"use client";

import { CircularProgress, IconButton, Tooltip } from "@mui/material";
import { useTranslations } from "next-intl";
import ChatIcon from "@mui/icons-material/Chat";
import type { FeedItem } from "@/types/jobs.types";
import { useAddJobToChat } from "../hooks/useAddJobToChat";

export interface AddJobToChatButtonProps {
  item: FeedItem;
  /** After the job was added and the chat opened. */
  onAdded?: () => void;
}

/**
 * "Add to Chat" icon button, like the CV cards': adds the job (its full
 * text) to the chat's context and opens the chat ({@link useAddJobToChat}).
 * The click never reaches the card (no drawer opens). While the full
 * posting loads, a small spinner stands in for the icon and the button is
 * busy.
 */
export default function AddJobToChatButton({ item, onAdded }: AddJobToChatButtonProps) {
  const t = useTranslations("jobsForYou");
  const { adding, add } = useAddJobToChat(item, { onAdded });
  return (
    <Tooltip title={t("addJobToChatButton.label")}>
      <IconButton
        size="small"
        aria-label={t("addJobToChatButton.label")}
        aria-busy={adding || undefined}
        onClick={(event) => {
          event.stopPropagation();
          void add();
        }}
      >
        {adding ? <CircularProgress size={16} color="inherit" aria-hidden /> : <ChatIcon fontSize="small" />}
      </IconButton>
    </Tooltip>
  );
}
