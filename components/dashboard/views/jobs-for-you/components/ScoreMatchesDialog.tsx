"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link as NextLink } from "@/i18n/navigation";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  List,
  ListItem,
  ListItemText,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from "@mui/material";
import type { AlertColor } from "@mui/material";
import JobsDialog, { useDialogMount } from "@/components/jobs/JobsDialog";
import { formatCredit } from "@/lib/formatters";
import { estimateMatchRun } from "@/lib/api/jobs";
import {
  PROFILE_PATH,
  formatEstimatedCost,
  getJobsErrorCode,
  getJobsErrorDetails,
  getJobsErrorMessage,
  isOutcomeUnknown,
  nothingToScoreMessage,
  parseInsufficientFunds,
  type InsufficientFundsInfo,
} from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type {
  FeedSort,
  FeedView,
  JobSearchFilters,
  ScoreEstimate,
  ScoreSelection,
  StartMatchRunRequest,
} from "@/types/jobs.types";
import { englishJobsT } from "../jobsT";
import InsufficientFundsAlert from "./InsufficientFundsAlert";

/** The free scores went while the dialog was open (used elsewhere): the new estimate has a cost. */
export const FREE_SCORES_GONE_NOTICE = englishJobsT("scoreDialog.notices.freeScoresGone");

export type ScoreMatchesStartOptions = Pick<StartMatchRunRequest, "expectFree" | "maxCostCents">;

/** "Top N" of a selection: 1 to 200 jobs. */
export const MAX_TOP_JOBS = 200;

/** Wait after the last keystroke in "Top N" before the estimate is loaded again. */
export const TOP_ESTIMATE_DEBOUNCE_MS = 400;

/** The jobs the toolbar's "Score jobs" offers. */
export interface ScoreChoices {
  /** Unscored jobs on the current page that are not waiting to be scored. */
  pagePostingIds: string[];
  /**
   * The list is stacked by company: "this page" is every unscored job of the
   * page's stacks under the filters (a `stacks` selection, in the stacks'
   * order, then `sort`), loaded on screen or not, instead of `pagePostingIds`.
   */
  pageStacks?: { stackKeys: string[]; sort: FeedSort };
  /** The filters that narrow the list (none outside All) and its status view, for "All unscored jobs" and "Top N". */
  filters: JobSearchFilters;
  view: FeedView;
  /** Preselects "Top N" with this selection (what auto-score left), with its own filters and view. */
  preset?: { kind: "top"; n: number; filters: JobSearchFilters; view: FeedView };
}

export interface ScoreMatchesDialogProps {
  /** Defaults to true, so the caller can simply mount the dialog while it is needed. */
  open?: boolean;
  /**
   * Fixed jobs to score (one job from its drawer or card), read when the
   * dialog opens; the estimate's cap limits what is sent. Ignored with
   * `choices`.
   */
  postingIds?: string[];
  /**
   * Offers a choice of jobs instead: this page, every unscored job matching
   * the filters, the top N, or the outdated scores matching the filters.
   */
  choices?: ScoreChoices;
  /**
   * Queues the run (202) for the selection and the cost the user confirmed
   * (`maxCostCents`, the estimate's raw `estimatedCostCents`) and resolves
   * once the caller follows it; the dialog then closes. Reject with the API
   * error otherwise; when the outcome is unknown, only after a run the
   * request may have created is followed (Score is enabled again
   * afterwards). Never retried here.
   */
  onStart: (selection: ScoreSelection, options: ScoreMatchesStartOptions) => Promise<void>;
  /**
   * A start was refused because the estimate the user confirmed no longer
   * holds (FREE_MATCH_UNAVAILABLE: the free scores went; ESTIMATE_CHANGED:
   * the cost changed), so the free scores the caller shows may be out of date
   * too. The dialog estimates again by itself.
   */
  onEstimateOutdated?: () => void;
  onClose: () => void;
}

interface Notice {
  /** A key of `scoreDialog.notices` (the estimate-changed one reads the jobs area's message). */
  id: "freeScoresGone" | "outcomeUnknown" | "estimateChanged";
  severity: AlertColor;
}

type Choice = "page" | "filters" | "top" | "outdated";

/** An estimate and the selection it is for (`key`). */
interface Shown {
  estimate: ScoreEstimate;
  key: string;
}

type Phase =
  // Nothing loads ("Top N" holds no valid number). `previous`: the last estimate, dimmed and never
  // confirmable (it may be the one a failed start was for); only a new answer enables Score.
  | { kind: "idle"; previous?: Shown }
  // `previous`: the last estimate, kept on screen dimmed until the new one comes.
  | { kind: "estimating"; previous?: Shown }
  // `key`: the selection the estimate is for; Score waits while another one is chosen.
  | { kind: "ready"; estimate: ScoreEstimate; key: string; notice?: Notice }
  | { kind: "starting"; estimate: ScoreEstimate; key: string }
  // `notice`: the estimate failed; it stays and is shown again after Try again.
  // `final`: Try again cannot help (none of the jobs is in the list any more, or nothing is left to score).
  // `profileLink`: the profile is empty (PROFILE_EMPTY): the message links to it.
  | {
      kind: "error";
      message: string;
      estimate?: ScoreEstimate;
      key?: string;
      notice?: Notice;
      final?: boolean;
      profileLink?: boolean;
    };

/** "This page" of a stacked list: every job of its stacks. */
const stacksSelection = (choices: ScoreChoices, pageStacks: NonNullable<ScoreChoices["pageStacks"]>): ScoreSelection => ({
  kind: "stacks",
  stackKeys: pageStacks.stackKeys,
  filters: choices.filters,
  view: "all",
  sort: pageStacks.sort,
});

/** The estimate a phase shows, if any (while estimating, the previous one). */
function shownOf(phase: Phase): Shown | undefined {
  if (phase.kind === "estimating" || phase.kind === "idle") return phase.previous;
  return phase.estimate && phase.key !== undefined ? { estimate: phase.estimate, key: phase.key } : undefined;
}

/** Out of the layout but read by screen readers. */
const visuallyHiddenSx = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

const FREE_SCORES_GONE: Notice = { id: "freeScoresGone", severity: "info" };

const OUTCOME_UNKNOWN: Notice = { id: "outcomeUnknown", severity: "warning" };

const ESTIMATE_CHANGED: Notice = { id: "estimateChanged", severity: "warning" };

/** A whole number of jobs from 1 to 200, else null. */
function readTopCount(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const count = Number(text.trim());
  return count >= 1 && count <= MAX_TOP_JOBS ? count : null;
}

function EstimateDetails({ estimate, topCount }: { estimate: ScoreEstimate; topCount: number | null }) {
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  // "Top N" is capped by N on purpose; only a lower cap (the free scores left, or the request's) is worth a note.
  const capNote =
    estimate.capped && (estimate.selectionKind !== "top" || (topCount !== null && estimate.cap < topCount));
  const reserved = estimate.reservedCents > 0;
  const shortOfBalance = !estimate.free && !estimate.sufficientBalance;
  // Unknown from an older backend: the free chip then says no count.
  const freeLeft = estimate.freeScoresLeft;
  return (
    <>
      <List dense disablePadding>
        <ListItem disableGutters>
          <ListItemText primary={t("scoreDialog.cached", { count: estimate.cachedJobs })} />
        </ListItem>
        <ListItem disableGutters>
          <ListItemText primary={t("scoreDialog.uncached", { count: estimate.uncachedJobs })} />
        </ListItem>
        {estimate.alreadyScoredJobs > 0 && (
          <ListItem disableGutters>
            <ListItemText
              primary={t("scoreDialog.alreadyScored", { count: estimate.alreadyScoredJobs })}
              secondary={t("scoreDialog.alreadyScoredNote")}
            />
          </ListItem>
        )}
        {estimate.alreadyQueuedJobs > 0 && (
          <ListItem disableGutters>
            <ListItemText
              primary={t("scoreDialog.alreadyWaiting", { count: estimate.alreadyQueuedJobs })}
              secondary={t("scoreDialog.alreadyWaitingNote")}
            />
          </ListItem>
        )}
        {estimate.unscorableJobs > 0 && (
          // The server's count: a job that only has a short description is never scored.
          <ListItem disableGutters>
            <ListItemText
              primary={t("scoreDialog.unscorable", { count: estimate.unscorableJobs })}
              secondary={t("scoreDialog.unscorableNote")}
            />
          </ListItem>
        )}
      </List>
      {capNote && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {estimate.free
            ? t("scoreDialog.capFree", { count: estimate.cap })
            : t("scoreDialog.cap", { count: estimate.cap })}
        </Typography>
      )}
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        {estimate.free ? (
          <>
            <Chip color="success" label={t("scoreDialog.free")} />
            {freeLeft !== undefined && (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("scoreDialog.usesFree", { selected: estimate.selectedJobs, left: freeLeft })}
              </Typography>
            )}
          </>
        ) : !(estimate.estimatedCostCents > 0) ? (
          // Every job already analyzed and the profile read: nothing to pay, and not free scores either.
          <Chip color="success" variant="outlined" label={t("scoreDialog.noCost")} />
        ) : (
          <>
            <Typography variant="subtitle1" component="p" sx={{ fontWeight: 600 }}>
              {t("scoreDialog.estimatedCost", { amount: formatEstimatedCost(estimate.estimatedCostCents, text) })}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {t("scoreDialog.available", { amount: formatCredit(estimate.availableCents, text.locale) })}
            </Typography>
          </>
        )}
      </Box>
      {!estimate.free && reserved && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("scoreDialog.reserved", {
            reserved: formatCredit(estimate.reservedCents, text.locale),
            balance: formatCredit(estimate.balanceCents, text.locale),
          })}
        </Typography>
      )}
      {estimate.queueAhead.runs > 0 && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("scoreDialog.queueAhead", { count: estimate.queueAhead.jobs })}
        </Typography>
      )}
      {shortOfBalance && estimate.affordableJobs > 0 && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("scoreDialog.affordable", { count: estimate.affordableJobs })}
        </Typography>
      )}
    </>
  );
}

interface ScoreMatchesDialogContentProps extends ScoreMatchesDialogProps {
  open: boolean;
  /** The close transition ended: the content can go. */
  onExited: () => void;
}

const NO_IDS: string[] = [];

function ScoreMatchesDialogContent({
  open,
  postingIds = NO_IDS,
  choices: choicesProp,
  onStart,
  onEstimateOutdated,
  onClose,
  onExited,
}: ScoreMatchesDialogContentProps) {
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  // The estimate effect must not run again when the translator is a new object: callbacks read the latest.
  const wordsRef = useRef({ t, text });
  wordsRef.current = { t, text };
  // Read once: the user confirms the jobs shown when the dialog opened.
  const [ids] = useState(postingIds);
  const [choices] = useState(choicesProp);
  const pageStacks = choices?.pageStacks;
  const [choice, setChoice] = useState<Choice>(() => {
    if (choices?.preset) return "top";
    const pageEmpty = pageStacks ? pageStacks.stackKeys.length === 0 : choices?.pagePostingIds.length === 0;
    return choices && pageEmpty ? "filters" : "page";
  });
  const [topText, setTopText] = useState(() => String(choices?.preset?.n ?? 25));
  const topCount = readTopCount(topText);
  /** "Top N" was just typed: its estimate waits for a pause. */
  const typedRef = useRef(false);
  /** "All unscored jobs matching your filters": how many, once estimated. */
  const [matchingCount, setMatchingCount] = useState<number | null>(null);
  /** "Outdated scores matching your filters": how many, once estimated. */
  const [outdatedCount, setOutdatedCount] = useState<number | null>(null);
  /** "Unscored jobs on this page" of a stacked list: how many in its stacks, once estimated. */
  const [stacksCount, setStacksCount] = useState<number | null>(null);
  /** Their estimate failed: the label leaves the count out instead of counting for ever. */
  const [stacksCountFailed, setStacksCountFailed] = useState(false);
  const groupLabelId = useId();
  const topRadioId = useId();

  const [phase, setPhase] = useState<Phase>({ kind: "estimating" });
  const [startFunds, setStartFunds] = useState<InsufficientFundsInfo | null>(null);
  const requestRef = useRef(0);
  /** The pending "Top N" estimate (after a pause in typing). */
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A start is on its way: no estimate may replace its phase (read inside timers, so a ref). */
  const startingRef = useRef(false);
  /**
   * A notice for the next estimate (e.g. after a failed start): it waits until
   * an estimate shows it. "The cost changed" is about one selection (`key`),
   * so it never shows with the estimate of another one.
   */
  const pendingNoticeRef = useRef<{ notice: Notice; key?: string } | undefined>(undefined);

  /** The selection on screen; null while "Top N" holds no valid number. */
  const selection = useMemo<ScoreSelection | null>(() => {
    if (!choices) return { kind: "ids", postingIds: ids };
    switch (choice) {
      case "page":
        return pageStacks ? stacksSelection(choices, pageStacks) : { kind: "ids", postingIds: choices.pagePostingIds };
      case "filters":
        return { kind: "filters", filters: choices.filters, view: choices.view };
      case "outdated":
        // The scores outdated by a profile change or an earlier version, among the jobs the filters and tab show
        // (their `matchTiers` too: these jobs are scored), re-scored on request.
        return { kind: "outdated", filters: choices.filters, view: choices.view };
      default:
        if (topCount === null) return null;
        return choices.preset
          ? { kind: "top", n: topCount, filters: choices.preset.filters, view: choices.preset.view }
          : { kind: "top", n: topCount, filters: choices.filters, view: choices.view };
    }
  }, [choices, pageStacks, choice, ids, topCount]);
  const selectionKey = selection ? JSON.stringify(selection) : "";
  const selectionRef = useRef(selection);
  selectionRef.current = selection;

  /** The jobs that can be listed by id: the fixed ones, or the page's (not a stacked page's). */
  const listedIds = useMemo(
    () => (choices ? (choice === "page" && !pageStacks ? choices.pagePostingIds : NO_IDS) : ids),
    [choices, pageStacks, choice, ids]
  );

  // Backdrop, Escape and Close wait while a start runs; an estimate only reads.
  const busy = phase.kind === "starting";

  // JOB_NOT_FOUND from the estimate or the start: none of the jobs is in the list any more.
  const jobsGoneMessage = listedIds.length > 1 ? t("scoreDialog.jobsGone") : text.t("errors.jobNotFound");
  /** A failed estimate or start with no filled profile section: a final error that links to the profile. */
  const profileEmptyError = { kind: "error", message: text.t("errors.profileEmpty"), final: true, profileLink: true } as const;

  /**
   * Estimates the selection on screen; an answer for an earlier selection is
   * dropped. `next` (or a notice still waiting) shows with the answer.
   */
  const loadEstimate = useCallback(
    async (next?: Notice) => {
      const target = selectionRef.current;
      if (next) {
        pendingNoticeRef.current = {
          notice: next,
          key: next === ESTIMATE_CHANGED && target ? JSON.stringify(target) : undefined,
        };
      }
      if (!target || startingRef.current) return;
      const key = JSON.stringify(target);
      const pending = pendingNoticeRef.current;
      const notice = pending && (pending.key === undefined || pending.key === key) ? pending.notice : undefined;
      requestRef.current += 1;
      const request = requestRef.current;
      setPhase((now) => ({ kind: "estimating", previous: shownOf(now) }));
      setStartFunds(null);
      try {
        const result = await estimateMatchRun(target);
        if (request !== requestRef.current) return;
        if (target.kind === "filters") setMatchingCount(result.matchingJobs);
        if (target.kind === "outdated") setOutdatedCount(result.matchingJobs);
        if (target.kind === "stacks") {
          setStacksCount(result.matchingJobs);
          setStacksCountFailed(false);
        }
        pendingNoticeRef.current = undefined;
        setPhase({ kind: "ready", estimate: result, key, notice });
      } catch (err) {
        if (request !== requestRef.current) return;
        if (target.kind === "stacks") setStacksCountFailed(true);
        if (getJobsErrorCode(err) === "PROFILE_EMPTY") {
          setPhase({ kind: "error", message: wordsRef.current.text.t("errors.profileEmpty"), final: true, profileLink: true, notice });
          return;
        }
        const jobsGone = getJobsErrorCode(err) === "JOB_NOT_FOUND";
        setPhase({
          kind: "error",
          message: jobsGone
            ? jobsGoneMessage
            : getJobsErrorMessage(err, wordsRef.current.t("scoreDialog.estimateFailed"), wordsRef.current.text),
          notice,
          final: jobsGone,
        });
      }
    },
    [jobsGoneMessage]
  );

  // Each new choice is estimated again ("Top N" after a pause).
  useEffect(() => {
    if (!selectionKey) {
      // No valid "Top N": an answer still on its way is for another selection, and
      // nothing loads any more, so the last estimate stays (dimmed, not confirmable) or nothing does.
      requestRef.current += 1;
      setPhase((now) => (now.kind === "estimating" ? { kind: "idle", previous: now.previous } : now));
      return;
    }
    const delay = typedRef.current ? TOP_ESTIMATE_DEBOUNCE_MS : 0;
    typedRef.current = false;
    if (delay === 0) {
      void loadEstimate();
      return;
    }
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      void loadEstimate();
    }, delay);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = null;
    };
  }, [selectionKey, loadEstimate]);

  // The counts of "All unscored jobs matching your filters" and "Outdated scores matching your filters",
  // shown before they are chosen (once per opening).
  const countedRef = useRef(false);
  useEffect(() => {
    if (!choices || countedRef.current) return;
    countedRef.current = true;
    if (choice !== "filters") {
      estimateMatchRun({ kind: "filters", filters: choices.filters, view: choices.view })
        .then((result) => setMatchingCount((count) => count ?? result.matchingJobs))
        .catch(() => undefined);
    }
    if (choice !== "outdated") {
      estimateMatchRun({ kind: "outdated", filters: choices.filters, view: choices.view })
        .then((result) => setOutdatedCount((count) => count ?? result.matchingJobs))
        .catch(() => undefined);
    }
    if (pageStacks && pageStacks.stackKeys.length > 0 && choice !== "page") {
      estimateMatchRun(stacksSelection(choices, pageStacks))
        .then((result) => setStacksCount((count) => count ?? result.matchingJobs))
        .catch(() => setStacksCountFailed(true));
    }
  }, [choices, pageStacks, choice]);

  // The page's companies have nothing to score: the filters' choice instead, as for a page without unscored jobs.
  useEffect(() => {
    if (stacksCount === 0 && choice === "page") setChoice("filters");
  }, [stacksCount, choice]);

  const handleConfirm = async (current: ScoreEstimate, target: ScoreSelection, key: string) => {
    // A confirmed free estimate must never become a paid run.
    const sendExpectFree = current.free;
    // Jobs listed by id are cut at the cap (the free scores left); the server resolves the others.
    const sent: ScoreSelection =
      target.kind === "ids" ? { kind: "ids", postingIds: target.postingIds.slice(0, current.cap) } : target;
    // No estimate may land on the start: a pending "Top N" one is dropped, an answer on its way ignored.
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = null;
    requestRef.current += 1;
    startingRef.current = true;
    setStartFunds(null);
    setPhase({ kind: "starting", estimate: current, key });
    try {
      // The raw estimate the user saw: a higher cost is refused (ESTIMATE_CHANGED), never charged.
      await onStart(sent, {
        ...(sendExpectFree ? { expectFree: true } : {}),
        maxCostCents: current.estimatedCostCents,
      });
      onClose();
    } catch (err) {
      startingRef.current = false;
      const code = getJobsErrorCode(err);
      const funds = parseInsufficientFunds(err);
      if (code === "FREE_MATCH_UNAVAILABLE") {
        onEstimateOutdated?.();
        await loadEstimate(FREE_SCORES_GONE);
      } else if (code === "PROFILE_EMPTY") {
        setPhase(profileEmptyError);
      } else if (code === "ESTIMATE_CHANGED") {
        onEstimateOutdated?.();
        await loadEstimate(ESTIMATE_CHANGED);
      } else if (funds) {
        setStartFunds(funds);
        setPhase({ kind: "ready", estimate: current, key });
      } else if (code === "NOTHING_TO_SCORE") {
        // Score would send the same jobs and fail the same way.
        const details = getJobsErrorDetails(err);
        setPhase({
          kind: "error",
          message: nothingToScoreMessage(details?.alreadyQueued, details?.unscorable, text),
          final: true,
        });
      } else if (code === "MATCH_QUEUE_FULL") {
        setPhase({ kind: "error", message: text.t("errors.matchQueueFull"), estimate: current, key });
      } else if (code === "JOB_NOT_FOUND") {
        // No estimate kept: Score would send the same jobs and fail the same way.
        setPhase({ kind: "error", message: jobsGoneMessage, final: true });
      } else if (isOutcomeUnknown(err)) {
        // The fresh estimate shows what is already scored or waiting.
        await loadEstimate(OUTCOME_UNKNOWN);
      } else {
        setPhase({
          kind: "error",
          message: getJobsErrorMessage(err, t("scoreDialog.startFailed"), text),
          estimate: current,
          key,
        });
      }
    }
  };

  const shown = shownOf(phase);
  const current = shown?.estimate;
  // Score confirms the estimate on screen, made for the selection on screen (never one being replaced).
  const confirmed =
    shown !== undefined &&
    phase.kind !== "estimating" &&
    phase.kind !== "idle" &&
    selection !== null &&
    shown.key === selectionKey;
  const estimateFunds =
    current && !current.free && !current.sufficientBalance
      ? {
          requiredCents: current.estimatedCostCents,
          availableCents: current.availableCents,
          shortfallCents: Math.max(0, current.estimatedCostCents - current.availableCents),
        }
      : null;
  const funds = startFunds ?? estimateFunds;
  const scoreCount = current?.selectedJobs ?? 0;
  const countable = confirmed && scoreCount > 0;
  const starting = phase.kind === "starting";

  // Said once it settles: the jobs Score would queue and their cost, or that the estimate is being updated.
  let status = "";
  if (phase.kind === "estimating" && !shown) status = t("scoreDialog.statusEstimating");
  else if (current && selection !== null && !confirmed) status = t("scoreDialog.statusUpdating");
  else if (current && countable) {
    if (current.free) status = t("scoreDialog.statusFree", { count: scoreCount });
    else if (!(current.estimatedCostCents > 0)) status = t("scoreDialog.statusNoCost", { count: scoreCount });
    else {
      status = t("scoreDialog.statusCost", {
        count: scoreCount,
        cost: formatEstimatedCost(current.estimatedCostCents, text),
      });
    }
  }

  const pickChoice = (next: Choice) => {
    if (next === choice) return;
    typedRef.current = false;
    setChoice(next);
  };

  /** "Unscored jobs on this page" with its count; a stacked page counts its stacks' jobs on the server. */
  const pageLabel = (pageChoices: ScoreChoices) => {
    if (!pageStacks) return t("scoreDialog.pageJobs", { count: pageChoices.pagePostingIds.length });
    const companies = pageStacks.stackKeys.length;
    if (stacksCount !== null) return t("scoreDialog.pageJobsFrom", { count: stacksCount, companies });
    return stacksCountFailed ? t("scoreDialog.pageJobsFromOnly", { companies }) : t("scoreDialog.pageJobsCounting");
  };
  const pageEmpty = pageStacks
    ? pageStacks.stackKeys.length === 0 || stacksCount === 0
    : choices?.pagePostingIds.length === 0;
  // Only All is filtered: in Saved, Applied and Hidden the choices cover the whole tab.
  const inFilters = choices?.view === "all";

  const choiceGroup = choices && (
    <Box>
      <Typography id={groupLabelId} variant="subtitle2" component="p" sx={{ mb: 0.5 }}>
        {t("scoreDialog.whichJobs")}
      </Typography>
      <RadioGroup aria-labelledby={groupLabelId} value={choice} onChange={(_event, value) => pickChoice(value as Choice)}>
        <FormControlLabel
          value="page"
          control={<Radio size="small" />}
          disabled={pageEmpty || starting}
          label={pageLabel(choices)}
        />
        <FormControlLabel
          value="filters"
          control={<Radio size="small" />}
          disabled={starting}
          label={`${inFilters ? t("scoreDialog.allUnscoredFilters") : t("scoreDialog.allUnscoredTab")}${matchingCount === null ? "" : ` (${matchingCount})`}`}
        />
        {/* The number field sits next to the radio's label, never inside it. */}
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1 }}>
          <FormControlLabel
            value="top"
            control={
              <Radio
                size="small"
                id={topRadioId}
                slotProps={{ input: { "aria-label": t("scoreDialog.topLabel") } }}
              />
            }
            disabled={starting}
            label={t("scoreDialog.top")}
            sx={{ mr: 0 }}
          />
          <TextField
            size="small"
            value={topText}
            onChange={(event) => {
              typedRef.current = true;
              setTopText(event.target.value);
              setChoice("top");
            }}
            onFocus={() => pickChoice("top")}
            error={choice === "top" && topCount === null}
            disabled={starting}
            slotProps={{
              htmlInput: {
                inputMode: "numeric",
                autoComplete: "off",
                "aria-label": t("scoreDialog.numberOfJobs"),
                sx: { width: 44, textAlign: "center", py: 0.5 },
              },
            }}
            sx={{
              // The theme's focused outline would hide the error one.
              "& .MuiOutlinedInput-root.Mui-error .MuiOutlinedInput-notchedOutline, & .MuiOutlinedInput-root.Mui-error:hover .MuiOutlinedInput-notchedOutline":
                { borderColor: "error.main" },
            }}
          />
          <Typography
            component="label"
            htmlFor={topRadioId}
            // The size of the radios' own labels.
            variant="body2"
            sx={{ cursor: starting ? "default" : "pointer", color: starting ? "text.disabled" : "text.primary" }}
          >
            {t("scoreDialog.topSuffix")}
          </Typography>
        </Box>
        <FormControlLabel
          value="outdated"
          control={<Radio size="small" />}
          // Nothing to re-score: the choice stays visible, with its 0, but cannot be picked.
          disabled={outdatedCount === 0 || starting}
          label={`${inFilters ? t("scoreDialog.outdatedFilters") : t("scoreDialog.outdatedTab")}${outdatedCount === null ? "" : ` (${outdatedCount})`}`}
        />
      </RadioGroup>
      {choice === "top" && topCount === null && (
        <Typography variant="body2" role="alert" sx={{ color: "error.main" }}>
          {t("scoreDialog.topInvalid", { max: MAX_TOP_JOBS })}
        </Typography>
      )}
      {choice === "top" && choices.preset && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("scoreDialog.presetNote")}
        </Typography>
      )}
    </Box>
  );

  return (
    <JobsDialog
      open={open}
      onClose={onClose}
      busy={busy}
      maxWidth="xs"
      title={choices ? t("scoreDialog.title") : t("scoreDialog.titleCount", { count: ids.length })}
      slotProps={{ transition: { onExited } }}
      actions={
        <>
          <Button onClick={onClose} disabled={busy}>
            {t("scoreDialog.cancel")}
          </Button>
          {phase.kind === "error" && !phase.estimate ? (
            !phase.final && (
              <Button variant="contained" disabled={selection === null} onClick={() => void loadEstimate(phase.notice)}>
                {t("scoreDialog.tryAgain")}
              </Button>
            )
          ) : (
            <Button
              variant="contained"
              disabled={!countable || busy || Boolean(funds)}
              onClick={() => current && selection && void handleConfirm(current, selection, selectionKey)}
            >
              {!countable
                ? t("scoreDialog.title")
                : current?.free
                  ? t("scoreDialog.confirmFree", { count: scoreCount })
                  : t("scoreDialog.confirm", { count: scoreCount })}
            </Button>
          )}
        </>
      }
    >
      {choiceGroup}
      <Box role="status" sx={visuallyHiddenSx}>
        {status}
      </Box>
      {phase.kind === "estimating" && !shown && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 2 }}>
          <CircularProgress size={20} />
          <Typography variant="body2">{t("scoreDialog.estimating")}</Typography>
        </Box>
      )}
      {(phase.kind === "ready" || phase.kind === "error") && phase.notice && (
        <Alert severity={phase.notice.severity}>
          {phase.notice.id === "estimateChanged"
            ? text.t("errors.estimateChanged")
            : t(`scoreDialog.notices.${phase.notice.id}`)}
        </Alert>
      )}
      {current && (
        // An estimate for an earlier choice (or one being replaced) stays dimmed until the new one comes.
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            opacity: confirmed ? 1 : 0.5,
            transition: "opacity 0.2s ease",
          }}
        >
          <EstimateDetails estimate={current} topCount={choice === "top" ? topCount : null} />
        </Box>
      )}
      {current && confirmed && current.selectedJobs === 0 && phase.kind !== "error" && (
        <Alert severity="info">{nothingToScoreMessage(current.alreadyQueuedJobs, current.unscorableJobs, text)}</Alert>
      )}
      {starting && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <CircularProgress size={20} />
          <Typography variant="body2">{t("scoreDialog.starting")}</Typography>
        </Box>
      )}
      {phase.kind === "error" && (
        <Alert
          severity="error"
          action={
            phase.profileLink ? (
              <Button component={NextLink} href={PROFILE_PATH} color="inherit" size="small">
                {t("scoreDialog.goToProfile")}
              </Button>
            ) : undefined
          }
        >
          {phase.message}
        </Alert>
      )}
      {/* Estimates either way: a refused start's 402 carries the server's estimate as the required amount. */}
      {funds && <InsufficientFundsAlert info={funds} estimated />}
    </JobsDialog>
  );
}

/**
 * Confirms a scoring run: shows the estimate of the jobs a start would queue
 * now (already analyzed or needing analysis, already scored, already
 * waiting, too short to score, the cap, the cost or free, the balance
 * available after what is set aside for waiting runs, the queue ahead), then
 * hands the confirmed selection and its cost to `onStart` and closes once
 * the run is queued. With `choices` it offers the jobs to score: the page's
 * unscored jobs (on a list stacked by company, every unscored job of the
 * page's companies), every unscored job matching the filters, or the top N by
 * relevance, each estimated live. Jobs that only have a short description
 * are left out by the server and counted ("not scored: too little
 * description"); their full description is added from the card or the job
 * panel. Progress and the summary come from the
 * run, not this dialog. Never starts without the user's confirmation; a free
 * estimate is confirmed with `expectFree` so it cannot turn into a charge,
 * and a cost that changed is shown again before anything is queued.
 */
export default function ScoreMatchesDialog({ open = true, ...rest }: ScoreMatchesDialogProps) {
  const { mounted, onExited, session } = useDialogMount(open);
  return mounted ? <ScoreMatchesDialogContent key={session} {...rest} open={open} onExited={onExited} /> : null;
}
