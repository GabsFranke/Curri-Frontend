"use client";

import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useChatContextStore, type ChatContextInput } from "@/store/chatContextStore";
import { useUiStore } from "@/store/uiStore";

export interface AddToChatButtonProps {
  /** The entity as chat context: a CV, job, template or profile entry. */
  item: ChatContextInput;
  size?: "small" | "medium";
}

/** Makes the entity the chat's context, opens the chat, and says so in a snackbar. */
export default function AddToChatButton({ item, size = "small" }: AddToChatButtonProps) {
  const addToContext = useChatContextStore((state) => state.addToContext);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const { showSnackbar } = useSnackbar();

  return (
    <Tooltip title="Add to chat">
      <IconButton
        size={size}
        aria-label="Add to chat"
        onClick={(event) => {
          event.stopPropagation();
          addToContext(item);
          setChatDrawerOpen(true);
          showSnackbar(`Added "${item.label}" to chat context`, "success");
        }}
        sx={{ color: "text.secondary" }}
      >
        <AddCommentOutlinedIcon fontSize={size} />
      </IconButton>
    </Tooltip>
  );
}
