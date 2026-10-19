"use client";

import React from "react";
import NextLink from "next/link";
import { Box, Button, LinearProgress, Typography } from "@mui/material";
import Toast from "@/components/common/Toast";
import type { AlertColor } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { formatCurrency } from "@/lib/formatters";
import {
  PROFILE_PATH,
  formatEstimatedCost,
  getDegradedMessage,
  isMatchRunActive,
  isSearchRunActive,
} from "@/lib/jobs/jobUtils";
import type {
  AutoScoreOutcome,
  MatchRun,
  MatchRunErrorCode,
  SearchRun,
  SkippedPosting,
  SkippedReason,
} from "@/types/jobs.types";
import { BILLING_PATH } from "./InsufficientFundsAlert";

/** What auto-score left unscored, for the Score dialog's "Top N" choice. */
export type RemainingSelection = NonNullable<AutoScoreOutcome["remainingSelection"]>;

/** A control under a search summary: score what auto-score left, add balance, change the limit, fill the profile. */
export type SearchSummaryAction =
  | { kind: "score"; selection: RemainingSelection }
  | { kind: "addBalance" }
  | { kind: "changeAutoScore" }
  | { kind: "completeProfile" };

interface Summary {
  severity: AlertColor;
  message: string;
}

export interface SearchSummary extends Summary {
  actions: SearchSummaryAction[];
}

const jobsLabel = (count: number) => `${count} ${count === 1 ? "job" : "jobs"}`;
const searchesLabel = (count: number) => `${count} ${count === 1 ? "search" : "searches"}`;
const sentences = (...parts: Array<string | null>) => parts.filter(Boolean).join(" ");

/** Auto-score scores at most this many jobs per search (`ScoreSettings.maxJobsPerSearch`). */
const AUTO_SCORE_MAX_JOBS = 200;

/** A free run whose free scores all went back: it scored nothing. */
export const FREE_SCORES_NOT_USED = "Your free scores were not used.";

/** "Used 3 free scores." */
const freeScoresUsed = (count: number) => `Used ${count} free ${count === 1 ? "score" : "scores"}.`;

/** Why some of the jobs a search queued for auto-score were left: "by your $1.00 limit". */
function describeStoppedBy(outcome: AutoScoreOutcome): string {
  switch (outcome.stoppedBy) {
    case "cost_limit":
      return ` by your ${formatCurrency(outcome.limitCents)} limit`;
    case "balance":
      return " by your balance";
    case "job_cap":
      return ` (at most ${AUTO_SCORE_MAX_JOBS} per search)`;
    case "queue_cap":
      return " (the scoring queue is full)";
    default:
      return "";
  }
}

interface AutoScoreSummary {
  text: string | null;
  /** Something kept auto-score from scoring: the summary is at least a warning. */
  problem: boolean;
  /** Worth knowing, not a success: a success summary reads as info. */
  info?: boolean;
  actions: SearchSummaryAction[];
}

const jobsWord = (count: number) => (count === 1 ? "job" : "jobs");

/**
 * The auto-score sentence of a finished search run and its controls. Jobs
 * that were all waiting in other runs already add nothing; "Score them" is
 * offered whenever the run says what was left. An auto run with no cost is
 * one on free scores: when it left jobs with no other reason (`stoppedBy`
 * null), the free scores covered only those it took.
 */
function describeAutoScoreOutcome(
  outcome: AutoScoreOutcome | null | undefined,
  postingsFound: number
): AutoScoreSummary {
  const none: AutoScoreSummary = { text: null, problem: false, actions: [] };
  if (!outcome) return none;
  const scoreThem: SearchSummaryAction[] = outcome.remainingSelection
    ? [{ kind: "score", selection: outcome.remainingSelection }]
    : [];
  // Every candidate is already counted in another run.
  if (outcome.queued === 0 && outcome.inOtherRuns > 0 && outcome.leftUnscored === 0) return none;

  switch (outcome.status) {
    case "queued": {
      if (outcome.queued === 0) return { ...none, actions: scoreThem };
      const left = outcome.leftUnscored;
      const free = !(outcome.estimatedCostCents > 0);
      const cost = free ? "free" : formatEstimatedCost(outcome.estimatedCostCents);
      return {
        text: sentences(
          `Auto-score is scoring ${outcome.queued} new ${jobsWord(outcome.queued)} (${cost}).`,
          left > 0 ? `${left} more ${left === 1 ? "was" : "were"} left unscored${describeStoppedBy(outcome)}.` : null,
          free && left > 0 && !outcome.stoppedBy
            ? `Your free scores covered ${outcome.queued}. The rest cost to score.`
            : null
        ),
        problem: false,
        actions: scoreThem,
      };
    }
    case "skipped":
      switch (outcome.skipReason) {
        case "no_candidates":
          return { text: postingsFound > 0 ? "No new jobs to score." : null, problem: false, actions: scoreThem };
        case "insufficient_balance":
          return {
            text: "Not enough balance to score new jobs.",
            problem: true,
            actions: [{ kind: "addBalance" }, ...scoreThem],
          };
        case "limit_too_low":
          return {
            text: "Your auto-score limit is too low to score a job.",
            problem: true,
            actions: [{ kind: "changeAutoScore" }, ...scoreThem],
          };
        case "queue_full":
          return {
            text: "Too many scoring requests are waiting. New jobs were not scored.",
            problem: true,
            actions: scoreThem,
          };
        case "profile_incomplete":
          return {
            text: "Add your profile to score jobs.",
            problem: false,
            info: true,
            actions: [{ kind: "completeProfile" }],
          };
        default:
          // Turned off before the search ended: nothing to say.
          return { ...none, actions: scoreThem };
      }
    case "not_started":
      return { text: "New jobs could not be scored automatically.", problem: true, actions: scoreThem };
    default:
      return none;
  }
}

/**
 * Why a search run failed: `error` null means no job source answered (every
 * request failed, see `failures`), `INTERNAL` an unexpected server error,
 * `INTERRUPTED` a run whose worker stopped (lease lapsed).
 */
function describeSearchFailure(run: SearchRun): string {
  switch (run.error) {
    case "INTERRUPTED":
      return "The search stopped before it finished. Please try again.";
    case "INTERNAL":
      return "Something went wrong on our side while searching. Please try again.";
    default:
      return "We could not reach our job sources, so no jobs were found. Please try again in a few minutes.";
  }
}

export interface DescribeSearchRunOptions {
  /** Filters are active on the list: it may show fewer jobs than the run found. */
  filtersActive?: boolean;
}

/**
 * Summary of a finished search run (results, degraded sources, then the
 * auto-score outcome) and its controls. A partial run whose failures are not
 * worth a notice (sources that are not set up) reads as completed. An
 * auto-score problem (no balance, a limit too low, a full queue, not
 * started) makes a success or info summary a warning; an incomplete profile
 * makes a success one info. An older run's free match outcome is not said.
 */
export function describeSearchRun(
  run: SearchRun,
  { filtersActive = false }: DescribeSearchRunOptions = {}
): SearchSummary {
  if (run.status === "failed") {
    return { severity: "error", message: describeSearchFailure(run), actions: [] };
  }

  const degraded = run.status === "partial" ? getDegradedMessage(run.failures) : null;
  let found: string;
  if (run.postingsFound > 0) {
    found = sentences(
      `Found ${jobsLabel(run.postingsFound)}, ${run.newPostings} new.`,
      filtersActive ? "Your filters may hide some of them." : null
    );
  } else {
    // With sources down, broader searches would not help.
    found = degraded
      ? "No jobs found for these searches."
      : "No jobs found for these searches. Try different or broader searches.";
  }
  const autoScore = describeAutoScoreOutcome(run.autoScore, run.postingsFound);
  const { actions } = autoScore;
  const shortOnes = describeShortDescriptions(run.autoScore?.unscorable ?? 0);
  if (degraded) {
    return {
      severity: "warning",
      message: sentences(degraded, found, autoScore.text, shortOnes),
      actions,
    };
  }
  let severity: AlertColor = run.postingsFound > 0 && !autoScore.info ? "success" : "info";
  if (autoScore.problem) severity = "warning";
  return { severity, message: sentences(found, autoScore.text, shortOnes), actions };
}

/**
 * "3 jobs with only a short description were not scored.": jobs that cannot
 * be scored (the server's `unscorable`, `SHORT_DESCRIPTION` skips) until
 * their full description is added. Null for none.
 */
function describeShortDescriptions(count: number): string | null {
  if (count <= 0) return null;
  return count === 1
    ? "1 job with only a short description was not scored."
    : `${count} jobs with only a short description were not scored.`;
}

/**
 * The cost sentence of a finished match run; `charge` is null until the run
 * is terminal. A free run: how many free scores it used (the jobs it did not
 * score go back), or that none were used. A paid run: "Charged $X." with a
 * cost recorded; "still being processed" when it used tokens but no cost is
 * recorded yet; "No charge." when it used no tokens.
 */
function describeCharge(run: MatchRun): string | null {
  const { charge } = run;
  if (!charge) return null;
  if (charge.free) {
    // An older backend does not say how many: the jobs scored are the scores used.
    const used = charge.freeScoresUsed ?? run.scored;
    return used > 0 ? freeScoresUsed(used) : FREE_SCORES_NOT_USED;
  }
  if (charge.costCents > 0) return `Charged ${formatCurrency(charge.costCents)}.`;
  // Tokens were used but no cost is recorded yet: the charge is retried server side.
  if (charge.promptTokens + charge.completionTokens > 0) {
    return "The charge is still being processed and will show in your billing history.";
  }
  return "No charge.";
}

const were = (count: number) => (count === 1 ? "was" : "were");

/** Skipped jobs by reason, in this order; any other reason reads "could not be analyzed". */
const SKIPPED_TEXTS: Array<[SkippedReason, (count: number) => string]> = [
  ["NOT_FOUND", (count) => `${count} ${count === 1 ? "is" : "are"} no longer in your list.`],
  ["HIDDEN", (count) => `${count} ${were(count)} hidden.`],
  ["INSUFFICIENT_BALANCE", (count) => `${count} ${were(count)} not scored: not enough balance.`],
  [
    "COST_LIMIT",
    (count) => `${count} ${were(count)} not scored: ${count === 1 ? "it" : "they"} would cost more than agreed.`,
  ],
  // No longer scorable when the run started (its pasted full description was removed).
  ["SHORT_DESCRIPTION", (count) => describeShortDescriptions(count) ?? ""],
];

/** "1 is no longer in your list.", "2 were hidden.", ..., then "3 could not be analyzed." for the rest. */
function describeSkipped(skipped: SkippedPosting[]): string | null {
  const known = new Set<string>(SKIPPED_TEXTS.map(([reason]) => reason));
  const failed = skipped.filter((posting) => !known.has(posting.reason)).length;
  return (
    sentences(
      ...SKIPPED_TEXTS.map(([reason, text]) => {
        const count = skipped.filter((posting) => posting.reason === reason).length;
        return count > 0 ? text(count) : null;
      }),
      failed > 0 ? `${failed} could not be analyzed.` : null
    ) || null
  );
}

/** Why a match run failed or was cancelled. */
const MATCH_RUN_ERRORS: Record<MatchRunErrorCode, string> = {
  INTERRUPTED: "Scoring stopped before it finished.",
  INTERNAL: "Scoring failed. Please try again.",
  INSUFFICIENT_BALANCE: "Stopped: not enough balance.",
  COST_LIMIT: "Stopped at the cost you agreed to.",
  CANCELLED: "Cancelled.",
  AUTO_SCORE_OFF: "Cancelled because auto-score was turned off.",
  EXPIRED: "Waited too long and was cancelled.",
};

/** Why a single job's run did not score it, after its title: "not enough balance". */
const JOB_RUN_ERRORS: Record<MatchRunErrorCode, string | null> = {
  INTERRUPTED: "scoring stopped before it finished",
  INTERNAL: null,
  INSUFFICIENT_BALANCE: "not enough balance",
  COST_LIMIT: "it would cost more than agreed",
  CANCELLED: "it was cancelled",
  AUTO_SCORE_OFF: "auto-score was turned off",
  EXPIRED: "it waited too long",
};

/** Why a single job was skipped, after its title. */
const JOB_SKIP_REASONS: Partial<Record<SkippedReason, string>> = {
  NOT_FOUND: "it is no longer in your list",
  HIDDEN: "it was hidden",
  INSUFFICIENT_BALANCE: "not enough balance",
  COST_LIMIT: "it would cost more than agreed",
  SHORT_DESCRIPTION: "it only has a short description",
};

/**
 * `Could not score "Backend Developer": not enough balance.` for a run of
 * one job that did not score it; null when it did or the run is not one job.
 */
function describeJobRun(run: MatchRun, title: string): string | null {
  if (run.postingIds.length !== 1 || run.scored > 0) return null;
  let reason: string | null;
  if (run.status === "failed" || run.status === "cancelled") {
    reason = run.error ? JOB_RUN_ERRORS[run.error] : null;
  } else {
    const skip = run.skipped[0]?.reason;
    reason = skip ? (JOB_SKIP_REASONS[skip] ?? "it could not be analyzed") : null;
  }
  return reason ? `Could not score "${title}": ${reason}.` : `Could not score "${title}". Please try again.`;
}

/**
 * Summary of a finished match run (scored, skipped, cost); a cancelled run
 * is info (a warning when it expired). A run of one job whose title is
 * known names it when it did not score it.
 */
export function describeMatchRun(run: MatchRun, jobTitle?: string | null): Summary {
  const skipped = describeSkipped(run.skipped);
  const cost = describeCharge(run);
  const job = jobTitle ? describeJobRun(run, jobTitle) : null;
  if (job) {
    let severity: AlertColor = run.status === "completed" ? "warning" : "error";
    if (run.status === "cancelled") severity = run.error === "EXPIRED" ? "warning" : "info";
    return { severity, message: sentences(job, cost) };
  }

  if (run.status === "failed" || run.status === "cancelled") {
    const cancelled = run.status === "cancelled";
    const head = run.error ? MATCH_RUN_ERRORS[run.error] : cancelled ? MATCH_RUN_ERRORS.CANCELLED : MATCH_RUN_ERRORS.INTERNAL;
    const scored = run.scored > 0 ? `${jobsLabel(run.scored)} scored.` : null;
    let severity: AlertColor = "error";
    if (cancelled) severity = run.error === "EXPIRED" ? "warning" : "info";
    return { severity, message: sentences(head, scored, cost) };
  }
  if (run.scored === 0) {
    return { severity: "warning", message: sentences("None of these jobs could be scored right now.", skipped, cost) };
  }
  return { severity: "success", message: sentences(`Scored ${jobsLabel(run.scored)}.`, skipped, cost) };
}

/**
 * "40 more waiting (about $0.53)" behind a running run, "20 waiting (free)"
 * for a run on free scores, "40 waiting (no cost)" for a run that costs
 * nothing.
 */
function describeWaiting(run: MatchRun, behindRunning: boolean): string {
  let cost = "";
  if (run.free) cost = " (free)";
  else if (run.estimatedCostCents !== null) {
    cost = run.estimatedCostCents > 0 ? ` (${formatEstimatedCost(run.estimatedCostCents)})` : " (no cost)";
  }
  return `${run.total} ${behindRunning ? "more " : ""}waiting${cost}`;
}

/** The run's jobs it scored or skipped; a skipped job that is not one of its jobs (NOT_FOUND) is not counted. */
function processedOf(run: MatchRun): number {
  const own = new Set(run.postingIds);
  return run.scored + run.skipped.filter((posting) => own.has(posting.postingId)).length;
}

export interface RunProgressBannerProps {
  /** The latest search run; its progress shows while it is queued or running. */
  searchRun: SearchRun | null;
  /** A search run that finished while the view was open; its summary toast shows until dismissed. */
  searchSummary?: SearchRun | null;
  /** The summary toast closed (its Close, or its time when it has no buttons). */
  onDismissSearchSummary?: () => void;
  /** Filters are active on the list: the summary says they may hide some of the jobs found. */
  filtersActive?: boolean;
  /** "Score them" under the search summary: what auto-score left. Without it, no button. */
  onScoreRemaining?: (selection: RemainingSelection) => void;
  /** "Change" under the search summary: opens the auto-score setting from it. Without it, no button. */
  onChangeAutoScore?: (opener: HTMLElement) => void;
  /** The scoring queue (`match-runs/active`): the bulk lane's progress and its waiting runs. */
  matchRuns?: MatchRun[];
  /** Finished runs to summarize, each in a toast until dismissed (it closes by itself after a while). */
  finishedMatchRuns?: MatchRun[];
  onDismissMatchSummary?: (run: MatchRun) => void;
  /** "Cancel" on each waiting bulk run (the caller confirms a paid one). Without it, no button. */
  onCancelMatchRun?: (run: MatchRun) => void;
  /** Runs being cancelled: their Cancel waits. */
  cancellingRunIds?: ReadonlySet<string>;
  /** The title of a job, when known, so a summary of one job's run can name it. */
  jobTitleOf?: (postingId: string) => string | null;
  /**
   * The banner's root: always mounted and focusable from code (`tabIndex`
   * -1), a place for focus when a run's row goes away.
   */
  areaRef?: React.Ref<HTMLDivElement>;
}

const STACK: SxProps<Theme> = { display: "flex", flexDirection: "column", gap: 1.5 };

/** The root while a run shows its progress, spaced like the page's sections. */
const AREA: SxProps<Theme> = { display: "flex", flexDirection: "column", gap: 2, "&:focus": { outline: "none" } };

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

const NO_RUNS: MatchRun[] = [];
const NO_IDS: ReadonlySet<string> = new Set();

/**
 * Background run status for the job inbox: "Searching N searches..." while a
 * search run is active; for the bulk scoring lane (the Score dialog and
 * auto-score), "Scoring X of Y" with a determinate bar
 * and each run waiting behind it ("40 more waiting (about $0.53)", with
 * Cancel); and a toast summing up each run that finished, the search
 * summary with its auto-score sentence and controls (it stays until closed
 * while it has buttons; the others close by themselves, which dismisses
 * them too). Screen readers hear a short polite line that changes only when
 * a search or a scoring run starts or ends (one `role="status"` that stays
 * mounted), not every count; the summaries are alerts. Single jobs scored
 * from their card show their state on the card.
 */
export default function RunProgressBanner({
  searchRun,
  searchSummary,
  onDismissSearchSummary,
  filtersActive = false,
  onScoreRemaining,
  onChangeAutoScore,
  matchRuns = NO_RUNS,
  finishedMatchRuns = NO_RUNS,
  onDismissMatchSummary,
  onCancelMatchRun,
  cancellingRunIds = NO_IDS,
  jobTitleOf,
  areaRef,
}: RunProgressBannerProps) {
  const searching = searchRun !== null && isSearchRunActive(searchRun);
  const bulk = matchRuns.filter((run) => run.lane === "bulk" && isMatchRunActive(run));
  const running = bulk.find((run) => run.status === "running") ?? null;
  const waiting = bulk.filter((run) => run.status === "queued");
  const scoring = running !== null || waiting.length > 0;
  const search = searchSummary ? describeSearchRun(searchSummary, { filtersActive }) : null;
  const processed = running ? processedOf(running) : 0;
  const total = running?.total ?? 0;
  // Said when a search or a scoring run starts or ends, never on every count.
  const live = sentences(
    searching ? `Searching ${searchesLabel(searchRun.queries.length)}.` : null,
    running ? `Scoring ${jobsLabel(total)}${running.free ? " with your free scores" : ""}.` : null
  );

  // The summary stays while its buttons open things: the page toasts sit under dialogs, and a
  // dialog's focus goes back to the button that opened it.
  const renderAction = (action: SearchSummaryAction) => {
    switch (action.kind) {
      case "score":
        return (
          onScoreRemaining && (
            <Button key="score" size="small" color="inherit" variant="outlined" onClick={() => onScoreRemaining(action.selection)}>
              Score them
            </Button>
          )
        );
      case "addBalance":
        return (
          <Button key="balance" component={NextLink} href={BILLING_PATH} size="small" color="inherit" variant="outlined">
            Add balance
          </Button>
        );
      case "changeAutoScore":
        return (
          onChangeAutoScore && (
            <Button
              key="change"
              size="small"
              color="inherit"
              variant="outlined"
              onClick={(event) => onChangeAutoScore(event.currentTarget)}
            >
              Change
            </Button>
          )
        );
      case "completeProfile":
        return (
          <Button key="profile" component={NextLink} href={PROFILE_PATH} size="small" color="inherit" variant="outlined">
            Go to my profile
          </Button>
        );
    }
  };
  const searchActions = search?.actions.map(renderAction).filter(Boolean) ?? [];
  // The summaries are toasts: only the progress takes room on the page.
  const shows = searching || scoring;

  return (
    // Out of the layout while nothing shows, like the status region, yet still there to take focus.
    <Box ref={areaRef} tabIndex={-1} sx={shows ? AREA : VISUALLY_HIDDEN}>
      {search && (
        <Toast
          key={searchSummary?.id}
          severity={search.severity}
          onClose={() => onDismissSearchSummary?.()}
          // With buttons it stays until it is closed.
          autoHideDuration={searchActions.length > 0 ? null : undefined}
        >
          {search.message}
          {searchActions.length > 0 && (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>{searchActions}</Box>
          )}
        </Toast>
      )}
      {finishedMatchRuns.map((run) => {
        const match = describeMatchRun(run, run.postingIds.length === 1 ? jobTitleOf?.(run.postingIds[0]) : null);
        return (
          <Toast key={run.id} severity={match.severity} onClose={() => onDismissMatchSummary?.(run)}>
            {match.message}
          </Toast>
        );
      })}
      <Box role="status" sx={VISUALLY_HIDDEN}>
        {live}
      </Box>
      {(searching || scoring) && (
        <Box sx={STACK}>
          {searching && (
            <Box>
              <Typography variant="body2" sx={{ mb: 0.75 }}>
                {`Searching ${searchesLabel(searchRun.queries.length)}...`}
              </Typography>
              <LinearProgress aria-label="Search progress" />
            </Box>
          )}
          {scoring && (
            <Box>
              {running && (
                <>
                  <Typography variant="body2" sx={{ mb: 0.75 }}>
                    {`Scoring ${Math.min(processed, total)} of ${total}${running.free ? " (free)" : ""}`}
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    value={total > 0 ? Math.min(100, (processed / total) * 100) : 0}
                    aria-label="Scoring progress"
                  />
                </>
              )}
              {waiting.length > 0 && (
                <Box
                  component="ul"
                  aria-label="Waiting to be scored"
                  sx={{ listStyle: "none", p: 0, m: 0, mt: running ? 0.75 : 0, display: "flex", flexDirection: "column" }}
                >
                  {waiting.map((run) => {
                    const text = describeWaiting(run, running !== null);
                    return (
                      <Box
                        component="li"
                        key={run.id}
                        sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, minHeight: 30 }}
                      >
                        <Typography variant="body2" color="text.secondary">
                          {text}
                        </Typography>
                        {onCancelMatchRun && (
                          <Button
                            size="small"
                            color="inherit"
                            onClick={() => onCancelMatchRun(run)}
                            disabled={cancellingRunIds.has(run.id)}
                            aria-label={`Cancel: ${text}`}
                            sx={{ color: "text.secondary", minWidth: 0 }}
                          >
                            Cancel
                          </Button>
                        )}
                      </Box>
                    );
                  })}
                </Box>
              )}
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}
