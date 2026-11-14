"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";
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
import type { SessionData } from "@/hooks/useSession";
import { useTemplateData } from "@/hooks/useTemplateData";
import { fetcherCvs } from "@/lib/swrFetchers";
import { cvChatItem, templateChatItem, useChatContextStore, type ChatContextInput } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore } from "@/store/chatStore";
import { isRunning, liveStateOf, type LiveState } from "../sessionStatus";
import type { ChatMessage } from "../types/chat.types";
import { contextItemsFrom } from "./turn/turnModel";

const NO_MESSAGES: ChatMessage[] = [];

/** The header's height, the same as the top bar's. */
export const CHAT_HEADER_HEIGHT = 56;

/** True when the chat's own context names the item: its messages' notes, or the saved chat's active context. */
function chatKnows(item: ChatContextInput, messages: ChatMessage[], activeContext: unknown): boolean {
  const idField = item.type === "cv" ? "cvId" : "templateId";
  return [activeContext, ...messages.flatMap((message) => [message.metadata?.context, { items: message.metadata?.contextItems }])]
    .flatMap(contextItemsFrom)
    .some((known) => known.type === item.type && known.data[idField] === item.data[idField]);
}

/**
 * What the chat is about: the CV (its name before " - ", as in "Stripe - Frontend Engineer") or template the page edits, else "Curri": the top bar button names the thing (Chat), the panel names who you talk to.
 * The page's CV or template names the chat only when it is in the chat's context (a chip, or what the chat's messages or saved context say).
 * While the chat shown is empty it carries the page's CV or template as a chip: it follows the page, and a chip the user took out stays out.
 */
function useChatSubject(): { name: string; kind: string | null } {
  const route = getShellRoute(usePathname() ?? "");
  const cvId = route.isWorkspace && route.section === "cvs" ? route.entityId : null;
  const templateId = route.isWorkspace && route.section === "templates" ? route.entityId : null;
  const { data: cvs } = useSWR<CvMetadata[]>(cvId ? CV_LIST_KEY : null, fetcherCvs);
  const { template } = useTemplateData(templateId);
  const cv = cvId ? cvs?.find((entry) => entry.id === cvId) : undefined;
  const item = cv ? cvChatItem(cv) : templateId && template ? templateChatItem(template) : null;

  const items = useChatContextStore((state) => state.items);
  const dismissed = useChatContextStore((state) => state.dismissedPageItems);
  const focused = useChatSessionStore((state) => state.focusedSessionId);
  const messages = useChatStore((state) => (focused ? state.sessions[focused]?.messages : undefined)) ?? NO_MESSAGES;
  const busy = useChatStore((state) => !!focused && (state.sessions[focused]?.streamState ?? "idle") !== "idle");
  const waiting = useChatSessionStore((state) => !!focused && !!state.initialMessageForSession[focused]);
  // Only read here: the chat's session list is fetched by the chat itself.
  const { data: saved } = useSWR<SessionData[]>("/api/v1/chat/sessions");
  const savedSession = saved?.find((session) => session.id === focused);
  // Empty: never sent in, not saved, nothing waiting to be sent. Unknown until the session list is read.
  const empty = !!focused && !!saved && !savedSession && messages.length === 0 && !busy && !waiting;

  // The chip this effect added, so it can move it. The chip's time tells if the user added the item again.
  const ownedRef = useRef<{ id: string; chat: string; timestamp: number } | null>(null);
  useEffect(() => {
    const store = useChatContextStore.getState();
    const find = (id: string) => store.items.find((entry) => entry.id === id);
    const owned = ownedRef.current;
    if (owned) {
      const chip = find(owned.id);
      if (!chip || chip.timestamp !== owned.timestamp) {
        // The user took it out (or put it in themselves): not ours any more.
        if (!chip && empty && owned.chat === focused && owned.id === item?.id) store.dismissPageItem(`${focused}:${owned.id}`);
        ownedRef.current = null;
      } else if (!empty || owned.chat !== focused || owned.id !== item?.id) {
        store.removeFromContext(owned.id);
        ownedRef.current = null;
      }
    }
    if (!empty || !item || !focused || ownedRef.current || find(item.id)) return;
    if (useChatContextStore.getState().dismissedPageItems.includes(`${focused}:${item.id}`)) return;
    if (store.addToContext(item)) {
      ownedRef.current = { id: item.id, chat: focused, timestamp: useChatContextStore.getState().items.at(-1)?.timestamp ?? 0 };
    }
  }, [item?.id, focused, empty, items, dismissed]); // eslint-disable-line react-hooks/exhaustive-deps

  const named = item && (items.some((entry) => entry.id === item.id) || chatKnows(item, messages, savedSession?.activeContext));
  if (cv && named) return { name: cv.cv_name?.split(" - ")[0] || "Untitled CV", kind: "CV" };
  if (template && named) return { name: template.name, kind: "template" };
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
  const title = useChatSubject();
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
