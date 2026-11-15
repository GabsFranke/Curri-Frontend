"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { StripCard } from "@/components/landing/JobsStrip";
import { openJobsText } from "@/components/jobs/BoardStatsLine";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { BoardStats, FeedItem } from "@/types/jobs.types";
import { FitWidth, tourFrameSx } from "./parts";

/** How many of the newest jobs the stack shows. */
const SHOWN = 3;

/** Each card's width, and how far each one sits to the right of the one above it. */
const CARD_WIDTH = 396;
const STEP = 24;
const STACK_WIDTH = CARD_WIDTH + STEP * (SHOWN - 1);

export interface JobsVisualProps {
  /** The board's newest jobs; the first three are shown. */
  jobs: FeedItem[];
  /** The board's size, for the line under the cards; the line is left out without it. */
  stats: BoardStats | null;
}

/**
 * The newest jobs on the board as the home page strip's cards, stacked a
 * step to the right of each other, with the board's size in mono under them.
 * Nothing without jobs. Drawn at the cards' width and scaled down on phones.
 */
export default function JobsVisual({ jobs, stats }: JobsVisualProps) {
  const text = useJobsText();
  const shown = jobs.slice(0, SHOWN);
  if (shown.length === 0) return null;

  return (
    <Box sx={(theme) => ({ ...tourFrameSx(theme), display: "flex", flexDirection: "column", justifyContent: "center", gap: 2 })}>
      <FitWidth width={STACK_WIDTH}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          {shown.map((item, index) => (
            <StripCard key={item.postingId} item={item} sx={{ width: CARD_WIDTH, ml: `${index * STEP}px` }} />
          ))}
        </Box>
      </FitWidth>
      {stats && (
        <Typography
          variant="caption"
          component="p"
          sx={[{ color: "text.secondary", textAlign: "center" }, (theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400 })]}
        >
          {`${openJobsText(stats, text)}.`}
        </Typography>
      )}
    </Box>
  );
}
