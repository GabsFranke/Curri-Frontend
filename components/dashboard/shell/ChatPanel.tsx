"use client";

import dynamic from "next/dynamic";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";

import CurriMark from "./CurriMark";
import { TOP_BAR_HEIGHT } from "./DashboardTopBar";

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
 * stream and the open sessions survive closing it.
 */
export default function ChatPanel({ open, onClose, variant }: ChatPanelProps) {
  return (
    <Box
      component="aside"
      id="curri-chat"
      aria-label="Curri chat"
      className="chat-panel"
      sx={(theme) => ({
        display: open ? "flex" : "none",
        flexDirection: "column",
        minWidth: 0,
        minHeight: 0,
        bgcolor: "background.default",
        ...(variant === "side"
          ? { width: CHAT_PANEL_WIDTH, flexShrink: 0, height: "100%", borderLeft: 1, borderColor: "divider" }
          : { position: "fixed", inset: 0, zIndex: theme.zIndex.modal, height: "100dvh" }),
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
          <IconButton aria-label="Close chat" onClick={onClose} size="small" sx={{ color: "text.secondary" }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <ChatWindowManager />
      </Box>
    </Box>
  );
}
