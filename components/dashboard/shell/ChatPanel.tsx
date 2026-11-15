"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import FocusTrap from "@mui/material/Unstable_TrapFocus";
import type { Theme } from "@mui/material/styles";

import ChatPanelHeader from "@/components/dashboard/chat/components/ChatPanelHeader";
import { startNewChat } from "@/components/dashboard/chat/newChat";
import { usePrefersReducedMotion } from "@/components/landing/motion";
import { useSWRConfig } from "swr";
import { useChatContextStore } from "@/store/chatContextStore";
import type { SessionData } from "@/hooks/useSession";
import { CHAT_TOGGLE_ID } from "./DashboardTopBar";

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
 * The chat panel. It stays mounted while closed (inert), so a running stream
 * and the open chats survive closing it. The side column's width animates
 * between 0 and 400px around content of a fixed width, so nothing reflows;
 * on phones it is a modal sheet that slides up: a dialog that traps focus,
 * closes on Escape and hands focus back to the top bar's chat toggle.
 * Reduced motion turns both off.
 */
export default function ChatPanel({ open, onClose, variant }: ChatPanelProps) {
  const t = useTranslations("app.shell");
  const isSheet = variant === "sheet";
  const reducedMotion = usePrefersReducedMotion();
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const historyButtonRef = React.useRef<HTMLButtonElement>(null);
  const { cache } = useSWRConfig();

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
    setHistoryOpen(false);
    onClose();
  };

  const closeHistory = React.useCallback(() => {
    setHistoryOpen(false);
    historyButtonRef.current?.focus();
  }, []);

  const newChat = () => {
    // The saved chats, as the chat's session list last read them.
    const saved = (cache.get("/api/v1/chat/sessions")?.data as SessionData[] | undefined) ?? [];
    startNewChat((id) => saved.some((session) => session.id === id));
    // A chip the user took out of the chat may come back in a new one.
    useChatContextStore.getState().clearDismissedPageItems();
    setHistoryOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (isSheet && open && event.key === "Escape" && !event.defaultPrevented) {
      event.stopPropagation();
      close();
    }
  };

  /** Moves `property`; a closing panel hides once the move ends (an opening one shows at once). */
  const motion = (property: string, theme: Theme) =>
    reducedMotion
      ? "none"
      : `${property} ${theme.tokens.motion.slow}ms ${theme.tokens.motion.easing}, visibility 0ms linear ${open ? 0 : theme.tokens.motion.slow}ms`;

  return (
    <FocusTrap open={open && isSheet} disableRestoreFocus>
      <Box
        // A modal sheet is a dialog; the side column is a complementary region.
        role={isSheet ? "dialog" : "complementary"}
        aria-modal={isSheet && open ? true : undefined}
        aria-hidden={open ? undefined : true}
        inert={!open}
        id="curri-chat"
        aria-label={t("chatPanel")}
        className="chat-panel"
        data-open={open ? "true" : "false"}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        sx={(theme) => ({
          display: "flex",
          minHeight: 0,
          outline: "none",
          overflow: "hidden",
          bgcolor: "background.default",
          visibility: open ? "visible" : "hidden",
          ...(isSheet
            ? {
                position: "fixed",
                inset: 0,
                zIndex: theme.zIndex.modal,
                height: "100dvh",
                transform: open ? "none" : "translateY(100%)",
                transition: motion("transform", theme),
              }
            : {
                width: open ? CHAT_PANEL_WIDTH : 0,
                flexShrink: 0,
                height: "100%",
                transition: motion("width", theme),
              }),
        })}
      >
        <Box
          data-testid="chat-panel-content"
          sx={{
            display: "flex",
            flexDirection: "column",
            minHeight: 0,
            height: "100%",
            // A fixed width inside the animated one, so the content never reflows while it opens.
            ...(isSheet ? { width: "100%" } : { width: CHAT_PANEL_WIDTH, flexShrink: 0, borderLeft: 1, borderColor: "divider" }),
          }}
        >
          <ChatPanelHeader
            onNewChat={newChat}
            historyOpen={historyOpen}
            onHistoryToggle={() => setHistoryOpen((value) => !value)}
            onClose={close}
            historyButtonRef={historyButtonRef}
          />
          <Box sx={{ flex: 1, minHeight: 0 }}>
            <ChatWindowManager historyOpen={historyOpen} onHistoryClose={closeHistory} />
          </Box>
        </Box>
      </Box>
    </FocusTrap>
  );
}
