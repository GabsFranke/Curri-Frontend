"use client";

import React from "react";
import NextLink from "next/link";
import { Alert, Box, Button, LinearProgress, Typography } from "@mui/material";
import type { AlertColor } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { formatCurrency } from "@/lib/formatters";
import { formatEstimatedCost, getDegradedMessage, isMatchRunActive, isSearchRunActive } from "@/lib/jobs/jobUtils";
import type {
  AutoScoreOutcome,
  FreeMatchOutcome,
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
  // The jobs a free match that did not start was for, with the score dialog's notice.
  | { kind: "scoreJobs"; postingIds: string[]; notice: string }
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

/** Where the user fills the profile sections that scoring needs. */
export const PROFILE_PATH = "/dashboard/profile";

/** Auto-score scores at most this many jobs per search (`ScoreSettings.maxJobsPerSearch`). */
const AUTO_SCORE_MAX_JOBS = 200;

/** The free match scores at most this many jobs (`SearchStatus.freeMatchJobLimit`). */
const FREE_MATCH_MAX_JOBS = 25;

/** Shown while a search run that will start the free match (`freeMatch.status: requested`) is active. */
export const FREE_MATCH_SEARCH_NOTE = "Your free match will score the top results.";

/** The free match was not used: the search found nothing to score or failed, or a free run released it. */
export const FREE_MATCH_STILL_AVAILABLE = "Your free match is still available.";

/** The free match is used (or was claimed at the same time), or the profile no longer qualifies. */
export const FREE_MATCH_UNAVAILABLE_NOTICE = "Your free match is no longer available. Review the cost before scoring.";

const FREE_MATCH_NOTICES: Record<NonNullable<FreeMatchOutcome["reason"]>, string> = {
  FREE_MATCH_UNAVAILABLE: FREE_MATCH_UNAVAILABLE_NOTICE,
  // A scoring run or AI search suggestions (one billed AI task at a time).
  MATCH_IN_PROGRESS:
    "Your free match did not start because another AI task was still running. Review before scoring.",
};

/** No reason: the start failed unexpectedly, so the free match may still be available (the estimate says). */
const FREE_MATCH_NOT_STARTED = "Your free match could not start. Review the jobs before scoring.";

/** Why the free match of a search run did not start, for the score dialog's notice. */
export function getFreeMatchNotice(reason: FreeMatchOutcome["reason"]): string {
  return reason ? FREE_MATCH_NOTICES[reason] : FREE_MATCH_NOT_STARTED;
}

/**
 * The free match did not start on jobs the run found, and auto-score did not
 * queue them instead: the view opens the score dialog with
 * `getFreeMatchNotice` (never a silent charge).
 */
export function opensScoreDialog(
  freeMatch: FreeMatchOutcome | null,
  autoScore?: AutoScoreOutcome | null
): boolean {
  return freeMatch?.status === "unavailable" && freeMatch.postingIds.length > 0 && autoScore?.status !== "queued";
}

/**
 * The free match sentence. A free match that did not start says so, unless
 * the score dialog that opened with it does; never asking to review a cost
 * there is no dialog for ("Score them" opens one when there are jobs).
 */
function describeFreeMatch(freeMatch: FreeMatchOutcome | null, inDialog: boolean): string | null {
  switch (freeMatch?.status) {
    case "started": {
      const count = freeMatch.postingIds.length;
      if (count === 0) return "Your free match is scoring the top results now.";
      return `Your free match is scoring the top ${count === 1 ? "job" : count} now.`;
    }
    case "no_results":
      return FREE_MATCH_STILL_AVAILABLE;
    case "unavailable":
      if (inDialog) return null;
      return freeMatch.reason === "FREE_MATCH_UNAVAILABLE"
        ? "Your free match is no longer available."
        : "Your free match could not start.";
    default:
      return null;
  }
}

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
 * that were all waiting in other runs already (the free match) add nothing;
 * "Score them" is offered whenever the run says what was left. After a free
 * match that started, auto-score scores "more", and a lack of balance only
 * asks to add some (the search did score its top jobs).
 */
function describeAutoScoreOutcome(
  outcome: AutoScoreOutcome | null | undefined,
  postingsFound: number,
  freeStarted: boolean
): AutoScoreSummary {
  const none: AutoScoreSummary = { text: null, problem: false, actions: [] };
  if (!outcome) return none;
  const scoreThem: SearchSummaryAction[] = outcome.remainingSelection
    ? [{ kind: "score", selection: outcome.remainingSelection }]
    : [];
  // Every candidate is already counted in another run (e.g. the free match).
  if (outcome.queued === 0 && outcome.inOtherRuns > 0 && outcome.leftUnscored === 0) return none;

  switch (outcome.status) {
    case "queued": {
      if (outcome.queued === 0) return { ...none, actions: scoreThem };
      const left = outcome.leftUnscored;
      const cost = formatEstimatedCost(outcome.estimatedCostCents);
      return {
        text: sentences(
          freeStarted
            ? `Auto-score is scoring ${outcome.queued} more (${cost}).`
            : `Auto-score is scoring ${outcome.queued} new ${jobsWord(outcome.queued)} (${cost}).`,
          left > 0 ? `${left} more ${left === 1 ? "was" : "were"} left unscored${describeStoppedBy(outcome)}.` : null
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
          if (freeStarted) {
            // The free match is scoring the top jobs: the rest just needs balance.
            const left = outcome.leftUnscored;
            return {
              text:
                left > 0
                  ? `Add balance to score the other ${left} new ${jobsWord(left)}.`
                  : "Add balance to score more new jobs.",
              problem: false,
              actions: [{ kind: "addBalance" }, ...scoreThem],
            };
          }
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
            text: "Complete your profile to score jobs.",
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
  /**
   * The score dialog opened with the free match notice, so the summary
   * leaves it out. Defaults to whether the view opens it (`opensScoreDialog`).
   */
  freeMatchInDialog?: boolean;
}

/**
 * Summary of a finished search run (results, degraded sources, free match
 * outcome, then the auto-score outcome) and its controls. A partial run
 * whose failures are not worth a notice (sources that are not set up) reads
 * as completed. An auto-score problem (no balance, a limit too low, a full
 * queue, not started) makes a success or info summary a warning; an
 * incomplete profile makes a success one info.
 */
export function describeSearchRun(
  run: SearchRun,
  { filtersActive = false, freeMatchInDialog }: DescribeSearchRunOptions = {}
): SearchSummary {
  if (run.status === "failed") {
    // Only an unused free match is said; one that started reports through its match run.
    const freeMatch = run.freeMatch?.status === "no_results" ? FREE_MATCH_STILL_AVAILABLE : null;
    return { severity: "error", message: sentences(describeSearchFailure(run), freeMatch), actions: [] };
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
  const inDialog = freeMatchInDialog ?? opensScoreDialog(run.freeMatch, run.autoScore);
  const freeMatch = describeFreeMatch(run.freeMatch, inDialog);
  const autoScore = describeAutoScoreOutcome(run.autoScore, run.postingsFound, run.freeMatch?.status === "started");
  // Its jobs, when no dialog opened with them and auto-score did not take them (one "Score them" at most).
  const lost = run.freeMatch?.status === "unavailable" ? run.freeMatch : null;
  const actions: SearchSummaryAction[] =
    lost &&
    !inDialog &&
    lost.postingIds.length > 0 &&
    run.autoScore?.status !== "queued" &&
    !autoScore.actions.some((action) => action.kind === "score")
      ? [
          {
            kind: "scoreJobs",
            postingIds: lost.postingIds.slice(0, FREE_MATCH_MAX_JOBS),
            notice: getFreeMatchNotice(lost.reason),
          },
          ...autoScore.actions,
        ]
      : autoScore.actions;
  const shortOnes = describeShortDescriptions(run.autoScore?.unscorable ?? 0);
  if (degraded) {
    return {
      severity: "warning",
      message: sentences(degraded, found, freeMatch, autoScore.text, shortOnes),
      actions,
    };
  }
  let severity: AlertColor = run.postingsFound > 0 && !autoScore.info ? "success" : "info";
  if (autoScore.problem) severity = "warning";
  return { severity, message: sentences(found, freeMatch, autoScore.text, shortOnes), actions };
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
 * is terminal. A run free by rule (an older scorer's refresh, or jobs all
 * analyzed with the profile read) is settled as charged with no cost and no
 * tokens (the backend leaves its profile reading out of the usage), the
 * free match untouched: "No charge.". Tokens with no cost recorded mean a
 * charge still on its way, whatever the estimate.
 */
function describeCharge(run: MatchRun): string | null {
  const { charge } = run;
  if (!charge) return null;
  if (charge.free) {
    if (run.scored > 0) return "This was your free match.";
    // Nothing scored: the free match counts as used only when the run kept its claim
    // (unknown from a backend that does not send it yet: then nothing is said).
    if (charge.freeMatchUsed === undefined) return null;
    return charge.freeMatchUsed ? "This used your free match." : FREE_MATCH_STILL_AVAILABLE;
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
 * "40 more waiting (about $0.53)" behind a running run, "40 waiting (free)"
 * at the head of the queue (the free match), "40 waiting (no cost)" for a
 * run that costs nothing; a refresh run starts with its `label`.
 */
function describeWaiting(run: MatchRun, behindRunning: boolean, label?: string): string {
  let cost = "";
  if (run.free) cost = " (free)";
  else if (run.estimatedCostCents !== null) {
    cost = run.estimatedCostCents > 0 ? ` (${formatEstimatedCost(run.estimatedCostCents)})` : " (no cost)";
  }
  const waiting = `${run.total} ${behindRunning ? "more " : ""}waiting${cost}`;
  return label ? `${label}: ${waiting}` : waiting;
}

/** The run's jobs it scored or skipped; a skipped job that is not one of its jobs (NOT_FOUND) is not counted. */
function processedOf(run: MatchRun): number {
  const own = new Set(run.postingIds);
  return run.scored + run.skipped.filter((posting) => own.has(posting.postingId)).length;
}

export interface RunProgressBannerProps {
  /** The latest search run; its progress shows while it is queued or running. */
  searchRun: SearchRun | null;
  /** A search run that finished while the view was open; its summary shows until dismissed. */
  searchSummary?: SearchRun | null;
  onDismissSearchSummary?: () => void;
  /** Filters are active on the list: the summary says they may hide some of the jobs found. */
  filtersActive?: boolean;
  /** The score dialog opened with the free match notice (see `DescribeSearchRunOptions`). */
  freeMatchInDialog?: boolean;
  /** "Score them" under the search summary: what auto-score left. Without it, no button. */
  onScoreRemaining?: (selection: RemainingSelection) => void;
  /**
   * "Score them" under the search summary for the jobs of a free match that
   * did not start (when no score dialog opened with them), with the
   * dialog's notice. Without it, no button.
   */
  onScoreJobs?: (postingIds: string[], notice: string) => void;
  /** "Change" under the search summary: opens the auto-score setting from it. Without it, no button. */
  onChangeAutoScore?: (opener: HTMLElement) => void;
  /** The scoring queue (`match-runs/active`): the bulk lane's progress and its waiting runs. */
  matchRuns?: MatchRun[];
  /** Finished runs to summarize, each until dismissed. */
  finishedMatchRuns?: MatchRun[];
  onDismissMatchSummary?: (run: MatchRun) => void;
  /** "Cancel" on each waiting bulk run (the caller confirms a paid one). Without it, no button. */
  onCancelMatchRun?: (run: MatchRun) => void;
  /** Runs being cancelled: their Cancel waits. */
  cancellingRunIds?: ReadonlySet<string>;
  /** The title of a job, when known, so a summary of one job's run can name it. */
  jobTitleOf?: (postingId: string) => string | null;
  /**
   * The run the page started to refresh outdated scores: its progress reads
   * `label` ("Updating your scores after your profile changed") instead of
   * "Scoring".
   */
  refreshRun?: { id: string; label: string } | null;
  /**
   * The banner's root: always mounted and focusable from code (`tabIndex`
   * -1), a place for focus when a run's row goes away.
   */
  areaRef?: React.Ref<HTMLDivElement>;
}

const STACK: SxProps<Theme> = { display: "flex", flexDirection: "column", gap: 1.5 };

/** The root while something shows: summaries above progress, spaced like the page's sections. */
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
 * search run is active; for the bulk scoring lane (the Score dialog,
 * auto-score and the free match), "Scoring X of Y" with a determinate bar
 * (the page's score refresh says what it updates instead, `refreshRun`)
 * and each run waiting behind it ("40 more waiting (about $0.53)", with
 * Cancel); and a dismissible summary of each run that finished, the search
 * summary with its auto-score sentence and controls. Screen readers hear a
 * short polite line that changes only when a search or a scoring run starts
 * or ends (one `role="status"` that stays mounted), not every count; the
 * summaries are alerts. Single jobs scored from their card show their state
 * on the card.
 */
export default function RunProgressBanner({
  searchRun,
  searchSummary,
  onDismissSearchSummary,
  filtersActive = false,
  freeMatchInDialog,
  onScoreRemaining,
  onScoreJobs,
  onChangeAutoScore,
  matchRuns = NO_RUNS,
  finishedMatchRuns = NO_RUNS,
  onDismissMatchSummary,
  onCancelMatchRun,
  cancellingRunIds = NO_IDS,
  jobTitleOf,
  refreshRun = null,
  areaRef,
}: RunProgressBannerProps) {
  const searching = searchRun !== null && isSearchRunActive(searchRun);
  const bulk = matchRuns.filter((run) => run.lane === "bulk" && isMatchRunActive(run));
  const running = bulk.find((run) => run.status === "running") ?? null;
  const waiting = bulk.filter((run) => run.status === "queued");
  const scoring = running !== null || waiting.length > 0;
  const search = searchSummary ? describeSearchRun(searchSummary, { filtersActive, freeMatchInDialog }) : null;
  const processed = running ? processedOf(running) : 0;
  const total = running?.total ?? 0;
  const labelOf = (run: MatchRun) => (refreshRun && run.id === refreshRun.id ? refreshRun.label : undefined);
  const runningLabel = running ? labelOf(running) : undefined;
  // Said when a search or a scoring run starts or ends, never on every count.
  const live = sentences(
    searching ? `Searching ${searchesLabel(searchRun.queries.length)}.` : null,
    running
      ? runningLabel
        ? `${runningLabel}.`
        : `Scoring ${jobsLabel(total)}${running.free ? " with your free match" : ""}.`
      : null
  );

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
      case "scoreJobs":
        return (
          onScoreJobs && (
            <Button
              key="scoreJobs"
              size="small"
              color="inherit"
              variant="outlined"
              onClick={() => onScoreJobs(action.postingIds, action.notice)}
            >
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
  const shows = Boolean(search) || finishedMatchRuns.length > 0 || searching || scoring;

  return (
    // Out of the layout while nothing shows, like the status region, yet still there to take focus.
    <Box ref={areaRef} tabIndex={-1} sx={shows ? AREA : VISUALLY_HIDDEN}>
      {(search || finishedMatchRuns.length > 0) && (
        <Box sx={STACK}>
          {search && (
            <Alert severity={search.severity} onClose={onDismissSearchSummary}>
              {search.message}
              {searchActions.length > 0 && (
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>{searchActions}</Box>
              )}
            </Alert>
          )}
          {finishedMatchRuns.map((run) => {
            const match = describeMatchRun(run, run.postingIds.length === 1 ? jobTitleOf?.(run.postingIds[0]) : null);
            return (
              <Alert
                key={run.id}
                severity={match.severity}
                onClose={onDismissMatchSummary ? () => onDismissMatchSummary(run) : undefined}
              >
                {match.message}
              </Alert>
            );
          })}
        </Box>
      )}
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
              {searchRun.freeMatch?.status === "requested" && (
                <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.75 }}>
                  {FREE_MATCH_SEARCH_NOTE}
                </Typography>
              )}
            </Box>
          )}
          {scoring && (
            <Box>
              {running && (
                <>
                  <Typography variant="body2" sx={{ mb: 0.75 }}>
                    {runningLabel
                      ? `${runningLabel}: ${Math.min(processed, total)} of ${total}`
                      : `Scoring ${Math.min(processed, total)} of ${total}${running.free ? " (free)" : ""}`}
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
                    const text = describeWaiting(run, running !== null, labelOf(run));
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
