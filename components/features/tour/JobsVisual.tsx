"use client";

import NextLink from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import JobCard from "@/components/jobs/JobCard";
import { openJobsText } from "@/components/jobs/BoardStatsLine";
import { getPublicJobPath, isHttpUrl } from "@/lib/jobs/jobUtils";
import type { BoardStats, FeedItem } from "@/types/jobs.types";
import { FitWidth, tourFrameSx } from "./parts";

/** How many of the newest jobs the stack shows. */
const SHOWN = 3;

/** Each card's width, and how far each one sits to the right of the one above it. */
const CARD_WIDTH = 396;
const STEP = 24;
const STACK_WIDTH = CARD_WIDTH + STEP * (SHOWN - 1);

/** One job as the home page's strip draws it: the board's own card without its description, with Tailor CV and Apply. */
function StackCard({ item, offset }: { item: FeedItem; offset: number }) {
  const href = getPublicJobPath(item.job);
  const applyUrl = isHttpUrl(item.job.url) ? item.job.url : null;
  return (
    <JobCard
      job={{ ...item.job, description: "" }}
      requirements={item.requirements}
      href={href}
      // No description here, so no note that it is only the source's short one.
      hasCustomDescription
      sx={{ width: CARD_WIDTH, ml: `${offset}px`, height: "auto" }}
      actions={
        <>
          <Button
            component={NextLink}
            href={href}
            size="small"
            startIcon={<AutoAwesomeOutlinedIcon />}
            sx={(theme) => ({
              color: "primary.text",
              bgcolor: "primary.soft",
              border: `1px solid ${theme.palette.primary.line}`,
              "&:hover": { bgcolor: "primary.soft", borderColor: "primary.main" },
            })}
          >
            Tailor CV
          </Button>
          {applyUrl && (
            <Button
              href={applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              endIcon={<OpenInNewIcon />}
              sx={{ color: "text.primary" }}
            >
              Apply
            </Button>
          )}
        </>
      }
    />
  );
}

export interface JobsVisualProps {
  /** The board's newest jobs; the first three are shown. */
  jobs: FeedItem[];
  /** The board's size, for the line under the cards; the line is left out without it. */
  stats: BoardStats | null;
}

/**
 * The newest jobs on the board as its own cards, stacked a step to the right
 * of each other, with the board's size in mono under them. Nothing without
 * jobs. Drawn at the cards' width and scaled down on phones.
 */
export default function JobsVisual({ jobs, stats }: JobsVisualProps) {
  const shown = jobs.slice(0, SHOWN);
  if (shown.length === 0) return null;

  return (
    <Box sx={(theme) => ({ ...tourFrameSx(theme), display: "flex", flexDirection: "column", justifyContent: "center", gap: 2 })}>
      <FitWidth width={STACK_WIDTH}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          {shown.map((item, index) => (
            <StackCard key={item.postingId} item={item} offset={index * STEP} />
          ))}
        </Box>
      </FitWidth>
      {stats && (
        <Typography
          variant="caption"
          component="p"
          sx={[{ color: "text.secondary", textAlign: "center" }, (theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400 })]}
        >
          {`${openJobsText(stats)}.`}
        </Typography>
      )}
    </Box>
  );
}
