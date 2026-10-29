"use client";

import React from "react";
import dynamic from "next/dynamic";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import FocusTrap from "@mui/material/Unstable_TrapFocus";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";

import CurriMark from "./CurriMark";
import { CHAT_TOGGLE_ID, TOP_BAR_HEIGHT } from "./DashboardTopBar";

// Loaded on demand: the chat is the largest part of the dashboard.
const ChatWindowManager = dynamic(() => import("@/components/dashboard/chat/ChatWindowManager"), {
  ssr: false,
  loading: () => (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%" }}>
      <CircularProgress size={24} />
    </Box>
  ),
});

export const CHAT_PANEL_WIDTH = 400;

interface ChatPanelProps {
  open: boolean;
  onClose: () => void;
  /** `side`: a column next to the main one. `sheet`: full screen, on phones. */
  variant: "side" | "sheet";
}

/**
 * The chat panel. It stays mounted while closed (hidden), so a running
 * stream and the open sessions survive closing it. On phones it is a modal
 * sheet: a dialog that traps focus, closes on Escape and hands focus back to
 * the top bar's chat toggle.
 */
export default function ChatPanel({ open, onClose, variant }: ChatPanelProps) {
  const isSheet = variant === "sheet";

  // Focus goes back to the toggle once the panel has closed (and the focus
  // trap has let go), not at the click: the trap would pull it back.
  const restoreFocus = React.useRef(false);
  React.useEffect(() => {
    if (!open && restoreFocus.current) {
      restoreFocus.current = false;
      document.getElementById(CHAT_TOGGLE_ID)?.focus();
    }
  }, [open]);

  const close = () => {
    restoreFocus.current = open;
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (isSheet && open && event.key === "Escape" && !event.defaultPrevented) {
      event.stopPropagation();
      close();
    }
  };

  return (
    <FocusTrap open={open && isSheet} disableRestoreFocus>
      <Box
        // A modal sheet is a dialog; the side column is a complementary region.
        role={isSheet ? "dialog" : "complementary"}
        aria-modal={isSheet && open ? true : undefined}
        id="curri-chat"
        aria-label="Curri chat"
        className="chat-panel"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        sx={(theme) => ({
          display: open ? "flex" : "none",
          flexDirection: "column",
          minWidth: 0,
          minHeight: 0,
          bgcolor: "background.default",
          outline: "none",
          ...(isSheet
            ? { position: "fixed", inset: 0, zIndex: theme.zIndex.modal, height: "100dvh" }
            : { width: CHAT_PANEL_WIDTH, flexShrink: 0, height: "100%", borderLeft: 1, borderColor: "divider" }),
        })}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            height: TOP_BAR_HEIGHT,
            flexShrink: 0,
            pl: 2,
            pr: 1.25,
            borderBottom: 1,
            borderColor: "divider",
          }}
        >
          <CurriMark size="sm" />
          <Typography variant="subtitle2" component="h2" sx={{ fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>
            Curri
          </Typography>
          <Tooltip title="Close chat">
            <IconButton aria-label="Close chat" onClick={close} size="small" sx={{ color: "text.secondary" }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
        <Box sx={{ flex: 1, minHeight: 0 }}>
          <ChatWindowManager />
        </Box>
      </Box>
    </FocusTrap>
  );
}
