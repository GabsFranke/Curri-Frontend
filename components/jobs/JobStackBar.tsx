"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Box, CircularProgress, IconButton, Tooltip, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { useJobsText } from "@/lib/jobs/useJobsText";

export interface JobStackBarProps {
  /** Jobs in the stack (2 or more). */
  total: number;
  /** Position of the shown job, 0-based. */
  index: number;
  /** Jobs loaded so far, from the first (defaults to `total`): past them, › asks for more and waits. */
  loaded?: number;
  /** Names the stack: "2 of 58 jobs at {company}", "Next job at {company}". */
  company: string;
  /** Title of the shown job, said after a move: "Job 2 of 58: {title}". */
  title: string;
  /**
   * Identity of the shown job and of the list it is in (e.g. the list's
   * filters and the job's id). When it changes without a move here (the job
   * was hidden, another list came), a › press still waiting is dropped and
   * nothing is said.
   */
  shownKey?: string;
  /** Shows another loaded job. */
  onIndexChange: (index: number) => void;
  /** Asks for the jobs after `loaded`, or again after a failure. */
  onLoadMore?: () => void;
  /** The jobs after `loaded` are on their way. */
  loadingMore?: boolean;
  /** Loading them failed: the bar says so and › asks again. */
  loadMoreFailed?: boolean;
  /**
   * While set, the arrows do nothing (`aria-disabled`, still focusable so
   * the reason can be reached), nor do Left and Right, and the arrows say
   * this as their description and in a tooltip on hover or focus (e.g. a
   * question about the shown job is open and moving would lose it). A ›
   * press waiting for more jobs is dropped.
   */
  lockedReason?: string;
  sx?: SxProps<Theme>;
}

/** Out of the layout but read by screen readers. */
const visuallyHiddenSx = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

/** The arrows: at least 40 px to tap on a phone, the size of the card's other icon buttons from `sm`. */
const arrowSx = {
  width: { xs: 40, sm: 32 },
  height: { xs: 40, sm: 32 },
  // Locked: it looks disabled and does not react to hover, but keeps focus for its reason.
  "&[aria-disabled='true']": {
    color: "action.disabled",
    cursor: "default",
    "&:hover": { bgcolor: "transparent", transform: "none" },
  },
} as const;

/** Holds an arrow for its tooltip, which a disabled button cannot (always there, so the arrow never remounts). */
const arrowHolderSx = { display: "inline-flex" } as const;

type Arrow = "previous" | "next";

/**
 * The bar of a stack of jobs (e.g. a company's): "2 of 58 jobs at {company}"
 * with ‹ and › on its right, used on top of a stacked card (`JobCardStack`)
 * and of the job drawer. No wrap-around: an arrow is disabled at its end,
 * and when the focused one is, focus moves to the other. Left and Right move
 * while focus is in the bar (with a modifier they are the browser's), and a
 * polite live region says "Job 2 of 58: {title}" after a move made here.
 * Past the loaded jobs, › asks for more, shows a spinner and moves once they
 * come, unless meanwhile the bar moved, shows another job (`shownKey`), is
 * inert (under the card's overlay) or is hidden under a modal (a dialog over
 * the drawer; for a card's bar, any modal, the drawer too): the press is then
 * dropped, so nothing moves under a modal. A failure is said in the bar and
 * › tries again. With `lockedReason` the arrows do nothing and say why. The
 * company name truncates first, so the position always shows.
 */
export default function JobStackBar({
  total,
  index,
  loaded = total,
  company,
  title,
  shownKey,
  onIndexChange,
  onLoadMore,
  loadingMore = false,
  loadMoreFailed = false,
  lockedReason,
  sx,
}: JobStackBarProps) {
  const { t } = useJobsText();
  /** Read by the effect that speaks, which runs for the bar's position, not for the translator. */
  const tRef = useRef(t);
  tRef.current = t;
  const labelId = useId();
  const reasonId = useId();
  const barRef = useRef<HTMLDivElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  /** The arrow the last move came from (a click or a key), for the focus handoff at an end. */
  const usedRef = useRef<Arrow | null>(null);
  /** › was pressed past the loaded jobs, at this position and job: the bar moves once the next one comes. */
  const [waiting, setWaiting] = useState<{ index: number; shownKey?: string } | null>(null);
  /** The position a move asked for: the live region speaks once the bar shows it. */
  const announceRef = useRef<number | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const locked = Boolean(lockedReason);
  const atStart = index <= 0;
  const atEnd = index >= total - 1;
  const nextLoaded = index + 1 < loaded;
  // A press made at another position or on another job (hidden, another list) no longer applies.
  const waitingHere = waiting !== null && waiting.index === index && waiting.shownKey === shownKey;
  const nextPending = !locked && !atEnd && !nextLoaded && !loadMoreFailed && (loadingMore || waitingHere);

  const move = (next: number) => {
    announceRef.current = next;
    onIndexChange(next);
  };
  /** Read by the effect that moves once the next job comes, with the props of that render. */
  const moveRef = useRef(move);
  moveRef.current = move;

  const goPrevious = () => {
    if (locked) return;
    usedRef.current = "previous";
    setWaiting(null);
    if (!atStart) move(index - 1);
  };

  const goNext = () => {
    if (locked) return;
    usedRef.current = "next";
    if (atEnd) return;
    if (nextLoaded) {
      move(index + 1);
      return;
    }
    // Past the loaded jobs: › moves once the next one comes, asked for now unless it is on its way.
    if (!waitingHere && !loadingMore) onLoadMore?.();
    setWaiting({ index, shownKey });
  };

  useEffect(() => {
    if (waiting && !waitingHere) setWaiting(null);
  }, [waiting, waitingHere]);

  // The next job came while › waited for it. Never while the bar is inert (under a card's overlay) or
  // hidden under a modal (MUI sets aria-hidden on what is behind it: a dialog over the drawer, or for
  // a card any modal): it would move under something about the job it showed. The press is dropped.
  useEffect(() => {
    if (!waitingHere || !nextLoaded) return;
    setWaiting(null);
    if (barRef.current?.closest("[inert], [aria-hidden='true']")) return;
    moveRef.current(index + 1);
  }, [waitingHere, nextLoaded, index]);

  // A failed load ends the wait (› asks again when pressed), and so does a lock.
  useEffect(() => {
    if (loadMoreFailed || locked) setWaiting(null);
  }, [loadMoreFailed, locked]);

  // Only a move here speaks; a job that changed under the bar (hidden, a revalidation, another list) does not.
  useEffect(() => {
    const asked = announceRef.current;
    if (asked !== null && asked !== index) return;
    announceRef.current = null;
    setAnnouncement(asked === index ? tRef.current("stackBar.announcement", { index: index + 1, total, title }) : "");
  }, [index, shownKey, title, total]);

  // An arrow that became disabled under focus hands it to the other one.
  useEffect(() => {
    const used = usedRef.current;
    usedRef.current = null;
    if (!used) return;
    const active = document.activeElement;
    const lost = (button: HTMLButtonElement | null) => active === button || active === document.body || !active;
    if (used === "previous" && atStart && lost(previousRef.current)) nextRef.current?.focus();
    if (used === "next" && atEnd && lost(nextRef.current)) previousRef.current?.focus();
  }, [index, atStart, atEnd]);

  // The tooltip shows only while locked; otherwise it adds nothing to the arrows (no name, no title).
  const lockTooltip = { disableHoverListener: !locked, disableFocusListener: !locked, disableTouchListener: !locked };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    // With a modifier the keys are the browser's (Alt+Left is Back) or assistive technology's.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrevious();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    }
  };

  return (
    <Box
      ref={barRef}
      role="group"
      aria-labelledby={labelId}
      onKeyDown={handleKeyDown}
      sx={[{ borderBottom: 1, borderColor: "divider" }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, pl: 2, pr: 1, py: 0.5 }}>
        <Typography
          id={labelId}
          variant="body2"
          sx={{
            color: "text.secondary",
            flex: 1,
            minWidth: 0,
            display: "flex",
            whiteSpace: "nowrap"
          }}>
          {/* The company name truncates first, so the position always shows. */}
          {t.rich("stackBar.position", {
            index: index + 1,
            total,
            company,
            position: (chunks) => (
              <Box component="span" sx={{ flexShrink: 0, whiteSpace: "pre" }}>
                {chunks}
              </Box>
            ),
            name: (chunks) => (
              <Box
                component="span"
                sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", fontWeight: 500, color: "text.primary" }}
              >
                {chunks}
              </Box>
            ),
          })}
        </Typography>
        <Tooltip title={lockedReason ?? ""} describeChild {...lockTooltip}>
          <Box component="span" sx={arrowHolderSx}>
            <IconButton
              ref={previousRef}
              size="small"
              onClick={goPrevious}
              disabled={atStart}
              aria-disabled={locked || undefined}
              aria-label={t("stackBar.previous", { company })}
              aria-describedby={locked ? reasonId : undefined}
              sx={arrowSx}
            >
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
          </Box>
        </Tooltip>
        <Tooltip title={lockedReason ?? ""} describeChild {...lockTooltip}>
          <Box component="span" sx={arrowHolderSx}>
            <IconButton
              ref={nextRef}
              size="small"
              onClick={goNext}
              disabled={atEnd}
              aria-disabled={locked || undefined}
              // Never disabled while it waits: focus stays, and a press moves once the job comes.
              aria-busy={nextPending || undefined}
              aria-label={t("stackBar.next", { company })}
              aria-describedby={locked ? reasonId : undefined}
              sx={arrowSx}
            >
              {nextPending ? <CircularProgress size={16} color="inherit" /> : <ChevronRightIcon fontSize="small" />}
            </IconButton>
          </Box>
        </Tooltip>
      </Box>
      {loadMoreFailed && (
        <Typography variant="caption" color="error" component="p" role="alert" sx={{ px: 2, pb: 0.75 }}>
          {t("stackBar.loadFailed", { company })}
        </Typography>
      )}
      {locked && (
        <Box id={reasonId} sx={visuallyHiddenSx}>
          {lockedReason}
        </Box>
      )}
      <Box aria-live="polite" sx={visuallyHiddenSx}>
        {announcement}
      </Box>
    </Box>
  );
}
