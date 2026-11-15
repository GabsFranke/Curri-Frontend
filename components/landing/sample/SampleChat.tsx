"use client";

import { useCallback, useEffect, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { SWRConfig } from "swr";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ChatTurn from "@/components/dashboard/chat/components/turn/ChatTurn";
import { buildTurns, planAnchorIndex } from "@/components/dashboard/chat/components/turn/turnModel";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import { startFreeHref } from "@/components/public";
import { CV_LIST_KEY } from "@/hooks/useCvList";
import { useSmartScroll } from "@/hooks/useSmartScroll";
import { useTodoState } from "@/hooks/useTodoState";
import { usePrefersReducedMotion } from "../motion";
import { SAMPLE_CV_ID, type RunState } from "./sampleRun";

/** A cache of the chat's own: the sample never reads or fills the app's. */
const newCache = () => new Map();

export interface SampleChatProps {
  state: RunState;
  /** The run is playing (not paused): rows fade in as they arrive, and the rows cannot be reached until it stops. */
  playing: boolean;
  /** What the CV is called: the result card reads it from the CV list. */
  cvName: string;
  /** The chat shows only its first row (a phone's sheet, closed). */
  collapsed?: boolean;
}

/**
 * The conversation of the sample run, drawn by the app's own parts: `buildTurns`
 * over the scripted rows and the stream's elements, `ChatTurn` for each turn, the
 * plan from `useTodoState`, as `ChatMessages` does it. The result card's CV name
 * comes from a list the sample supplies (its fallback), so nothing is requested,
 * and its link goes to sign-up instead of the dashboard.
 */
export default function SampleChat({ state, playing, cvName, collapsed = false }: SampleChatProps) {
  const locale = useLocale();
  const t = useTranslations("chat");
  const { containerRef, scrollToBottom } = useSmartScroll();
  const motion = !usePrefersReducedMotion();
  const { rows, stream, done } = state;

  const turns = useMemo(
    () =>
      buildTurns(rows, { t, lastTurnRunning: !done, stream: stream.elements }).map((turn) => ({
        ...turn,
        results: turn.results.map((card) => ({ ...card, href: startFreeHref(locale) })),
      })),
    [rows, stream.elements, done, locale, t]
  );
  const todos = useTodoState(rows);
  const anchor = planAnchorIndex(turns, todos);
  const animateRow = useCallback(() => playing && motion, [playing, motion]);

  const swr = useMemo(
    () => ({
      provider: newCache,
      fallback: { [CV_LIST_KEY]: [{ id: SAMPLE_CV_ID, auth0_user_id: "", cv_name: cvName, created_at: new Date(0), updated_at: new Date(0) }] satisfies CvMetadata[] },
      revalidateOnMount: false,
      revalidateIfStale: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      refreshInterval: 0,
      shouldRetryOnError: false,
    }),
    [cvName]
  );

  // The newest row stays in view while the run plays, or the first one when the sheet is closed.
  useEffect(() => {
    if (collapsed) {
      if (containerRef.current) containerRef.current.scrollTop = 0;
      return;
    }
    const frame = requestAnimationFrame(() => scrollToBottom());
    return () => cancelAnimationFrame(frame);
  }, [collapsed, rows, stream.elements, todos, scrollToBottom, containerRef]);

  return (
    <SWRConfig value={swr}>
      <Box sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        <Box
          ref={containerRef}
          data-testid="sample-chat-messages"
          inert={playing}
          sx={[
            { flex: 1, minHeight: 0, overflowY: collapsed ? "hidden" : "auto", display: "flex", flexDirection: "column", gap: 1.5, p: 2 },
            thinScrollbarSx,
          ]}
        >
          {turns.map((turn, index) => (
            <ChatTurn
              key={`turn-${index}`}
              turn={turn}
              plan={index === anchor ? todos : null}
              streamState="idle"
              animateRow={animateRow}
            />
          ))}
        </Box>
        {!collapsed && <Composer />}
      </Box>
    </SWRConfig>
  );
}

/** The chat's input as a picture: nothing can be typed in it. */
function Composer() {
  const t = useTranslations("marketing");
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        flex: "none",
        display: "flex",
        alignItems: "center",
        gap: 1,
        m: 1.5,
        mt: 0,
        py: 0.75,
        pl: 1.5,
        pr: 0.75,
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.md}px`,
        bgcolor: "background.paper",
        color: "text.secondary",
      })}
    >
      <Typography variant="body2" sx={{ flex: 1, minWidth: 0, color: "text.secondary" }} noWrap>
        {t("landing.sample.composer")}
      </Typography>
      <Box
        sx={(theme) => ({
          display: "grid",
          placeItems: "center",
          width: 30,
          height: 30,
          flex: "none",
          borderRadius: `${theme.tokens.radius.sm}px`,
          bgcolor: "background.alternate",
        })}
      >
        <ArrowUpwardIcon fontSize="inherit" />
      </Box>
    </Box>
  );
}
