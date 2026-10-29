"use client";

import React, { forwardRef, useId } from "react";
import { Box, Typography } from "@mui/material";
import { CountBadge } from "../../views/jobs-for-you/components/FilterPill";

/**
 * A column never gets narrower: the Saved column's rail and four columns fit
 * beside the chat on a 1440px screen; narrower, the board scrolls sideways.
 */
export const BOARD_COLUMN_MIN_WIDTH = 176;

/** A column's dot, in a status colour (or grey). */
export function ColumnDot({ color }: { color: string }) {
  return (
    <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, bgcolor: color }} />
  );
}

export interface ColumnShellProps {
  /** `data-board-column`. */
  id: string;
  title: string;
  /** Before the title: the column's dot or icon. */
  marker: React.ReactNode;
  count: number;
  /** At the end of the header. */
  action?: React.ReactNode;
  /** In place of the cards while there are none ("No applications"); null for nothing. */
  empty?: React.ReactNode;
  /** A dragged card is over it and would move. */
  highlighted?: boolean;
  /** Covers the cards while a card is dragged (Closed's drop targets). */
  overlay?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * A board column: a quiet tinted surface with its name, its marker and the
 * count, then its cards, which scroll inside it.
 */
const ColumnShell = forwardRef<HTMLElement, ColumnShellProps>(function ColumnShell(
  { id, title, marker, count, action, empty = "No applications", highlighted = false, overlay, children },
  ref
) {
  const headingId = useId();
  return (
    <Box
      ref={ref}
      component="section"
      aria-labelledby={headingId}
      data-board-column={id}
      sx={(theme) => ({
        flex: "1 1 0",
        minWidth: BOARD_COLUMN_MIN_WIDTH,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        borderRadius: `${theme.tokens.radius.lg - 2}px`,
        border: 1,
        borderColor: highlighted ? theme.palette.primary.line : "divider",
        bgcolor: highlighted ? theme.palette.primary.soft : "background.default",
        transition: ["background-color", "border-color"]
          .map((property) => `${property} ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`)
          .join(", "),
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      })}
    >
      <Box sx={{ display: "flex", alignItems: "center", pr: action ? 0.5 : 0 }}>
        <Typography
          id={headingId}
          // Focus can land here when the column's last card goes from under it.
          tabIndex={-1}
          component="h2"
          variant="subtitle2"
          sx={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            alignItems: "center",
            gap: 1,
            px: 1.5,
            pt: 1.25,
            pb: 1,
            fontWeight: 600,
            outline: "none",
          }}
        >
          {marker}
          {title}{" "}
          <CountBadge count={count} />
        </Typography>
        {action}
      </Box>
      <Box sx={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <Box
          component="ul"
          aria-labelledby={headingId}
          sx={{
            listStyle: "none",
            m: 0,
            px: 1,
            pb: 1,
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 1,
          }}
        >
          {children}
          {count === 0 && empty !== null && (
            <Typography component="li" variant="caption" color="text.secondary" sx={{ py: 3, px: 1, textAlign: "center" }}>
              {empty}
            </Typography>
          )}
        </Box>
        {overlay}
      </Box>
    </Box>
  );
});

export default ColumnShell;
