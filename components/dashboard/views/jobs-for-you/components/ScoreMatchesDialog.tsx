"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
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
import { formatCurrency } from "@/lib/formatters";
import { estimateMatchRun } from "@/lib/api/jobs";
import {
  ESTIMATE_CHANGED_MESSAGE,
  JOB_NOT_FOUND_MESSAGE,
  MATCH_QUEUE_FULL_MESSAGE,
  NOTHING_TO_SCORE_MESSAGE,
  formatEstimatedCost,
  getJobsErrorCode,
  getJobsErrorMessage,
  isOutcomeUnknown,
  parseInsufficientFunds,
  type InsufficientFundsInfo,
} from "@/lib/jobs/jobUtils";
import type {
  FeedView,
  JobSearchFilters,
  ScoreEstimate,
  ScoreSelection,
  StartMatchRunRequest,
} from "@/types/jobs.types";
import { usePostingDescription } from "../hooks/usePostingDescription";
import { CollapsedFullDescriptionField, SAVE_DESCRIPTION_FAILED, fullDescriptionError } from "./FullDescriptionField";
import InsufficientFundsAlert from "./InsufficientFundsAlert";
import { FREE_MATCH_UNAVAILABLE_NOTICE } from "./RunProgressBanner";

export type ScoreMatchesStartOptions = Pick<StartMatchRunRequest, "expectFree" | "maxCostCents">;

/** "Top N" of a selection: 1 to 200 jobs. */
export const MAX_TOP_JOBS = 200;

/** Wait after the last keystroke in "Top N" before the estimate is loaded again. */
export const TOP_ESTIMATE_DEBOUNCE_MS = 400;

/** The jobs the toolbar's "Score jobs" offers. */
export interface ScoreChoices {
  /** Unscored jobs on the current page that are not waiting to be scored. */
  pagePostingIds: string[];
  /** The list's filters and status view, for "All unscored jobs matching your filters" and "Top N". */
  filters: JobSearchFilters;
  view: FeedView;
  /** Preselects "Top N" with this selection (what auto-score left), with its own filters and view. */
  preset?: { kind: "top"; n: number; filters: JobSearchFilters; view: FeedView };
}

export interface ScoreMatchesDialogProps {
  /** Defaults to true, so the caller can simply mount the dialog while it is needed. */
  open?: boolean;
  /**
   * Fixed jobs to score (one job from its drawer or card, the free match's
   * jobs), read when the dialog opens; the estimate's cap limits what is
   * sent. Ignored with `choices`.
   */
  postingIds?: string[];
  /** Offers a choice of jobs instead: this page, every unscored job matching the filters, or the top N. */
  choices?: ScoreChoices;
  /** Message shown above the estimate (e.g. why the free match was not used). */
  notice?: string;
  /**
   * Postings among the fixed or page jobs that only have a short description
   * and no pasted one: one alone gets an optional field to paste its full
   * text (saved, then estimated again, before scoring); several get a note.
   */
  shortDescriptionIds?: string[];
  /**
   * The caller expects a free run: confirm sends `expectFree: true` until the
   * server answers FREE_MATCH_UNAVAILABLE. A free estimate always sends it.
   */
  expectFree?: boolean;
  /**
   * Queues the run (202) for the selection and the cost the user confirmed
   * (`maxCostCents`, the estimate's raw `estimatedCostCents`) and resolves
   * once the caller follows it; the dialog then closes. Reject with the API
   * error otherwise; when the outcome is unknown, only after a run the
   * request may have created is followed (Score is enabled again
   * afterwards). Never retried here.
   */
  onStart: (selection: ScoreSelection, options: ScoreMatchesStartOptions) => Promise<void>;
  onClose: () => void;
}

interface Notice {
  message: string;
  severity: AlertColor;
}

type Choice = "page" | "filters" | "top";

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
  | { kind: "error"; message: string; estimate?: ScoreEstimate; key?: string; notice?: Notice; final?: boolean };

const jobsLabel = (count: number) => `${count} ${count === 1 ? "job" : "jobs"}`;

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

const FREE_MATCH_LOST: Notice = { message: FREE_MATCH_UNAVAILABLE_NOTICE, severity: "info" };

const OUTCOME_UNKNOWN: Notice = {
  message: "The scoring may have started. Check your results before retrying.",
  severity: "warning",
};

const ESTIMATE_CHANGED: Notice = { message: ESTIMATE_CHANGED_MESSAGE, severity: "warning" };

function shortDescriptionNote(count: number): string {
  return count === 1
    ? "1 job has a short description. Add its full text from the job panel for a better score."
    : `${count} jobs have short descriptions. Add their full text from the job panel for a better score.`;
}

/** A whole number of jobs from 1 to 200, else null. */
function readTopCount(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const count = Number(text.trim());
  return count >= 1 && count <= MAX_TOP_JOBS ? count : null;
}

function EstimateDetails({ estimate, topCount }: { estimate: ScoreEstimate; topCount: number | null }) {
  // "Top N" is capped by N on purpose; only a lower cap (the free match's) is worth a note.
  const capNote =
    estimate.capped && (estimate.selectionKind !== "top" || (topCount !== null && estimate.cap < topCount));
  const reserved = estimate.reservedCents > 0;
  const shortOfBalance = !estimate.free && !estimate.sufficientBalance;
  return (
    <>
      <List dense disablePadding>
        <ListItem disableGutters>
          <ListItemText primary={`${estimate.cachedJobs} already analyzed (instant)`} />
        </ListItem>
        <ListItem disableGutters>
          <ListItemText primary={`${estimate.uncachedJobs} need analysis`} />
        </ListItem>
        {estimate.alreadyScoredJobs > 0 && (
          <ListItem disableGutters>
            <ListItemText
              primary={`${estimate.alreadyScoredJobs} already scored`}
              secondary="Scoring again replaces the previous result."
            />
          </ListItem>
        )}
        {estimate.alreadyQueuedJobs > 0 && (
          <ListItem disableGutters>
            <ListItemText
              primary={`${estimate.alreadyQueuedJobs} already waiting to be scored`}
              secondary="Left out, so they are never charged twice."
            />
          </ListItem>
        )}
        {estimate.unscorableJobs > 0 && (
          <ListItem disableGutters>
            <ListItemText
              primary={`${estimate.unscorableJobs} with too little description to score`}
              secondary={estimate.selectionKind === "ids" ? "Skipped at no cost." : "Left out at no cost."}
            />
          </ListItem>
        )}
      </List>
      {capNote && (
        <Typography variant="body2" color="text.secondary">
          {`Only the first ${jobsLabel(estimate.cap)} are scored per request.`}
        </Typography>
      )}
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        {estimate.free ? (
          <Chip color="success" label="Free (first match)" />
        ) : (
          <>
            <Typography variant="subtitle1" component="p" sx={{ fontWeight: 600 }}>
              {`Estimated cost ${formatEstimatedCost(estimate.estimatedCostCents)}`}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {`Available ${formatCurrency(estimate.availableCents)}`}
            </Typography>
          </>
        )}
      </Box>
      {!estimate.free && reserved && (
        <Typography variant="body2" color="text.secondary">
          {`${formatCurrency(estimate.reservedCents)} of your ${formatCurrency(estimate.balanceCents)} balance is set aside for scoring already waiting.`}
        </Typography>
      )}
      {estimate.queueAhead.runs > 0 && (
        <Typography variant="body2" color="text.secondary">
          {`Starts after ${jobsLabel(estimate.queueAhead.jobs)} ahead in the queue.`}
        </Typography>
      )}
      {shortOfBalance && estimate.affordableJobs > 0 && (
        <Typography variant="body2" color="text.secondary">
          {`Your available balance covers ${jobsLabel(estimate.affordableJobs)}.`}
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
  notice,
  shortDescriptionIds,
  expectFree = false,
  onStart,
  onClose,
  onExited,
}: ScoreMatchesDialogContentProps) {
  // Read once: the user confirms the jobs shown when the dialog opened.
  const [ids] = useState(postingIds);
  const [choices] = useState(choicesProp);
  const [initialNotice] = useState<Notice | undefined>(() =>
    notice ? { message: notice, severity: "info" } : undefined
  );
  const [choice, setChoice] = useState<Choice>(() => {
    if (choices?.preset) return "top";
    return choices && choices.pagePostingIds.length === 0 ? "filters" : "page";
  });
  const [topText, setTopText] = useState(() => String(choices?.preset?.n ?? 25));
  const topCount = readTopCount(topText);
  /** "Top N" was just typed: its estimate waits for a pause. */
  const typedRef = useRef(false);
  /** "All unscored jobs matching your filters": how many, once estimated. */
  const [matchingCount, setMatchingCount] = useState<number | null>(null);
  const groupLabelId = useId();
  const topRadioId = useId();

  const [phase, setPhase] = useState<Phase>({ kind: "estimating" });
  const [startFunds, setStartFunds] = useState<InsufficientFundsInfo | null>(null);
  // Set after FREE_MATCH_UNAVAILABLE, so the `expectFree` prop stops forcing a free run.
  const [freeLost, setFreeLost] = useState(false);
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
        return { kind: "ids", postingIds: choices.pagePostingIds };
      case "filters":
        return { kind: "filters", filters: choices.filters, view: choices.view };
      default:
        if (topCount === null) return null;
        return choices.preset
          ? { kind: "top", n: topCount, filters: choices.preset.filters, view: choices.preset.view }
          : { kind: "top", n: topCount, filters: choices.filters, view: choices.view };
    }
  }, [choices, choice, ids, topCount]);
  const selectionKey = selection ? JSON.stringify(selection) : "";
  const selectionRef = useRef(selection);
  selectionRef.current = selection;

  /** The jobs that can be listed by id: the fixed ones, or the page's. */
  const listedIds = useMemo(
    () => (choices ? (choice === "page" ? choices.pagePostingIds : NO_IDS) : ids),
    [choices, choice, ids]
  );

  // Optional full description of a single job that only has a short one.
  const [shortIds] = useState(() => new Set(shortDescriptionIds ?? []));
  const { save: saveDescription } = usePostingDescription();
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [descriptionSaved, setDescriptionSaved] = useState(false);
  const [savingDescription, setSavingDescription] = useState(false);
  const offerDescription = !choices && ids.length === 1 && shortIds.has(ids[0]) && !descriptionSaved;
  const pendingDescription = offerDescription && description.trim() !== "";

  // Backdrop, Escape and Close wait while a start or a save runs; an estimate only reads.
  const busy = phase.kind === "starting" || savingDescription;

  // JOB_NOT_FOUND from the estimate or the start: none of the jobs is in the list any more.
  const jobsGoneMessage = listedIds.length > 1 ? "These jobs are no longer in your list." : JOB_NOT_FOUND_MESSAGE;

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
        pendingNoticeRef.current = undefined;
        setPhase({ kind: "ready", estimate: result, key, notice });
      } catch (err) {
        if (request !== requestRef.current) return;
        const jobsGone = getJobsErrorCode(err) === "JOB_NOT_FOUND";
        setPhase({
          kind: "error",
          message: jobsGone ? jobsGoneMessage : getJobsErrorMessage(err, "Could not estimate the cost. Please try again."),
          notice,
          final: jobsGone,
        });
      }
    },
    [jobsGoneMessage]
  );

  // The jobs the dialog opened with carry its notice; each new choice is estimated again ("Top N" after a pause).
  const [openingKey] = useState(selectionKey);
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
      void loadEstimate(selectionKey === openingKey ? initialNotice : undefined);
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
  }, [selectionKey, loadEstimate, initialNotice, openingKey]);

  // The count of "All unscored jobs matching your filters", shown before it is chosen (once per opening).
  const countedRef = useRef(false);
  useEffect(() => {
    if (!choices || countedRef.current || choice === "filters") return;
    countedRef.current = true;
    estimateMatchRun({ kind: "filters", filters: choices.filters, view: choices.view })
      .then((result) => setMatchingCount((count) => count ?? result.matchingJobs))
      .catch(() => undefined);
  }, [choices, choice]);

  /**
   * Saves the pasted description, then loads the estimate again, also after
   * a failed save (one with an unknown outcome may have stored it), so Score
   * always confirms what the server will price.
   */
  const handleSaveDescription = async () => {
    const error = fullDescriptionError(description);
    setDescriptionError(error);
    if (error) return;
    setSavingDescription(true);
    try {
      await saveDescription(ids[0], description);
      setDescriptionSaved(true);
      setDescription("");
    } catch (err) {
      setDescriptionError(
        isOutcomeUnknown(err)
          ? "The description may not have been saved. The estimate was loaded again; save it again to be sure."
          : getJobsErrorMessage(err, SAVE_DESCRIPTION_FAILED)
      );
    } finally {
      setSavingDescription(false);
    }
    await loadEstimate();
  };

  const handleConfirm = async (current: ScoreEstimate, target: ScoreSelection, key: string) => {
    // A confirmed free estimate must never become a paid run.
    const sendExpectFree = current.free || (expectFree && !freeLost);
    // Jobs listed by id are cut at the cap (the free match's 25); the server resolves the others.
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
        setFreeLost(true);
        await loadEstimate(FREE_MATCH_LOST);
      } else if (code === "ESTIMATE_CHANGED") {
        await loadEstimate(ESTIMATE_CHANGED);
      } else if (funds) {
        setStartFunds(funds);
        setPhase({ kind: "ready", estimate: current, key });
      } else if (code === "NOTHING_TO_SCORE") {
        // Score would send the same jobs and fail the same way.
        setPhase({ kind: "error", message: NOTHING_TO_SCORE_MESSAGE, final: true });
      } else if (code === "MATCH_QUEUE_FULL") {
        setPhase({ kind: "error", message: MATCH_QUEUE_FULL_MESSAGE, estimate: current, key });
      } else if (code === "JOB_NOT_FOUND") {
        // No estimate kept: Score would send the same jobs and fail the same way.
        setPhase({ kind: "error", message: jobsGoneMessage, final: true });
      } else if (isOutcomeUnknown(err)) {
        // The fresh estimate shows what is already scored or waiting.
        await loadEstimate(OUTCOME_UNKNOWN);
      } else {
        setPhase({
          kind: "error",
          message: getJobsErrorMessage(err, "Could not start scoring. Please try again."),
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
  // Only the jobs that will be scored count, once the estimate says how many.
  const shortCount = (current ? listedIds.slice(0, current.cap) : listedIds).filter((id) => shortIds.has(id)).length;
  const starting = phase.kind === "starting";

  // Said once it settles: the jobs Score would queue and their cost, or that the estimate is being updated.
  let status = "";
  if (phase.kind === "estimating" && !shown) status = "Estimating the cost";
  else if (current && selection !== null && !confirmed) status = "Updating the estimate";
  else if (current && countable) {
    status = current.free
      ? `Score ${jobsLabel(scoreCount)} free`
      : `Score ${jobsLabel(scoreCount)}, estimated cost ${formatEstimatedCost(current.estimatedCostCents)}`;
  }

  const pickChoice = (next: Choice) => {
    if (next === choice) return;
    typedRef.current = false;
    setChoice(next);
  };

  const choiceGroup = choices && (
    <Box>
      <Typography id={groupLabelId} variant="subtitle2" component="p" sx={{ mb: 0.5 }}>
        Which jobs?
      </Typography>
      <RadioGroup aria-labelledby={groupLabelId} value={choice} onChange={(_event, value) => pickChoice(value as Choice)}>
        <FormControlLabel
          value="page"
          control={<Radio size="small" />}
          disabled={choices.pagePostingIds.length === 0 || starting}
          label={`Unscored jobs on this page (${choices.pagePostingIds.length})`}
        />
        <FormControlLabel
          value="filters"
          control={<Radio size="small" />}
          disabled={starting}
          label={`All unscored jobs matching your filters${matchingCount === null ? "" : ` (${matchingCount})`}`}
        />
        {/* The number field sits next to the radio's label, never inside it. */}
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1 }}>
          <FormControlLabel
            value="top"
            control={
              <Radio
                size="small"
                id={topRadioId}
                slotProps={{ input: { "aria-label": "Top unscored jobs by relevance" } }}
              />
            }
            disabled={starting}
            label="Top"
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
                "aria-label": "Number of jobs",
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
            unscored jobs by relevance
          </Typography>
        </Box>
      </RadioGroup>
      {choice === "top" && topCount === null && (
        <Typography variant="body2" color="error.main" role="alert">
          {`Choose a number from 1 to ${MAX_TOP_JOBS}.`}
        </Typography>
      )}
      {choice === "top" && choices.preset && (
        <Typography variant="body2" color="text.secondary">
          Uses the filters of your latest search.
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
      title={choices ? "Score jobs" : `Score ${jobsLabel(ids.length)}`}
      slotProps={{ transition: { onExited } }}
      actions={
        <>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          {phase.kind === "error" && !phase.estimate ? (
            !phase.final && (
              <Button variant="contained" disabled={selection === null} onClick={() => void loadEstimate(phase.notice)}>
                Try again
              </Button>
            )
          ) : pendingDescription ? (
            <Button
              variant="contained"
              disabled={busy}
              onClick={() => void handleSaveDescription()}
              startIcon={savingDescription ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              Save and update the estimate
            </Button>
          ) : (
            <Button
              variant="contained"
              disabled={!countable || busy || Boolean(funds)}
              onClick={() => current && selection && void handleConfirm(current, selection, selectionKey)}
            >
              {!countable
                ? "Score jobs"
                : current?.free
                  ? `Score ${jobsLabel(scoreCount)} free`
                  : `Score ${jobsLabel(scoreCount)}`}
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
          <Typography variant="body2">Estimating the cost...</Typography>
        </Box>
      )}
      {(phase.kind === "ready" || phase.kind === "error") && phase.notice && (
        <Alert severity={phase.notice.severity}>{phase.notice.message}</Alert>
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
        <Alert severity="info">{NOTHING_TO_SCORE_MESSAGE}</Alert>
      )}
      {descriptionSaved && <Alert severity="success">Full description saved. Check the new estimate, then score.</Alert>}
      {offerDescription && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography variant="body2" color="text.secondary">
            This job only has a short description. Its full text gives a better score.
          </Typography>
          <CollapsedFullDescriptionField
            label="Full description (optional)"
            value={description}
            onChange={(value) => {
              setDescription(value);
              setDescriptionError(null);
            }}
            error={descriptionError}
            disabled={savingDescription || starting}
            minRows={4}
          />
        </Box>
      )}
      {listedIds.length > 1 && shortCount > 0 && (
        <Typography variant="body2" color="text.secondary">
          {shortDescriptionNote(shortCount)}
        </Typography>
      )}
      {starting && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <CircularProgress size={20} />
          <Typography variant="body2">Starting...</Typography>
        </Box>
      )}
      {phase.kind === "error" && <Alert severity="error">{phase.message}</Alert>}
      {/* From the estimate: its amounts read as one ("about $0.06"); a refused start's are exact. */}
      {/* A refused start's 402 also carries an estimate (the server's) as the required amount. */}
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
 * unscored jobs, every unscored job matching the filters, or the top N by
 * relevance, each estimated live. A single job with a short description can
 * get its full text pasted first: it is saved and estimated again, and the
 * user confirms the new estimate. Progress and the summary come from the
 * run, not this dialog. Never starts without the user's confirmation; a free
 * estimate is confirmed with `expectFree` so it cannot turn into a charge,
 * and a cost that changed is shown again before anything is queued.
 */
export default function ScoreMatchesDialog({ open = true, ...rest }: ScoreMatchesDialogProps) {
  const { mounted, onExited, session } = useDialogMount(open);
  return mounted ? <ScoreMatchesDialogContent key={session} {...rest} open={open} onExited={onExited} /> : null;
}
