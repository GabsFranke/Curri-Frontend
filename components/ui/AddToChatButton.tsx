"use client";

import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import { useTranslations } from "next-intl";
import { useSnackbar } from "@/hooks/useSnackbar";
import { MAX_CONTEXT_ITEMS, useChatContextStore, type ChatContextInput } from "@/store/chatContextStore";
import { useUiStore } from "@/store/uiStore";

export interface AddToChatButtonProps {
  /** The entity as chat context: a CV, job, template or profile entry. */
  item: ChatContextInput;
  size?: "small" | "medium";
  /** The entity's name for the button's accessible name ("Add Stripe to chat"), so each card's button reads apart. */
  label?: string;
}

/** What Add to chat does, for a menu item too: makes the entity the chat's context, opens the chat, says so (or that the chat is full). */
export function useAddToChat() {
  const addToContext = useChatContextStore((state) => state.addToContext);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const { showSnackbar } = useSnackbar();
  const t = useTranslations("common");
  const tContext = useTranslations("app.chatContext");
  return (item: ChatContextInput) => {
    const added = addToContext(item);
    setChatDrawerOpen(true);
    if (added) {
      showSnackbar(t("ui.addToChat.added", { label: item.label }), "success");
    } else {
      showSnackbar(tContext("full", { max: MAX_CONTEXT_ITEMS }), "warning");
    }
  };
}

/** Makes the entity the chat's context, opens the chat, and says so in a snackbar. */
export default function AddToChatButton({ item, size = "small", label }: AddToChatButtonProps) {
  const addToChat = useAddToChat();
  const t = useTranslations("common");

  return (
    <Tooltip title={t("ui.addToChat.tooltip")}>
      <IconButton
        size={size}
        aria-label={label ? t("ui.addToChat.labelled", { label }) : t("ui.addToChat.tooltip")}
        onClick={(event) => {
          event.stopPropagation();
          addToChat(item);
        }}
        sx={{ color: "text.secondary" }}
      >
        <AddCommentOutlinedIcon fontSize={size} />
      </IconButton>
    </Tooltip>
  );
}
