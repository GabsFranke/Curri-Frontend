"use client";

import React from "react";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import CloseIcon from "@mui/icons-material/Close";
import HistoryIcon from "@mui/icons-material/History";
import type { Theme } from "@mui/material/styles";

import CurriMark from "@/components/dashboard/shell/CurriMark";
import { getShellRoute } from "@/components/dashboard/shell/shellRoutes";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { CV_LIST_KEY } from "@/hooks/useCvList";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useTemplateData } from "@/hooks/useTemplateData";
import { fetcherCvs } from "@/lib/swrFetchers";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore } from "@/store/chatStore";
import { isRunning, liveStateOf, type LiveState } from "../sessionStatus";

/** The header's height, the same as the top bar's. */
export const CHAT_HEADER_HEIGHT = 56;

/** What the chat is about: the CV (its name before " - ", as in "Stripe - Frontend Engineer") or template the page edits, else "Curri": the top bar button names the thing (Chat), the panel names who you talk to. */
function useChatTitle(): { name: string; kind: string | null } {
  const route = getShellRoute(usePathname() ?? "");
  const cvId = route.isWorkspace && route.section === "cvs" ? route.entityId : null;
  const templateId = route.isWorkspace && route.section === "templates" ? route.entityId : null;
  const { data: cvs } = useSWR<CvMetadata[]>(cvId ? CV_LIST_KEY : null, fetcherCvs);
  const { template } = useTemplateData(templateId);
  if (cvId) {
    const cv = cvs?.find((item) => item.id === cvId);
    if (cv) return { name: cv.cv_name?.split(" - ")[0] || "Untitled CV", kind: "CV" };
  }
  if (templateId && template) return { name: template.name, kind: "template" };
  return { name: "Curri", kind: null };
}

const LIVE_LABELS: Record<LiveState, string> = {
  live: "Live",
  reconnecting: "Reconnecting",
  offline: "Offline",
  failed: "Failed",
};

const LIVE_TITLES: Record<LiveState, string> = {
  live: "Connected",
  reconnecting: "Reconnecting to Curri",
  offline: "Offline: Curri picks up again when you are back online",
  failed: "The run stopped with an error",
};

const LIVE_COLORS: Record<LiveState, string> = {
  live: "success.main",
  reconnecting: "warning.main",
  offline: "error.main",
  failed: "error.main",
};

const iconButtonSx = (theme: Theme) => ({
  width: 34,
  height: 34,
  borderRadius: `${theme.tokens.radius.sm + 2}px`,
  color: "text.secondary",
  "&:hover": { bgcolor: "background.alternate", color: "text.primary" },
});

interface ChatPanelHeaderProps {
  onNewChat: () => void;
  historyOpen: boolean;
  onHistoryToggle: () => void;
  onClose: () => void;
  historyButtonRef?: React.Ref<HTMLButtonElement>;
}

/**
 * The chat's one header row: the mark, what the chat is about, the
 * connection dot, New chat, History (with a count of chats running in the
 * background) and Close.
 */
export default function ChatPanelHeader({ onNewChat, historyOpen, onHistoryToggle, onClose, historyButtonRef }: ChatPanelHeaderProps) {
  const title = useChatTitle();
  const { isOnline } = useNetworkStatus();
  const focusedSessionId = useChatSessionStore((state) => state.focusedSessionId);
  const activeSessionIds = useChatSessionStore((state) => state.activeSessionIds);
  const focusedState = useChatStore((state) => (focusedSessionId ? state.sessions[focusedSessionId]?.streamState : undefined));
  const backgroundRuns = useChatStore(
    (state) => activeSessionIds.filter((id) => id !== focusedSessionId && isRunning(state.sessions[id]?.streamState)).length
  );
  const live = liveStateOf(focusedState, isOnline);

  return (
    <Box
      component="header"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        height: CHAT_HEADER_HEIGHT,
        flexShrink: 0,
        pl: 2,
        pr: 1.25,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <CurriMark size="sm" />
      {/* A long name shortens; what it is ("· CV") always shows. */}
      <Typography variant="body2" component="h2" sx={{ display: "flex", fontWeight: 600, minWidth: 0, flex: 1, m: 0, whiteSpace: "nowrap" }}>
        <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
          {title.name}
        </Box>
        {title.kind && (
          <Box component="span" sx={{ flex: "none", color: "text.secondary", fontWeight: 400 }}>
            {`\u00a0· ${title.kind}`}
          </Box>
        )}
      </Typography>
      <Box
        role="status"
        title={LIVE_TITLES[live]}
        data-live={live}
        sx={(theme) => ({
          ...theme.typography.caption,
          display: "inline-flex",
          alignItems: "center",
          gap: 0.75,
          flexShrink: 0,
          mr: 0.5,
          fontFamily: theme.tokens.font.mono,
          fontWeight: 500,
          color: "text.secondary",
        })}
      >
        <Box
          component="span"
          aria-hidden="true"
          sx={(theme) => ({
            width: 7,
            height: 7,
            borderRadius: "50%",
            bgcolor: LIVE_COLORS[live],
            transition: `background-color ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
          })}
        />
        {LIVE_LABELS[live]}
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
      <Tooltip title="New chat">
        <IconButton aria-label="New chat" onClick={onNewChat} sx={iconButtonSx}>
          <AddCommentOutlinedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Tooltip title={backgroundRuns > 0 ? `Chat history: ${backgroundRuns} running` : "Chat history"}>
        <IconButton
          ref={historyButtonRef}
          aria-label={backgroundRuns > 0 ? `Chat history, ${backgroundRuns} running in the background` : "Chat history"}
          aria-expanded={historyOpen}
          aria-controls={historyOpen ? "chat-history" : undefined}
          onClick={onHistoryToggle}
          sx={(theme) => ({
            ...iconButtonSx(theme),
            ...(historyOpen && { color: "primary.text", bgcolor: "primary.soft", "&:hover": { bgcolor: "primary.soft" } }),
          })}
        >
          <Badge
            badgeContent={backgroundRuns}
            color="primary"
            invisible={backgroundRuns === 0}
            data-testid="history-badge"
            sx={(theme) => ({ "& .MuiBadge-badge": { ...theme.typography.caption, fontFamily: theme.tokens.font.mono, minWidth: 16, height: 16, px: 0.5 } })}
          >
            <HistoryIcon fontSize="small" />
          </Badge>
        </IconButton>
      </Tooltip>
      <Tooltip title="Close chat">
        <IconButton aria-label="Close chat" onClick={onClose} sx={iconButtonSx}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      </Box>
    </Box>
  );
}
