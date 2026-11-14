"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Link as NextLink } from "@/i18n/navigation";
import { Box, Button, LinearProgress, Typography } from "@mui/material";
import Toast from "@/components/common/Toast";
import type { AlertColor } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { formatCurrency } from "@/lib/formatters";
import {
  PROFILE_PATH,
  formatEstimatedCost,
  isMatchRunActive,
  isSearchRunActive,
} from "@/lib/jobs/jobUtils";
import { englishText, type JobsText } from "@/lib/jobs/jobsText";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type {
  AutoScoreOutcome,
  MatchRun,
  MatchRunErrorCode,
  SearchRun,
  SkippedPosting,
  SkippedReason,
} from "@/types/jobs.types";
import { englishJobsT, type JobsT } from "../jobsT";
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

const sentences = (...parts: Array<string | null>) => parts.filter(Boolean).join(" ");

/** Auto-score scores at most this many jobs per search (`ScoreSettings.maxJobsPerSearch`). */
const AUTO_SCORE_MAX_JOBS = 200;

/** A free run whose free scores all went back: it scored nothing. */
export const FREE_SCORES_NOT_USED = englishJobsT("runProgress.freeScoresNotUsed");

/** "3 more were left unscored by your $1.00 limit.": what auto-score left, and why when it says. */
function describeLeftUnscored(outcome: AutoScoreOutcome, left: number, t: JobsT, text: JobsText): string {
  switch (outcome.stoppedBy) {
    case "cost_limit":
      return t("runProgress.leftUnscoredCostLimit", { left, limit: formatCurrency(outcome.limitCents, text.locale) });
    case "balance":
      return t("runProgress.leftUnscoredBalance", { left });
    case "job_cap":
      return t("runProgress.leftUnscoredJobCap", { left, max: AUTO_SCORE_MAX_JOBS });
    case "queue_cap":
      return t("runProgress.leftUnscoredQueueCap", { left });
    default:
      return t("runProgress.leftUnscored", { left });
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

/**
 * The auto-score sentence of a finished search run and its controls. Jobs
 * that were all waiting in other runs already add nothing; "Score them" is
 * offered whenever the run says what was left. An auto run with no cost is
 * one on free scores: when it left jobs with no other reason (`stoppedBy`
 * null), the free scores covered only those it took.
 */
function describeAutoScoreOutcome(
  outcome: AutoScoreOutcome | null | undefined,
  postingsFound: number,
  t: JobsT,
  text: JobsText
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
      const cost = free ? t("runProgress.free") : formatEstimatedCost(outcome.estimatedCostCents, text);
      return {
        text: sentences(
          t("runProgress.autoScoring", { count: outcome.queued, cost }),
          left > 0 ? describeLeftUnscored(outcome, left, t, text) : null,
          free && left > 0 && !outcome.stoppedBy ? t("runProgress.freeCovered", { count: outcome.queued }) : null
        ),
        problem: false,
        actions: scoreThem,
      };
    }
    case "skipped":
      switch (outcome.skipReason) {
        case "no_candidates":
          return { text: postingsFound > 0 ? t("runProgress.noNewJobs") : null, problem: false, actions: scoreThem };
        case "insufficient_balance":
          return {
            text: t("runProgress.insufficientBalance"),
            problem: true,
            actions: [{ kind: "addBalance" }, ...scoreThem],
          };
        case "limit_too_low":
          return {
            text: t("runProgress.limitTooLow"),
            problem: true,
            actions: [{ kind: "changeAutoScore" }, ...scoreThem],
          };
        case "queue_full":
          return {
            text: t("runProgress.queueFull"),
            problem: true,
            actions: scoreThem,
          };
        case "profile_incomplete":
          return {
            text: t("runProgress.profileIncomplete"),
            problem: false,
            info: true,
            actions: [{ kind: "completeProfile" }],
          };
        default:
          // Turned off before the search ended: nothing to say.
          return { ...none, actions: scoreThem };
      }
    case "not_started":
      return { text: t("runProgress.notStarted"), problem: true, actions: scoreThem };
    default:
      return none;
  }
}

/**
 * Why a search run failed: `INTERRUPTED` a run whose worker stopped (lease
 * lapsed). An unexpected server error (`INTERNAL`) and a run no job source
 * answered (`error` null) read the same: which sources failed, and why
 * (rate limits, quotas), is for our logs, not the user.
 */
function describeSearchFailure(run: SearchRun, t: JobsT): string {
  return run.error === "INTERRUPTED" ? t("runProgress.searchInterrupted") : t("runProgress.searchFailed");
}

export interface DescribeSearchRunOptions {
  /** Filters are active on the list: it may show fewer jobs than the run found. */
  filtersActive?: boolean;
}

/**
 * Summary of a finished search run (results, then the auto-score outcome)
 * and its controls. A partial run (some job sources failed) reads as
 * completed: which sources failed, and why, is for our logs, not the user.
 * An auto-score problem (no balance, a limit too low, a full queue, not
 * started) makes a success or info summary a warning; an incomplete profile
 * makes a success one info. An older run's free match outcome is not said.
 */
export function describeSearchRun(
  run: SearchRun,
  { filtersActive = false }: DescribeSearchRunOptions = {},
  t: JobsT = englishJobsT,
  text: JobsText = englishText
): SearchSummary {
  if (run.status === "failed") {
    return { severity: "error", message: describeSearchFailure(run, t), actions: [] };
  }

  const found =
    run.postingsFound > 0
      ? sentences(
          t("runProgress.found", { count: run.postingsFound, newCount: run.newPostings }),
          filtersActive ? t("runProgress.filtersMayHide") : null
        )
      : t("runProgress.noJobsFound");
  const autoScore = describeAutoScoreOutcome(run.autoScore, run.postingsFound, t, text);
  const { actions } = autoScore;
  const shortOnes = describeShortDescriptions(run.autoScore?.unscorable ?? 0, t);
  let severity: AlertColor = run.postingsFound > 0 && !autoScore.info ? "success" : "info";
  if (autoScore.problem) severity = "warning";
  return { severity, message: sentences(found, autoScore.text, shortOnes), actions };
}

/**
 * "3 jobs with only a short description were not scored.": jobs that cannot
 * be scored (the server's `unscorable`, `SHORT_DESCRIPTION` skips) until
 * their full description is added. Null for none.
 */
function describeShortDescriptions(count: number, t: JobsT): string | null {
  if (count <= 0) return null;
  return t("runProgress.shortDescriptions", { count });
}

/**
 * The cost sentence of a finished match run; `charge` is null until the run
 * is terminal. A free run: how many free scores it used (the jobs it did not
 * score go back), or that none were used. A paid run: "Charged $X." with a
 * cost recorded; "still being processed" when it used tokens but no cost is
 * recorded yet; "No charge." when it used no tokens.
 */
function describeCharge(run: MatchRun, t: JobsT, text: JobsText): string | null {
  const { charge } = run;
  if (!charge) return null;
  if (charge.free) {
    // An older backend does not say how many: the jobs scored are the scores used.
    const used = charge.freeScoresUsed ?? run.scored;
    return used > 0 ? t("runProgress.freeScoresUsed", { count: used }) : t("runProgress.freeScoresNotUsed");
  }
  if (charge.costCents > 0) return t("runProgress.charged", { amount: formatCurrency(charge.costCents, text.locale) });
  // Tokens were used but no cost is recorded yet: the charge is retried server side.
  if (charge.promptTokens + charge.completionTokens > 0) {
    return t("runProgress.chargeProcessing");
  }
  return t("runProgress.noCharge");
}

/** Skipped jobs by reason, in this order; any other reason reads "could not be analyzed". */
const SKIPPED_REASONS = ["NOT_FOUND", "HIDDEN", "INSUFFICIENT_BALANCE", "COST_LIMIT", "SHORT_DESCRIPTION"] as const;

const skippedText = (reason: (typeof SKIPPED_REASONS)[number], count: number, t: JobsT): string => {
  switch (reason) {
    case "NOT_FOUND":
      return t("runProgress.skippedNotFound", { count });
    case "HIDDEN":
      return t("runProgress.skippedHidden", { count });
    case "INSUFFICIENT_BALANCE":
      return t("runProgress.skippedBalance", { count });
    case "COST_LIMIT":
      return t("runProgress.skippedCostLimit", { count });
    // No longer scorable when the run started (its pasted full description was removed).
    case "SHORT_DESCRIPTION":
      return describeShortDescriptions(count, t) ?? "";
  }
};

/** "1 is no longer in your list.", "2 were hidden.", ..., then "3 could not be analyzed." for the rest. */
function describeSkipped(skipped: SkippedPosting[], t: JobsT): string | null {
  const known = new Set<string>(SKIPPED_REASONS);
  const failed = skipped.filter((posting) => !known.has(posting.reason)).length;
  return (
    sentences(
      ...SKIPPED_REASONS.map((reason) => {
        const count = skipped.filter((posting) => posting.reason === reason).length;
        return count > 0 ? skippedText(reason, count, t) : null;
      }),
      failed > 0 ? t("runProgress.skippedFailed", { count: failed }) : null
    ) || null
  );
}

/** Why a match run failed or was cancelled (`runProgress.runErrors.<code>`). */
const matchRunError = (code: MatchRunErrorCode, t: JobsT): string => t(`runProgress.runErrors.${code}`);

/** Why a single job's run did not score it, after its title: "not enough balance" (none for `INTERNAL`). */
const jobRunError = (code: MatchRunErrorCode, t: JobsT): string | null =>
  code === "INTERNAL" ? null : t(`runProgress.jobRunErrors.${code}`);

/** Why a single job was skipped, after its title. */
const JOB_SKIP_REASONS = ["NOT_FOUND", "HIDDEN", "INSUFFICIENT_BALANCE", "COST_LIMIT", "SHORT_DESCRIPTION"] as const;

const isJobSkipReason = (reason: SkippedReason): reason is (typeof JOB_SKIP_REASONS)[number] =>
  (JOB_SKIP_REASONS as readonly string[]).includes(reason);

/**
 * `Could not score "Backend Developer": not enough balance.` for a run of
 * one job that did not score it; null when it did or the run is not one job.
 */
function describeJobRun(run: MatchRun, title: string, t: JobsT): string | null {
  if (run.postingIds.length !== 1 || run.scored > 0) return null;
  let reason: string | null;
  if (run.status === "failed" || run.status === "cancelled") {
    reason = run.error ? jobRunError(run.error, t) : null;
  } else {
    const skip = run.skipped[0]?.reason;
    reason = skip
      ? isJobSkipReason(skip)
        ? t(`runProgress.jobSkipReasons.${skip}`)
        : t("runProgress.jobSkipReasons.OTHER")
      : null;
  }
  return reason ? t("runProgress.couldNotScoreBecause", { title, reason }) : t("runProgress.couldNotScore", { title });
}

/**
 * Summary of a finished match run (scored, skipped, cost); a cancelled run
 * is info (a warning when it expired). A run of one job whose title is
 * known names it when it did not score it.
 */
export function describeMatchRun(
  run: MatchRun,
  jobTitle?: string | null,
  t: JobsT = englishJobsT,
  text: JobsText = englishText
): Summary {
  const skipped = describeSkipped(run.skipped, t);
  const cost = describeCharge(run, t, text);
  const job = jobTitle ? describeJobRun(run, jobTitle, t) : null;
  if (job) {
    let severity: AlertColor = run.status === "completed" ? "warning" : "error";
    if (run.status === "cancelled") severity = run.error === "EXPIRED" ? "warning" : "info";
    return { severity, message: sentences(job, cost) };
  }

  if (run.status === "failed" || run.status === "cancelled") {
    const cancelled = run.status === "cancelled";
    const head = matchRunError(run.error ?? (cancelled ? "CANCELLED" : "INTERNAL"), t);
    const scored = run.scored > 0 ? t("runProgress.jobsScored", { count: run.scored }) : null;
    let severity: AlertColor = "error";
    if (cancelled) severity = run.error === "EXPIRED" ? "warning" : "info";
    return { severity, message: sentences(head, scored, cost) };
  }
  if (run.scored === 0) {
    return { severity: "warning", message: sentences(t("runProgress.noneScored"), skipped, cost) };
  }
  return { severity: "success", message: sentences(t("runProgress.scored", { count: run.scored }), skipped, cost) };
}

/**
 * "40 more waiting (about $0.53)" behind a running run, "20 waiting (free)"
 * for a run on free scores, "40 waiting (no cost)" for a run that costs
 * nothing.
 */
function describeWaiting(run: MatchRun, behindRunning: boolean, t: JobsT, text: JobsText): string {
  let cost: string | null = null;
  if (run.free) cost = t("runProgress.free");
  else if (run.estimatedCostCents !== null) {
    cost = run.estimatedCostCents > 0 ? formatEstimatedCost(run.estimatedCostCents, text) : t("runProgress.noCost");
  }
  const key = behindRunning
    ? cost === null
      ? "runProgress.waitingMore"
      : "runProgress.waitingMoreCost"
    : cost === null
      ? "runProgress.waiting"
      : "runProgress.waitingCost";
  return t(key, { total: run.total, cost: cost ?? "" });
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
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  const searching = searchRun !== null && isSearchRunActive(searchRun);
  const bulk = matchRuns.filter((run) => run.lane === "bulk" && isMatchRunActive(run));
  const running = bulk.find((run) => run.status === "running") ?? null;
  const waiting = bulk.filter((run) => run.status === "queued");
  const scoring = running !== null || waiting.length > 0;
  const search = searchSummary ? describeSearchRun(searchSummary, { filtersActive }, t, text) : null;
  const processed = running ? processedOf(running) : 0;
  const total = running?.total ?? 0;
  // Said when a search or a scoring run starts or ends, never on every count.
  const live = sentences(
    searching ? t("runProgress.searchingLive", { count: searchRun.queries.length }) : null,
    running ? t(running.free ? "runProgress.scoringLiveFree" : "runProgress.scoringLive", { count: total }) : null
  );

  // The summary stays while its buttons open things: the page toasts sit under dialogs, and a
  // dialog's focus goes back to the button that opened it.
  const renderAction = (action: SearchSummaryAction) => {
    switch (action.kind) {
      case "score":
        return (
          onScoreRemaining && (
            <Button key="score" size="small" color="inherit" variant="outlined" onClick={() => onScoreRemaining(action.selection)}>
              {t("runProgress.scoreThem")}
            </Button>
          )
        );
      case "addBalance":
        return (
          <Button key="balance" component={NextLink} href={BILLING_PATH} size="small" color="inherit" variant="outlined">
            {t("runProgress.addBalance")}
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
              {t("runProgress.change")}
            </Button>
          )
        );
      case "completeProfile":
        return (
          <Button key="profile" component={NextLink} href={PROFILE_PATH} size="small" color="inherit" variant="outlined">
            {t("runProgress.goToProfile")}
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
        const match = describeMatchRun(run, run.postingIds.length === 1 ? jobTitleOf?.(run.postingIds[0]) : null, t, text);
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
                {t("runProgress.searching", { count: searchRun.queries.length })}
              </Typography>
              <LinearProgress aria-label={t("runProgress.searchProgress")} />
            </Box>
          )}
          {scoring && (
            <Box>
              {running && (
                <>
                  <Typography variant="body2" sx={{ mb: 0.75 }}>
                    {t(running.free ? "runProgress.scoringProgressFree" : "runProgress.scoringProgress", {
                      done: Math.min(processed, total),
                      total,
                    })}
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    value={total > 0 ? Math.min(100, (processed / total) * 100) : 0}
                    aria-label={t("runProgress.scoringProgressLabel")}
                  />
                </>
              )}
              {waiting.length > 0 && (
                <Box
                  component="ul"
                  aria-label={t("runProgress.waitingLabel")}
                  sx={{ listStyle: "none", p: 0, m: 0, mt: running ? 0.75 : 0, display: "flex", flexDirection: "column" }}
                >
                  {waiting.map((run) => {
                    const waitingText = describeWaiting(run, running !== null, t, text);
                    return (
                      <Box
                        component="li"
                        key={run.id}
                        sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, minHeight: 30 }}
                      >
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                          {waitingText}
                        </Typography>
                        {onCancelMatchRun && (
                          <Button
                            size="small"
                            color="inherit"
                            onClick={() => onCancelMatchRun(run)}
                            disabled={cancellingRunIds.has(run.id)}
                            aria-label={t("runProgress.cancelLabel", { waiting: waitingText })}
                            sx={{ color: "text.secondary", minWidth: 0 }}
                          >
                            {t("runProgress.cancel")}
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
