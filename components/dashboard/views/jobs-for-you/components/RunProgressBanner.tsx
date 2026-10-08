"use client";

import React from "react";
import { Alert, Box, LinearProgress, Typography } from "@mui/material";
import type { AlertColor } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { formatCurrency } from "@/lib/formatters";
import { getDegradedMessage, isMatchRunActive, isSearchRunActive } from "@/lib/jobs/jobUtils";
import type { FreeMatchOutcome, MatchRun, SearchRun } from "@/types/jobs.types";

interface Summary {
  severity: AlertColor;
  message: string;
}

const jobsLabel = (count: number) => `${count} ${count === 1 ? "job" : "jobs"}`;
const searchesLabel = (count: number) => `${count} ${count === 1 ? "search" : "searches"}`;
const sentences = (...parts: Array<string | null>) => parts.filter(Boolean).join(" ");

const FREE_MATCH_NOTICES: Record<NonNullable<FreeMatchOutcome["reason"]>, string> = {
  FREE_MATCH_UNAVAILABLE: "Your free match is no longer available. Review the cost before scoring.",
  MATCH_IN_PROGRESS:
    "Your free match did not start because another scoring run was in progress. Review before scoring.",
  MATCH_LIMIT_EXCEEDED: "Your free match did not start because there were too many jobs. Review before scoring.",
};

/** Why the free match of a search run did not start, for the score dialog's notice. */
export function getFreeMatchNotice(reason: FreeMatchOutcome["reason"]): string {
  return FREE_MATCH_NOTICES[reason ?? "FREE_MATCH_UNAVAILABLE"];
}

function describeFreeMatch(freeMatch: FreeMatchOutcome | null): string | null {
  switch (freeMatch?.status) {
    case "started":
      return "Scoring them with your free match now.";
    case "no_results":
      return "There were no jobs to score, so your free match is still available.";
    case "unavailable":
      return getFreeMatchNotice(freeMatch.reason);
    default:
      return null;
  }
}

/** Summary of a finished search run (results, degraded sources, free match outcome). */
export function describeSearchRun(run: SearchRun): Summary {
  if (run.status === "failed") {
    let message = "The search failed. Please try again.";
    if (run.error === "PROVIDER_BUDGET_EXCEEDED") {
      message = "You have run a lot of job searches in a short time. Please wait a few minutes and try again.";
    } else if (run.error === "INTERRUPTED") {
      message = "The search stopped before it finished. Please try again.";
    } else if (run.failures.length > 0) {
      message = "No job source responded. Please try again later.";
    }
    return { severity: "error", message };
  }

  const found =
    run.postingsFound > 0
      ? `Found ${jobsLabel(run.postingsFound)}, ${run.newPostings} new.`
      : "No jobs found for these searches. Try different or broader searches.";
  const freeMatch = describeFreeMatch(run.freeMatch);
  if (run.status === "partial") {
    return { severity: "warning", message: sentences(getDegradedMessage(run.failures), found, freeMatch) };
  }
  return { severity: run.postingsFound > 0 ? "success" : "info", message: sentences(found, freeMatch) };
}

/** Summary of a finished match run (scored, skipped, cost). */
export function describeMatchRun(run: MatchRun): Summary {
  const skipped = run.skipped.length > 0 ? `${run.skipped.length} could not be analyzed.` : null;
  let cost: string | null = null;
  if (run.charge?.free) {
    if (run.scored > 0) cost = "This was your free match.";
  } else if (run.charge) {
    cost = run.charge.costCents > 0 ? `Charged ${formatCurrency(run.charge.costCents)}.` : "No charge.";
  }

  if (run.status === "failed") {
    const head =
      run.error === "INTERRUPTED" ? "Scoring stopped before it finished." : "Scoring failed. Please try again.";
    const scored = run.scored > 0 ? `${jobsLabel(run.scored)} scored.` : null;
    return { severity: "error", message: sentences(head, scored, cost) };
  }
  if (run.scored === 0) {
    return { severity: "warning", message: sentences("None of these jobs could be scored right now.", skipped, cost) };
  }
  return { severity: "success", message: sentences(`Scored ${jobsLabel(run.scored)}.`, skipped, cost) };
}

export interface RunProgressBannerProps {
  /** The latest search run; its progress shows while it is queued or running. */
  searchRun: SearchRun | null;
  /** A search run that finished while the view was open; its summary shows until dismissed. */
  searchSummary?: SearchRun | null;
  onDismissSearchSummary?: () => void;
  /** The followed match run: progress while active, its summary once terminal. */
  matchRun: MatchRun | null;
  onDismissMatchSummary?: () => void;
  sx?: SxProps<Theme>;
}

/**
 * Background run status for the job inbox: "Searching N searches..." while a
 * search run is active, "Scoring X of Y" with a determinate bar while a match
 * run is active, and a dismissible summary of each run that finished.
 */
export default function RunProgressBanner({
  searchRun,
  searchSummary,
  onDismissSearchSummary,
  matchRun,
  onDismissMatchSummary,
  sx,
}: RunProgressBannerProps) {
  const searching = searchRun !== null && isSearchRunActive(searchRun);
  if (!searching && !searchSummary && !matchRun) return null;

  const search = searchSummary ? describeSearchRun(searchSummary) : null;
  const processed = matchRun ? matchRun.scored + matchRun.skipped.length : 0;
  const total = matchRun?.total ?? 0;

  return (
    <Box sx={[{ display: "flex", flexDirection: "column", gap: 1.5 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {searching && (
        <Box role="status">
          <Typography variant="body2" sx={{ mb: 0.75 }}>
            {`Searching ${searchesLabel(searchRun.queries.length)}...`}
          </Typography>
          <LinearProgress aria-label="Search progress" />
        </Box>
      )}
      {search && (
        <Alert severity={search.severity} onClose={onDismissSearchSummary}>
          {search.message}
        </Alert>
      )}
      {matchRun &&
        (isMatchRunActive(matchRun) ? (
          <Box role="status">
            <Typography variant="body2" sx={{ mb: 0.75 }}>
              {`Scoring ${Math.min(processed, total)} of ${total}${matchRun.free ? " (free)" : ""}`}
            </Typography>
            <LinearProgress
              variant="determinate"
              value={total > 0 ? Math.min(100, (processed / total) * 100) : 0}
              aria-label="Scoring progress"
            />
          </Box>
        ) : (
          <Alert severity={describeMatchRun(matchRun).severity} onClose={onDismissMatchSummary}>
            {describeMatchRun(matchRun).message}
          </Alert>
        ))}
    </Box>
  );
}
