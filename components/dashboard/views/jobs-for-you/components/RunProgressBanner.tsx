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

/** Shown while a search run that will start the free match (`freeMatch.status: requested`) is active. */
export const FREE_MATCH_SEARCH_NOTE = "Your free match will score the top results.";

const FREE_MATCH_NOTICES: Record<NonNullable<FreeMatchOutcome["reason"]>, string> = {
  FREE_MATCH_UNAVAILABLE: "Your free match is no longer available. Review the cost before scoring.",
  MATCH_IN_PROGRESS:
    "Your free match did not start because another scoring run was in progress. Review before scoring.",
  MATCH_LIMIT_EXCEEDED: "Your free match did not start because there were too many jobs. Review before scoring.",
};

/** No reason: the start failed unexpectedly, so the free match may still be available (the estimate says). */
const FREE_MATCH_NOT_STARTED = "Your free match could not start. Review the jobs before scoring.";

/** Why the free match of a search run did not start, for the score dialog's notice. */
export function getFreeMatchNotice(reason: FreeMatchOutcome["reason"]): string {
  return reason ? FREE_MATCH_NOTICES[reason] : FREE_MATCH_NOT_STARTED;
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

/**
 * Why a search run failed: `error` null means every provider request failed
 * (see `failures`), `INTERNAL` an unexpected server error, `INTERRUPTED` a
 * run whose worker stopped (lease lapsed).
 */
function describeSearchFailure(run: SearchRun): string {
  switch (run.error) {
    case "PROVIDER_BUDGET_EXCEEDED":
      return "You have run a lot of job searches in a short time. Please wait a few minutes and try again.";
    case "INTERRUPTED":
      return "The search stopped before it finished. Please try again.";
    case "INTERNAL":
      return "Something went wrong on our side while searching. Please try again.";
    default:
      return "No job source responded, so no jobs were found. Please try again later.";
  }
}

/** Summary of a finished search run (results, degraded sources, free match outcome). */
export function describeSearchRun(run: SearchRun): Summary {
  if (run.status === "failed") {
    // A failed run never used the free match (its outcome is `no_results`).
    const freeMatch = run.freeMatch?.status === "no_results" ? "Your free match is still available." : null;
    return { severity: "error", message: sentences(describeSearchFailure(run), freeMatch) };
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

/** The cost sentence of a finished match run; `charge` is null until the run is terminal. */
function describeCharge(run: MatchRun): string | null {
  const { charge } = run;
  if (!charge) return null;
  if (charge.free) return run.scored > 0 ? "This was your free match." : null;
  if (charge.costCents > 0) return `Charged ${formatCurrency(charge.costCents)}.`;
  // Tokens were used but no cost is recorded yet: the charge is retried server side.
  if (charge.promptTokens + charge.completionTokens > 0) {
    return "The charge is still being processed and will show in your billing history.";
  }
  return "No charge.";
}

/** Summary of a finished match run (scored, skipped, cost). */
export function describeMatchRun(run: MatchRun): Summary {
  const skipped = run.skipped.length > 0 ? `${run.skipped.length} could not be analyzed.` : null;
  const cost = describeCharge(run);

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
}

const STACK: SxProps<Theme> = { display: "flex", flexDirection: "column", gap: 1.5 };

/** Out of the layout but still read by screen readers: the status region while no run is active. */
const VISUALLY_HIDDEN: SxProps<Theme> = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: "0",
};

/**
 * Background run status for the job inbox: "Searching N searches..." while a
 * search run is active, "Scoring X of Y" with a determinate bar while a match
 * run is active, and a dismissible summary of each run that finished. The
 * progress lives in one `role="status"` region that stays mounted (empty
 * between runs), so screen readers announce each change of its text.
 */
export default function RunProgressBanner({
  searchRun,
  searchSummary,
  onDismissSearchSummary,
  matchRun,
  onDismissMatchSummary,
}: RunProgressBannerProps) {
  const searching = searchRun !== null && isSearchRunActive(searchRun);
  const scoring = matchRun !== null && isMatchRunActive(matchRun);
  const search = searchSummary ? describeSearchRun(searchSummary) : null;
  const match = matchRun && !scoring ? describeMatchRun(matchRun) : null;
  const processed = matchRun ? matchRun.scored + matchRun.skipped.length : 0;
  const total = matchRun?.total ?? 0;

  return (
    <>
      {(search || match) && (
        <Box sx={STACK}>
          {search && (
            <Alert severity={search.severity} onClose={onDismissSearchSummary}>
              {search.message}
            </Alert>
          )}
          {match && (
            <Alert severity={match.severity} onClose={onDismissMatchSummary}>
              {match.message}
            </Alert>
          )}
        </Box>
      )}
      <Box role="status" sx={searching || scoring ? STACK : VISUALLY_HIDDEN}>
        {searching && (
          <Box>
            <Typography variant="body2" sx={{ mb: 0.75 }}>
              {`Searching ${searchesLabel(searchRun.queries.length)}...`}
            </Typography>
            <LinearProgress aria-label="Search progress" />
            {searchRun.freeMatch?.status === "requested" && (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.75 }}>
                {FREE_MATCH_SEARCH_NOTE}
              </Typography>
            )}
          </Box>
        )}
        {scoring && (
          <Box>
            <Typography variant="body2" sx={{ mb: 0.75 }}>
              {`Scoring ${Math.min(processed, total)} of ${total}${matchRun.free ? " (free)" : ""}`}
            </Typography>
            <LinearProgress
              variant="determinate"
              value={total > 0 ? Math.min(100, (processed / total) * 100) : 0}
              aria-label="Scoring progress"
            />
          </Box>
        )}
      </Box>
    </>
  );
}
