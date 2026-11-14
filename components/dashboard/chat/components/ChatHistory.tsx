"use client";

import React, { useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { keyframes } from "@mui/material/styles";
import { isToday } from "date-fns";

import InlineConfirm from "@/components/ui/InlineConfirm";
import { ErrorAlert } from "@/components/ui/ErrorComponents";
import { SessionListSkeleton } from "@/components/ui/SkeletonLoaders";
import type { SessionData } from "@/hooks/useSession";
import type { StreamingAgentState } from "@/store/chatStore";
import { sessionActivity, type SessionActivity } from "../sessionStatus";
import { monthDay, timeOfDay } from "../clockText";

const slideIn = keyframes`
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: none; }
`;

const ACTIVITY_COLORS: Record<Exclude<SessionActivity, null>, string> = {
  running: "success.main",
  reconnecting: "warning.main",
  failed: "error.main",
};

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
`;

/** A session's time: the hour today, else the day. */
function whenLabel(lastActivity: string | undefined, locale: string): string {
  if (!lastActivity) return "";
  const date = new Date(lastActivity);
  if (Number.isNaN(date.getTime())) return "";
  return isToday(date) ? timeOfDay(date, locale) : monthDay(date, locale);
}

interface HistoryRow {
  id: string;
  title: string;
  when: string;
  activity: SessionActivity;
}

interface ChatHistoryProps {
  /** The saved chats. */
  sessions: SessionData[];
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  /** The chats open in this tab, in the order opened; new ones may not be saved yet. */
  activeSessionIds: string[];
  focusedSessionId: string | null;
  streamStates: Record<string, StreamingAgentState>;
  onSelect: (sessionId: string) => void;
  onCloseSession: (sessionId: string) => void;
  onCloseAll: () => void;
  /** Closes History (Escape): focus goes back to its button. */
  onClose: () => void;
}

/**
 * Chat history, over the messages: the chats open here (each with a dot
 * while Curri runs in it, and x to close it), then the earlier ones. Search
 * narrows both. "Close all" asks first, in place.
 */
export default function ChatHistory({
  sessions,
  isLoading,
  error,
  onRetry,
  activeSessionIds,
  focusedSessionId,
  streamStates,
  onSelect,
  onCloseSession,
  onCloseAll,
  onClose,
}: ChatHistoryProps) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [confirming, setConfirming] = useState(false);
  /** The running chat whose x asks before it closes. */
  const [confirmingClose, setConfirmingClose] = useState<string | null>(null);
  const closeAllRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const { open, earlier } = useMemo(() => {
    const byId = new Map(sessions.map((session) => [session.id, session]));
    const matches = (row: HistoryRow) => row.title.toLowerCase().includes(query.trim().toLowerCase());
    const openRows: HistoryRow[] = activeSessionIds.map((id) => {
      const saved = byId.get(id);
      return {
        id,
        title: saved?.titlePreview?.trim() || t("history.newChatTitle"),
        when: whenLabel(saved?.lastActivity, locale),
        activity: sessionActivity(streamStates[id]),
      };
    });
    const earlierRows: HistoryRow[] = sessions
      .filter((session) => !activeSessionIds.includes(session.id))
      .sort((a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime())
      .map((session) => ({
        id: session.id,
        title: session.titlePreview?.trim() || t("history.newChatTitle"),
        when: whenLabel(session.lastActivity, locale),
        activity: null,
      }));
    return { open: openRows.filter(matches), earlier: earlierRows.filter(matches) };
  }, [sessions, activeSessionIds, streamStates, query, t, locale]);

  const confirmCloseAll = () => {
    setConfirming(false);
    onCloseAll();
    requestAnimationFrame(() => searchRef.current?.focus());
  };

  const row = (item: HistoryRow, closable: boolean) => {
    const current = item.id === focusedSessionId;
    const running = item.activity === "running" || item.activity === "reconnecting";
    return (
      <React.Fragment key={item.id}>
        <Box
          component="li"
          data-testid="history-row"
          sx={(theme) => ({
            display: "flex",
            alignItems: "center",
            gap: 0.25,
            pr: 0.5,
            borderRadius: `${theme.tokens.radius.sm + 2}px`,
            transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "&:hover": { bgcolor: "background.alternate" },
          })}
        >
          <ButtonBase
            onClick={() => onSelect(item.id)}
            aria-current={current ? "true" : undefined}
            sx={(theme) => ({
              flex: 1,
              minWidth: 0,
              display: "flex",
              alignItems: "center",
              gap: 1,
              minHeight: 36,
              pl: 1.25,
              pr: 0.5,
              borderRadius: `${theme.tokens.radius.sm + 2}px`,
              justifyContent: "flex-start",
              textAlign: "left",
              "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
            })}
          >
            <Box
              component="span"
              role={item.activity ? "img" : undefined}
              aria-label={item.activity ? t(`history.activity.${item.activity}`) : undefined}
              data-activity={item.activity ?? "idle"}
              sx={{
                flex: "none",
                width: 7,
                height: 7,
                borderRadius: "50%",
                bgcolor: item.activity ? ACTIVITY_COLORS[item.activity] : "transparent",
                animation: item.activity === "running" || item.activity === "reconnecting" ? `${pulse} 1.6s ease-in-out infinite` : "none",
                "@media (prefers-reduced-motion: reduce)": { animation: "none" },
              }}
            />
            <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: current ? 600 : 400 }}>
              {item.title}
            </Typography>
            <Typography variant="caption" sx={(theme) => ({ flex: "none", fontFamily: theme.tokens.font.mono, fontWeight: 400, color: "text.secondary" })}>
              {item.when}
            </Typography>
          </ButtonBase>
          {closable && (
            <Tooltip title={t("history.closeChat")}>
              <IconButton
                size="small"
                aria-label={t("history.closeNamed", { title: item.title })}
                onClick={(event) => {
                  // A chat Curri still runs in asks first: closing it stops the run.
                  if (!running) return onCloseSession(item.id);
                  closeButtonRef.current = event.currentTarget;
                  setConfirmingClose(item.id);
                }}
                sx={{ color: "text.secondary", "&:hover": { color: "text.primary" } }}
              >
                <CloseIcon fontSize="inherit" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
        {confirmingClose === item.id && (
          <Box component="li" sx={{ px: 0.5, mb: 0.5 }}>
            <InlineConfirm
              label={t("history.closeThisChat")}
              tone="error"
              returnFocusRef={closeButtonRef}
              onClose={() => setConfirmingClose(null)}
              actions={
                <>
                  <Button
                    size="small"
                    variant="contained"
                    color="error"
                    onClick={() => {
                      setConfirmingClose(null);
                      onCloseSession(item.id);
                      requestAnimationFrame(() => searchRef.current?.focus());
                    }}
                  >
                    {t("history.close")}
                  </Button>
                  <Button size="small" variant="text" onClick={() => setConfirmingClose(null)}>
                    {t("history.keep")}
                  </Button>
                </>
              }
            >
              <Typography variant="body2">{t("history.closeRunningNote")}</Typography>
            </InlineConfirm>
          </Box>
        )}
      </React.Fragment>
    );
  };

  const heading = (label: string, action?: React.ReactNode) => (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 28, px: 1.25, mb: 0.25 }}>
      <Typography
        variant="caption"
        component="h3"
        sx={(theme) => ({ m: 0, fontFamily: theme.tokens.font.mono, letterSpacing: "0.12em", textTransform: "uppercase", color: "text.secondary" })}
      >
        {label}
      </Typography>
      {action}
    </Box>
  );

  const listSx = { listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 0.25 } as const;

  return (
    <Box
      id="chat-history"
      role="region"
      aria-label={t("history.label")}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) {
          event.stopPropagation();
          onClose();
        }
      }}
      sx={(theme) => ({
        position: "absolute",
        inset: 0,
        zIndex: 2,
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.default",
        animation: `${slideIn} ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      })}
    >
      <Box sx={{ px: 2, pt: 1.5, pb: 1 }}>
        <TextField
          fullWidth
          size="small"
          placeholder={t("history.search")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          inputRef={searchRef}
          autoFocus
          slotProps={{
            htmlInput: { "aria-label": t("history.search") },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              sx: (theme) => ({ ...theme.typography.body2, borderRadius: `${theme.tokens.radius.md}px`, bgcolor: "background.paper" }),
            },
          }}
        />
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 1, pb: 2, display: "flex", flexDirection: "column", gap: 1.5 }}>
        {open.length > 0 && (
          <Box component="section" aria-label={t("history.openChats")}>
            {heading(
              t("history.open"),
              activeSessionIds.length > 1 && !confirming ? (
                <Button ref={closeAllRef} size="small" variant="text" onClick={() => setConfirming(true)} sx={{ color: "text.secondary", minHeight: 0, py: 0.25 }}>
                  {t("history.closeAll")}
                </Button>
              ) : null
            )}
            {confirming && (
              <Box sx={{ px: 0.5, mb: 1 }}>
                <InlineConfirm
                  label={t("history.closeAllTitle")}
                  tone="error"
                  returnFocusRef={closeAllRef}
                  onClose={() => setConfirming(false)}
                  actions={
                    <>
                      <Button size="small" variant="contained" color="error" onClick={confirmCloseAll}>
                        {t("history.closeAll")}
                      </Button>
                      <Button size="small" variant="text" onClick={() => setConfirming(false)}>
                        {t("history.keep")}
                      </Button>
                    </>
                  }
                >
                  <Typography variant="body2">{t("history.closeAllNote")}</Typography>
                </InlineConfirm>
              </Box>
            )}
            <Box component="ul" sx={listSx}>
              {open.map((item) => row(item, true))}
            </Box>
          </Box>
        )}

        <Box component="section" aria-label={t("history.earlierChats")}>
          {heading(t("history.earlier"))}
          {isLoading && sessions.length === 0 ? (
            <SessionListSkeleton count={3} />
          ) : error ? (
            <Box sx={{ px: 1 }}>
              <ErrorAlert error={error} onRetry={onRetry} showRetry />
            </Box>
          ) : earlier.length > 0 ? (
            <Box component="ul" sx={listSx}>
              {earlier.map((item) => row(item, false))}
            </Box>
          ) : (
            <Typography variant="body2" sx={{ px: 1.25, py: 1, color: "text.secondary" }}>
              {query.trim() ? t("history.noMatch") : t("history.noEarlier")}
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
}
