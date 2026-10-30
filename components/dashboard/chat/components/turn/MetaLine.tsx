"use client";

import React, { useId, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { Theme } from "@mui/material/styles";
import type { ContextGroup } from "@/types/context-gathering.types";
import { formatCurrencyValue, formatElapsedTime } from "@/lib/formatters";
import { ContextGatheringItem } from "../ContextGatheringItem";
import type { TurnSummary } from "./turnModel";

/** Cents as dollars and cents; a cost under a cent reads "<$0.01". */
export function formatCost(cents: number): string {
  return cents > 0 && cents < 1 ? "<$0.01" : `$${formatCurrencyValue(cents)}`;
}

/** "3 steps · $0.46 · 42s · Context: 2 items", leaving out what the turn did not have. */
export function metaLineText(summary: TurnSummary): string {
  const parts: string[] = [];
  if (summary.steps > 0) parts.push(`${summary.steps} ${summary.steps === 1 ? "step" : "steps"}`);
  if (summary.creditsUsed) parts.push(formatCost(summary.creditsUsed));
  if (summary.elapsedTime) parts.push(formatElapsedTime(summary.elapsedTime));
  if (summary.contextCount > 0) parts.push(`Context: ${summary.contextCount} ${summary.contextCount === 1 ? "item" : "items"}`);
  return parts.join(" · ");
}

const lineSx = (theme: Theme) => ({
  ...theme.typography.caption,
  fontFamily: theme.tokens.font.mono,
  fontWeight: 400,
  color: "text.secondary",
});

/**
 * The turn's closing line: its steps, cost, time and gathered context. With
 * context it opens to what Curri's specialists gathered, item by item.
 */
export default function MetaLine({ summary, contextGroups }: { summary: TurnSummary; contextGroups: ContextGroup[] }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const text = metaLineText(summary);
  if (!text) return null;

  if (summary.contextCount === 0) {
    return (
      <Typography component="div" data-testid="meta-line" sx={lineSx}>
        {text}
      </Typography>
    );
  }

  return (
    <Box>
      <ButtonBase
        data-testid="meta-line"
        aria-expanded={open}
        aria-controls={open ? detailsId : undefined}
        onClick={() => setOpen(!open)}
        sx={(theme) => ({
          ...lineSx(theme),
          gap: 0.5,
          borderRadius: `${theme.tokens.radius.sm}px`,
          textAlign: "left",
          "&:hover": { color: "text.primary" },
          "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        })}
      >
        {text}
        <ExpandMoreIcon
          fontSize="inherit"
          aria-hidden="true"
          sx={(theme) => ({
            transform: open ? "rotate(180deg)" : "none",
            transition: `transform ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          })}
        />
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <Box id={detailsId} role="region" aria-label="Gathered context" sx={{ mt: 1, display: "flex", flexDirection: "column", gap: 1.5 }}>
          {contextGroups.map((group) => (
            <Box key={group.category}>
              <Typography variant="caption" component="h4" sx={{ m: 0, mb: 0.75, color: "text.primary" }}>
                {group.category}
              </Typography>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
                {group.items.map((item, index) => (
                  <ContextGatheringItem key={`${item.id}-${index}`} item={item} />
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}
