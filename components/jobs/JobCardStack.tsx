"use client";

import React, { useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import JobStackBar from "./JobStackBar";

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

/**
 * Several jobs in one grid cell, one card at a time (e.g. a company's jobs).
 * Generic: it shows the card `children` renders and knows nothing of the
 * jobs. From 2 jobs the stack bar (`JobStackBar`: "2 of 58 jobs at
 * {company}" with ‹ and ›, its keys, live region and loading of more jobs)
 * sits on top of the card, so the arrows stay put whatever the card's
 * height, and the cards behind peek out below it, centered and a little
 * narrower each: one for 2 jobs, two for 3 or more. They stay inside the
 * cell, which keeps room for two at any count, so the cards' faces line up
 * across a row. Under the card's overlay the bar is inert, and a › press
 * waiting for more jobs does not move the stack. The stack keeps the height
 * of the tallest card shown so far (until the window width changes), so the
 * content below does not jump while flipping. One job renders the card
 * alone in the same wrapper, so the card is not remounted when a stack
 * drops to one.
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
  const cardRef = useRef<HTMLDivElement>(null);
  const [minHeight, setMinHeight] = useState(0);

  const stacked = total > 1;
  const layers = total > 2 ? MAX_LAYERS : stacked ? 1 : 0;

  const move = (next: number) => {
    // The stack keeps the tallest height shown so far, so the cells below stay where they are.
    const height = cardRef.current?.offsetHeight ?? 0;
    setMinHeight((current) => Math.max(current, height));
    onIndexChange(next);
  };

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

  const bar = stacked ? (
    <JobStackBar
      total={total}
      index={index}
      loaded={loaded}
      company={company}
      title={title}
      shownKey={shownKey}
      onIndexChange={move}
      onLoadMore={onLoadMore}
      loadingMore={loadingMore}
      loadMoreFailed={loadMoreFailed}
    />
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
                borderRadius: `${theme.tokens.radius.lg}px`,
                borderTopLeftRadius: 0,
                borderTopRightRadius: 0,
                bgcolor: "background.paper",
                backgroundImage: `linear-gradient(${shade}, ${shade})`,
                boxShadow: theme.tokens.shadow.sm,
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
          ...(layers > 0 && { bgcolor: "background.default", borderRadius: (theme) => `${theme.tokens.radius.lg}px` }),
        }}
      >
        {children(bar)}
      </Box>
    </Box>
  );
}
