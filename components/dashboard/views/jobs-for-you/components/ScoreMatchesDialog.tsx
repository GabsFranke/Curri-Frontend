"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, List, ListItem, ListItemText, Typography } from "@mui/material";
import type { AlertColor } from "@mui/material";
import JobsDialog, { useDialogMount } from "@/components/jobs/JobsDialog";
import { formatCurrency } from "@/lib/formatters";
import { estimateMatchRun } from "@/lib/api/jobs";
import {
  JOB_NOT_FOUND_MESSAGE,
  getJobsErrorCode,
  getJobsErrorDetails,
  getJobsErrorMessage,
  isOutcomeUnknown,
  parseInsufficientFunds,
  type InsufficientFundsInfo,
} from "@/lib/jobs/jobUtils";
import type { MatchEstimate, StartMatchRunRequest } from "@/types/jobs.types";
import { usePostingDescription } from "../hooks/usePostingDescription";
import { CollapsedFullDescriptionField, SAVE_DESCRIPTION_FAILED, fullDescriptionError } from "./FullDescriptionField";
import InsufficientFundsAlert from "./InsufficientFundsAlert";
import { FREE_MATCH_UNAVAILABLE_NOTICE } from "./RunProgressBanner";

export type ScoreMatchesStartOptions = Pick<StartMatchRunRequest, "expectFree">;

export interface ScoreMatchesDialogProps {
  /** Defaults to true, so the caller can simply mount the dialog while it is needed. */
  open?: boolean;
  /** Postings to score, read when the dialog opens; the estimate's `maxJobs` caps what is sent. */
  postingIds: string[];
  /** Message shown above the estimate (e.g. why the free match was not used). */
  notice?: string;
  /**
   * Postings among `postingIds` that only have a short description and no
   * pasted one: one alone gets an optional field to paste its full text
   * (saved, then estimated again, before scoring); several get a note.
   */
  shortDescriptionIds?: string[];
  /**
   * The caller expects a free run: confirm sends `expectFree: true` until the
   * server answers FREE_MATCH_UNAVAILABLE. A free estimate always sends it.
   */
  expectFree?: boolean;
  /**
   * Starts the match run (202) and resolves once the caller adopted it; the
   * dialog then closes. Reject with the API error otherwise; when the outcome
   * is unknown, only after a run the request may have created is followed
   * (Confirm is enabled again afterwards). Never retried here.
   */
  onStart: (postingIds: string[], options: ScoreMatchesStartOptions) => Promise<void>;
  onClose: () => void;
}

interface Notice {
  message: string;
  severity: AlertColor;
}

type Phase =
  | { kind: "estimating" }
  | { kind: "ready"; estimate: MatchEstimate; notice?: Notice }
  | { kind: "starting"; estimate: MatchEstimate }
  // `notice`: the estimate failed; it stays and is shown again after Try again.
  // `jobsGone`: none of the jobs is in the list any more, so there is nothing to try again.
  | { kind: "error"; message: string; estimate?: MatchEstimate; notice?: Notice; jobsGone?: boolean };

const jobsLabel = (count: number) => `${count} ${count === 1 ? "job" : "jobs"}`;

const FREE_MATCH_LOST: Notice = { message: FREE_MATCH_UNAVAILABLE_NOTICE, severity: "info" };

const OUTCOME_UNKNOWN: Notice = {
  message: "The scoring may have started. Check your results before retrying.",
  severity: "warning",
};

function shortDescriptionNote(count: number): string {
  return count === 1
    ? "1 job has a short description. Add its full text from the job panel for a better score."
    : `${count} jobs have short descriptions. Add their full text from the job panel for a better score.`;
}

function EstimateDetails({ estimate }: { estimate: MatchEstimate }) {
  const scoreCount = Math.min(estimate.totalJobs, estimate.maxJobs);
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
      </List>
      {estimate.totalJobs > estimate.maxJobs && (
        <Typography variant="body2" color="text.secondary">
          {`Only the first ${jobsLabel(scoreCount)} are scored per request.`}
        </Typography>
      )}
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 2 }}>
        {estimate.free ? (
          <Chip color="success" label="Free (first match)" />
        ) : (
          <>
            <Typography variant="subtitle1" component="p" sx={{ fontWeight: 600 }}>
              {`Estimated cost ~${formatCurrency(estimate.estimatedCostCents)}`}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {`Balance ${formatCurrency(estimate.balanceCents)}`}
            </Typography>
          </>
        )}
      </Box>
    </>
  );
}

interface ScoreMatchesDialogContentProps extends ScoreMatchesDialogProps {
  open: boolean;
  /** The close transition ended: the content can go. */
  onExited: () => void;
}

function ScoreMatchesDialogContent({
  open,
  postingIds,
  notice,
  shortDescriptionIds,
  expectFree = false,
  onStart,
  onClose,
  onExited,
}: ScoreMatchesDialogContentProps) {
  // Read once: the user confirms the jobs shown when the dialog opened.
  const [ids] = useState(postingIds);
  const [initialNotice] = useState<Notice | undefined>(() =>
    notice ? { message: notice, severity: "info" } : undefined
  );
  const [phase, setPhase] = useState<Phase>({ kind: "estimating" });
  const [startFunds, setStartFunds] = useState<InsufficientFundsInfo | null>(null);
  // Set after FREE_MATCH_UNAVAILABLE, so the `expectFree` prop stops forcing a free run.
  const [freeLost, setFreeLost] = useState(false);

  // Optional full description of a single job that only has a short one.
  const [shortIds] = useState(() => new Set(shortDescriptionIds ?? []));
  const { save: saveDescription } = usePostingDescription();
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [descriptionSaved, setDescriptionSaved] = useState(false);
  const [savingDescription, setSavingDescription] = useState(false);
  const offerDescription = ids.length === 1 && shortIds.has(ids[0]) && !descriptionSaved;
  const pendingDescription = offerDescription && description.trim() !== "";

  // Backdrop, Escape and Close wait while a request runs.
  const busy = phase.kind === "estimating" || phase.kind === "starting" || savingDescription;

  // JOB_NOT_FOUND from the estimate or the start: none of the jobs is in the list any more.
  const jobsGoneMessage = ids.length > 1 ? "These jobs are no longer in your list." : JOB_NOT_FOUND_MESSAGE;

  const loadEstimate = useCallback(
    async (next?: Notice) => {
      setPhase({ kind: "estimating" });
      setStartFunds(null);
      try {
        const result = await estimateMatchRun({ kind: "ids", postingIds: ids });
        setPhase({ kind: "ready", estimate: result, notice: next });
      } catch (err) {
        const jobsGone = getJobsErrorCode(err) === "JOB_NOT_FOUND";
        setPhase({
          kind: "error",
          message: jobsGone
            ? jobsGoneMessage
            : getJobsErrorMessage(err, "Could not estimate the cost. Please try again."),
          notice: next,
          jobsGone,
        });
      }
    },
    [ids, jobsGoneMessage]
  );

  useEffect(() => {
    void loadEstimate(initialNotice);
  }, [loadEstimate, initialNotice]);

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

  const handleConfirm = async (current: MatchEstimate) => {
    // A confirmed free estimate must never become a paid run.
    const sendExpectFree = current.free || (expectFree && !freeLost);
    setStartFunds(null);
    setPhase({ kind: "starting", estimate: current });
    try {
      await onStart(ids.slice(0, current.maxJobs), sendExpectFree ? { expectFree: true } : {});
      onClose();
    } catch (err) {
      const code = getJobsErrorCode(err);
      const funds = parseInsufficientFunds(err);
      if (code === "FREE_MATCH_UNAVAILABLE") {
        setFreeLost(true);
        await loadEstimate(FREE_MATCH_LOST);
      } else if (funds) {
        setStartFunds(funds);
        setPhase({ kind: "ready", estimate: current });
      } else if (code === "MATCH_IN_PROGRESS") {
        // One billed jobs request at a time per user: `details.runId` names an
        // active match run (the caller follows it); without it, AI search
        // suggestions are being generated.
        const matchRunActive = typeof getJobsErrorDetails(err)?.runId === "string";
        setPhase({
          kind: "error",
          message: matchRunActive
            ? "Another scoring run is in progress. Its progress shows on the page; try again when it finishes."
            : "AI search suggestions are being generated. Try again when they finish.",
          estimate: current,
        });
      } else if (code === "JOB_NOT_FOUND") {
        // No estimate kept: Score would send the same jobs and fail the same way.
        setPhase({ kind: "error", message: jobsGoneMessage, jobsGone: true });
      } else if (isOutcomeUnknown(err)) {
        // The fresh estimate shows what is already scored.
        await loadEstimate(OUTCOME_UNKNOWN);
      } else {
        setPhase({
          kind: "error",
          message: getJobsErrorMessage(err, "Could not start scoring. Please try again."),
          estimate: current,
        });
      }
    }
  };

  const current = phase.kind === "estimating" ? undefined : phase.estimate;
  const estimateFunds =
    current && !current.free && !current.sufficientBalance
      ? {
          requiredCents: current.estimatedCostCents,
          availableCents: current.balanceCents,
          shortfallCents: Math.max(0, current.estimatedCostCents - current.balanceCents),
        }
      : null;
  const funds = startFunds ?? estimateFunds;
  const scoreCount = current ? Math.min(ids.length, current.maxJobs) : 0;
  // Only the jobs that will be scored count, once the estimate says how many.
  const shortCount = (current ? ids.slice(0, current.maxJobs) : ids).filter((id) => shortIds.has(id)).length;

  return (
    <JobsDialog
      open={open}
      onClose={onClose}
      busy={busy}
      maxWidth="xs"
      title={`Score ${jobsLabel(ids.length)}`}
      slotProps={{ transition: { onExited } }}
      actions={
        <>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          {phase.kind === "error" && !phase.estimate ? (
            !phase.jobsGone && (
              <Button variant="contained" onClick={() => void loadEstimate(phase.notice)}>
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
              disabled={!current || busy || Boolean(funds) || scoreCount === 0}
              onClick={() => current && void handleConfirm(current)}
            >
              {current?.free ? `Score ${jobsLabel(scoreCount)} free` : `Score ${jobsLabel(scoreCount)}`}
            </Button>
          )}
        </>
      }
    >
      {phase.kind === "estimating" && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 2 }}>
          <CircularProgress size={20} />
          <Typography variant="body2">Estimating the cost...</Typography>
        </Box>
      )}
      {(phase.kind === "ready" || phase.kind === "error") && phase.notice && (
        <Alert severity={phase.notice.severity}>{phase.notice.message}</Alert>
      )}
      {current && <EstimateDetails estimate={current} />}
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
            disabled={savingDescription || phase.kind === "starting"}
            minRows={4}
          />
        </Box>
      )}
      {ids.length > 1 && shortCount > 0 && (
        <Typography variant="body2" color="text.secondary">
          {shortDescriptionNote(shortCount)}
        </Typography>
      )}
      {phase.kind === "starting" && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <CircularProgress size={20} />
          <Typography variant="body2">Starting...</Typography>
        </Box>
      )}
      {phase.kind === "error" && <Alert severity="error">{phase.message}</Alert>}
      {funds && <InsufficientFundsAlert info={funds} />}
    </JobsDialog>
  );
}

/**
 * Confirms a match run: shows the estimate (cached vs uncached jobs, cost or
 * free), then hands the confirmed postings to `onStart` and closes once the
 * run started. A single job with a short description can get its full text
 * pasted first: it is saved and estimated again, and the user confirms the
 * new estimate. Progress and the summary come from the run, not this dialog.
 * Never starts without the user's confirmation; a free estimate is confirmed
 * with `expectFree` so it cannot turn into a charge. A single job's full text
 * sits behind "Add the full job description (optional)".
 */
export default function ScoreMatchesDialog({ open = true, ...rest }: ScoreMatchesDialogProps) {
  const { mounted, onExited, session } = useDialogMount(open);
  return mounted ? <ScoreMatchesDialogContent key={session} {...rest} open={open} onExited={onExited} /> : null;
}
