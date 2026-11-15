"use client";

import React, { forwardRef, useId } from "react";
import { useTranslations } from "next-intl";
import { Box, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";

/**
 * A column never gets narrower: the Saved column's rail and four columns fit
 * beside the chat on a 1440px screen; narrower, the board scrolls sideways.
 */
export const BOARD_COLUMN_MIN_WIDTH = 176;

/**
 * A column's surface, a step off the page: the alternate grey on a light
 * page, the page lifted a little toward the cards on a dark one.
 */
export const columnSurface = (theme: Theme) =>
  theme.palette.mode === "dark" ? alpha(theme.palette.background.paper, 0.4) : theme.palette.background.alternate;

/** A column's dot, in a status colour (or grey). */
export function ColumnDot({ color }: { color: string }) {
  return (
    <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: "50%", flexShrink: 0, bgcolor: color }} />
  );
}

export interface ColumnShellProps {
  /** `data-board-column`. */
  id: string;
  title: string;
  /** Before the title: the column's dot. */
  marker: React.ReactNode;
  count: number;
  /** The title's element: a heading by default, a paragraph where the board is only a picture. */
  titleComponent?: "h2" | "p";
  /** At the end of the header, after the count. */
  action?: React.ReactNode;
  /** In place of the cards while there are none (the "No applications" message); null for nothing. */
  empty?: React.ReactNode;
  /** A dragged card is over it and would move. */
  highlighted?: boolean;
  /** Covers the cards while a card is dragged (Closed's drop targets). */
  overlay?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * A board column: a quiet surface (radius 12) with its dot, its name and the
 * count in mono on the right, then its cards. As tall as the board (the
 * tallest column): the page scrolls, not the column.
 */
const ColumnShell = forwardRef<HTMLElement, ColumnShellProps>(function ColumnShell(
  { id, title, marker, count, titleComponent = "h2", action, empty, highlighted = false, overlay, children },
  ref
) {
  const t = useTranslations("app.applications");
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
        display: "flex",
        flexDirection: "column",
        gap: 1,
        p: 1.25,
        borderRadius: `${theme.tokens.radius.lg - 2}px`,
        border: 1,
        borderColor: highlighted ? theme.palette.primary.line : "divider",
        bgcolor: highlighted ? theme.palette.primary.soft : columnSurface(theme),
        transition: ["background-color", "border-color"]
          .map((property) => `${property} ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`)
          .join(", "),
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      })}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minHeight: 26 }}>
        <Typography
          id={headingId}
          // Focus can land here when the column's last card goes from under it.
          tabIndex={-1}
          component={titleComponent}
          variant="body2"
          sx={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            alignItems: "center",
            gap: 1,
            px: 0.25,
            fontWeight: 600,
            outline: "none",
          }}
        >
          {marker}
          <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {title}
          </Box>{" "}
          <Box
            component="span"
            sx={(theme) => ({
              ml: "auto",
              typography: "caption",
              fontFamily: theme.tokens.font.mono,
              fontWeight: 500,
              color: "text.secondary",
            })}
          >
            {count}
          </Box>
        </Typography>
        {action}
      </Box>
      <Box sx={{ position: "relative", flex: 1, display: "flex", flexDirection: "column" }}>
        <Box
          component="ul"
          aria-labelledby={headingId}
          sx={{
            listStyle: "none",
            m: 0,
            p: 0,
            flex: 1,
            minHeight: 90,
            display: "flex",
            flexDirection: "column",
            gap: 1,
          }}
        >
          {children}
          {count === 0 && empty !== null && (
            <Typography
              component="li"
              variant="caption"
              sx={{
                color: "text.secondary",
                py: 3,
                px: 1,
                textAlign: "center"
              }}>
              {empty === undefined ? t("board.noApplications") : empty}
            </Typography>
          )}
        </Box>
        {overlay}
      </Box>
    </Box>
  );
});

export default ColumnShell;
