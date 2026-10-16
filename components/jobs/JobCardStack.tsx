"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Box, CircularProgress, IconButton, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

export interface JobCardStackProps {
  /** Jobs in the stack. From 2 the stack bar and the cards behind show; one job renders its card alone. */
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
   * Renders the shown card with `header` in its header slot (`JobCard`'s
   * `header`), so the bar sits on the card and is inert under its overlay.
   * `header` is null for one job.
   */
  children: (header: React.ReactNode) => React.ReactNode;
  sx?: SxProps<Theme>;
}

/** How far each card behind peeks out below the one in front, in px. */
const PEEK_PX = 7;
/** How much narrower each card behind is on either side, in px. */
const INSET_PX = 12;
/** The most cards shown behind (3 jobs or more). */
const MAX_LAYERS = 2;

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
const arrowSx = { width: { xs: 40, sm: 32 }, height: { xs: 40, sm: 32 } } as const;

type Arrow = "previous" | "next";

/**
 * Several jobs in one grid cell, one card at a time (e.g. a company's jobs).
 * Generic: it shows the card `children` renders and knows nothing of the
 * jobs. From 2 jobs a bar on top of the card says "2 of 58 jobs at
 * {company}" with ‹ and › on its right (the arrows stay put whatever the
 * card's height), and the cards behind peek out below it, centered and a
 * little narrower each: one for 2 jobs, two for 3 or more. They stay inside
 * the cell, which keeps room for two at any count, so the cards' faces line
 * up across a row. No wrap-around: an arrow is disabled at its end, and when the
 * focused one is, focus moves to the other. Left and Right move while focus
 * is in the bar, and a polite live region says "Job 2 of 58: {title}" after
 * a move. Past the loaded jobs, › asks for more, shows a spinner and moves
 * once they come, unless meanwhile the stack moved, shows another job
 * (`shownKey`) or is covered by the card's overlay; a failure is said in the
 * bar and › tries again. The stack
 * keeps the height of the tallest card shown so far (until the window width
 * changes), so the content below does not jump while flipping. One job
 * renders the card alone in the same wrapper, so the card is not remounted
 * when a stack drops to one.
 */
export default function JobCardStack({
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
  children,
  sx,
}: JobCardStackProps) {
  const labelId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  /** The arrow the last move came from (a click or a key), for the focus handoff at an end. */
  const usedRef = useRef<Arrow | null>(null);
  const [minHeight, setMinHeight] = useState(0);
  /** › was pressed past the loaded jobs, at this position and job: the stack moves once the next one comes. */
  const [waiting, setWaiting] = useState<{ index: number; shownKey?: string } | null>(null);
  /** The position a move asked for: the live region speaks once the stack shows it. */
  const announceRef = useRef<number | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const stacked = total > 1;
  const layers = total > 2 ? MAX_LAYERS : stacked ? 1 : 0;
  const atStart = index <= 0;
  const atEnd = index >= total - 1;
  const nextLoaded = index + 1 < loaded;
  // A press made at another position or on another job (hidden, another list) no longer applies.
  const waitingHere = waiting !== null && waiting.index === index && waiting.shownKey === shownKey;
  const nextPending = stacked && !atEnd && !nextLoaded && !loadMoreFailed && (loadingMore || waitingHere);

  const move = (next: number) => {
    // The stack keeps the tallest height shown so far, so the cells below stay where they are.
    const height = cardRef.current?.offsetHeight ?? 0;
    setMinHeight((current) => Math.max(current, height));
    announceRef.current = next;
    onIndexChange(next);
  };
  /** Read by the effect that moves once the next job comes, with the props of that render. */
  const moveRef = useRef(move);
  moveRef.current = move;

  const goPrevious = () => {
    usedRef.current = "previous";
    setWaiting(null);
    if (!atStart) move(index - 1);
  };

  const goNext = () => {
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

  // The next job came while › waited for it. Never under the card's overlay (the bar is inert then):
  // the stack would move under a panel about the job it showed.
  useEffect(() => {
    if (!waitingHere || !nextLoaded) return;
    setWaiting(null);
    if (barRef.current?.closest("[inert]")) return;
    moveRef.current(index + 1);
  }, [waitingHere, nextLoaded, index]);

  // A failed load ends the wait; › asks again when pressed.
  useEffect(() => {
    if (loadMoreFailed) setWaiting(null);
  }, [loadMoreFailed]);

  // Only a move here speaks; a job that changed under the stack (hidden, a revalidation, another list) does not.
  useEffect(() => {
    const asked = announceRef.current;
    if (asked !== null && asked !== index) return;
    announceRef.current = null;
    setAnnouncement(asked === index && stacked ? `Job ${index + 1} of ${total}: ${title}` : "");
  }, [index, shownKey, title, total, stacked]);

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

  // Another width wraps the cards differently: the kept height no longer applies.
  useEffect(() => {
    if (minHeight === 0) return;
    const width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth !== width) setMinHeight(0);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [minHeight]);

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

  const bar = stacked ? (
    <Box
      ref={barRef}
      role="group"
      aria-labelledby={labelId}
      onKeyDown={handleKeyDown}
      sx={{ borderBottom: 1, borderColor: "divider" }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, pl: 2, pr: 1, py: 0.5 }}>
        <Typography
          id={labelId}
          variant="body2"
          color="text.secondary"
          sx={{ flex: 1, minWidth: 0, display: "flex", whiteSpace: "nowrap" }}
        >
          {/* The company name truncates first, so the position always shows. */}
          <Box component="span" sx={{ flexShrink: 0, whiteSpace: "pre" }}>
            {`${index + 1} of ${total} jobs at `}
          </Box>
          <Box
            component="span"
            sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", fontWeight: 500, color: "text.primary" }}
          >
            {company}
          </Box>
        </Typography>
        <IconButton
          ref={previousRef}
          size="small"
          onClick={goPrevious}
          disabled={atStart}
          aria-label={`Previous job at ${company}`}
          sx={arrowSx}
        >
          <ChevronLeftIcon fontSize="small" />
        </IconButton>
        <IconButton
          ref={nextRef}
          size="small"
          onClick={goNext}
          disabled={atEnd}
          // Never disabled while it waits: focus stays, and a press moves once the job comes.
          aria-busy={nextPending || undefined}
          aria-label={`Next job at ${company}`}
          sx={arrowSx}
        >
          {nextPending ? <CircularProgress size={16} color="inherit" /> : <ChevronRightIcon fontSize="small" />}
        </IconButton>
      </Box>
      {loadMoreFailed && (
        <Typography variant="caption" color="error" component="p" role="alert" sx={{ px: 2, pb: 0.75 }}>
          {`Could not load more jobs from ${company}.`}
        </Typography>
      )}
    </Box>
  ) : null;

  return (
    <Box
      sx={[
        {
          position: "relative",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          // Room for the deepest stack in every cell, never the neighbours': the cards' faces line up across a row.
          pb: `${MAX_LAYERS * PEEK_PX}px`,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {/* The deepest card first, so each one paints over the one behind it. */}
      {Array.from({ length: layers }, (_, layer) => {
        const depth = layers - layer;
        return (
          <Box
            key={depth}
            aria-hidden
            data-stack-layer=""
            sx={(theme) => {
              // A shade of the paper of its own, off the page and off the card in front, a little more each card back.
              const shade = alpha(theme.palette.text.primary, (theme.palette.mode === "dark" ? 0.05 : 0.035) * depth);
              return {
                position: "absolute",
                left: depth * INSET_PX,
                right: depth * INSET_PX,
                bottom: (MAX_LAYERS - depth) * PEEK_PX,
                // Tucked behind the card above it, so only the bottom edge shows.
                height: 4 * PEEK_PX,
                border: 1,
                borderTop: 0,
                borderColor: "divider",
                borderRadius: 1,
                borderTopLeftRadius: 0,
                borderTopRightRadius: 0,
                bgcolor: "background.paper",
                backgroundImage: `linear-gradient(${shade}, ${shade})`,
                boxShadow: 1,
              };
            }}
          />
        );
      })}
      <Box
        ref={cardRef}
        sx={{
          position: "relative",
          zIndex: 1,
          flexGrow: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: stacked && minHeight > 0 ? `${minHeight}px` : undefined,
          "& > *": { flexGrow: 1 },
          // A seen card is dimmed, so see-through: the page colour under it hides the cards tucked behind,
          // and it looks as a seen card does outside a stack.
          ...(layers > 0 && { bgcolor: "background.default", borderRadius: 1 }),
        }}
      >
        {children(bar)}
      </Box>
      <Box aria-live="polite" sx={visuallyHiddenSx}>
        {stacked ? announcement : ""}
      </Box>
    </Box>
  );
}
