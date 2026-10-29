"use client";

import React from "react";
import { Box, Button, CircularProgress, Typography, type AlertColor } from "@mui/material";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import InsightsIcon from "@mui/icons-material/Insights";
import AddToChatButton from "@/components/ui/AddToChatButton";
import MatchRing from "@/components/ui/MatchRing";
import JobRequirementChips, { requirementChipEntries } from "@/components/jobs/JobRequirementChips";
import OutdatedScoreChip from "@/components/jobs/OutdatedScoreChip";
import {
  CARD_QUEUED_TOOLTIP,
  CARD_SCORE_TOOLTIP,
  CardScoreErrorLine,
  cardFreeScoreTooltip,
} from "@/components/dashboard/views/jobs-for-you/components/CardScoreButton";
import { describeMatchRun } from "@/components/dashboard/views/jobs-for-you/components/RunProgressBanner";
import type { CardScoreError } from "@/components/dashboard/views/jobs-for-you/hooks/useCardScoring";
import { SHORT_DESCRIPTION_NOT_SCORED_NOTE, shownSummary } from "@/lib/jobs/jobUtils";
import type { FeedItem, MatchRun } from "@/types/jobs.types";

/** What the page says while the job is being scored. */
export const SCORING_MESSAGE = "Scoring the posting against your profile...";

/** What a score costs, as a job card's Score says it: free while free scores are left, else the usual cost. */
export const scoreCostText = (freeScoresLeft: number): string =>
  freeScoresLeft > 0 ? cardFreeScoreTooltip(freeScoresLeft) : CARD_SCORE_TOOLTIP;

/** The colour of a finished run's summary: muted when it went well, the status colour when not. */
const RUN_SUMMARY_COLOR: Record<AlertColor, string> = {
  success: "text.secondary",
  info: "text.secondary",
  warning: "warning.text",
  error: "error.text",
};

export interface ScoredJobProps {
  item: FeedItem;
  /** Scores the job (`POST postings/:postingId/score`); offered while it has no score and can be scored. */
  onScore: () => void;
  /** The score request is on its way. */
  requesting: boolean;
  /** Why the last score request failed. */
  error: CardScoreError | null;
  /** The run that scored the job on this page, once it ended: what it scored and what it cost. */
  finishedRun: MatchRun | null;
  /** Free scores left (`search-status`): Score is free while any are. */
  freeScoresLeft: number;
}

/**
 * The job the New CV page tailors for, shown as a scored job card shows it:
 * the title, company and location, the match ring, each requirement met,
 * partial or missing, and the judge's sentence. While the job has no score
 * it offers Score with its cost (free while free scores are left), then
 * says it waits or scores; once the run ends, what it cost. Add to chat
 * makes the job the chat's context.
 */
export default function ScoredJob({ item, onScore, requesting, error, finishedRun, freeScoresLeft }: ScoredJobProps) {
  const { job, match } = item;
  const title = job.title || "Job";
  const meta = [job.company, (job.location || "").trim()].filter(Boolean).join(" · ");
  const entries = requirementChipEntries(match);
  const summary = shownSummary(match, item.outdatedReason);
  const busy = requesting || Boolean(item.scoring);
  const offerScore = !match && !busy && item.scorable !== false;
  const runSummary = finishedRun ? describeMatchRun(finishedRun, job.title || null) : null;

  return (
    <Box component="section" aria-label="Job" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto", alignItems: "start", gap: 1.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ overflowWrap: "anywhere" }}>
            {title}
          </Typography>
          {meta && (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
              {meta}
            </Typography>
          )}
        </Box>
        {match && <MatchRing score={match.overall} />}
        <AddToChatButton
          item={{
            id: `job-${item.postingId}`,
            type: "job",
            data: {
              jobTitle: job.title || undefined,
              companyName: job.company || undefined,
              jobDescription: item.customDescription || job.description,
              jobPostUrl: job.url || undefined,
            },
            label: job.title || job.company || "Job",
          }}
        />
      </Box>

      {entries.length > 0 && (
        <Box role="group" aria-label="Requirements" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}>
          <JobRequirementChips entries={entries} max={entries.length} />
        </Box>
      )}
      {match && item.scoreOutdated && !busy && (
        <Box>
          <OutdatedScoreChip reason={item.outdatedReason} />
        </Box>
      )}
      {summary && (
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
          <FactCheckOutlinedIcon fontSize="small" aria-hidden sx={{ mt: 0.25, color: "primary.text" }} />
          <Typography variant="body2">{summary}</Typography>
        </Box>
      )}

      {/* Mounted from the start, so the queued and scoring states are announced. */}
      <Box role="status" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        {busy && (
          <>
            <CircularProgress size={16} aria-hidden />
            <Typography variant="body2" color="text.secondary">
              {item.scoring === "queued" ? CARD_QUEUED_TOOLTIP : SCORING_MESSAGE}
            </Typography>
          </>
        )}
        {!busy && runSummary && (
          <Typography variant="body2" color={RUN_SUMMARY_COLOR[runSummary.severity]}>
            {runSummary.message}
          </Typography>
        )}
      </Box>

      {offerScore && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
          <Button variant="outlined" startIcon={<InsightsIcon fontSize="small" />} onClick={onScore}>
            Score job
          </Button>
          <Typography variant="caption" color="text.secondary">
            {scoreCostText(freeScoresLeft)}
          </Typography>
        </Box>
      )}
      {!match && !busy && item.scorable === false && (
        <Typography variant="body2" color="text.secondary">
          {SHORT_DESCRIPTION_NOT_SCORED_NOTE}
        </Typography>
      )}
      {error && !busy && !match && <CardScoreErrorLine error={error} />}
    </Box>
  );
}
