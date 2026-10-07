"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import type { AlertColor } from "@mui/material";
import { formatCurrency } from "@/lib/formatters";
import {
  getApiErrorStatus,
  getJobsErrorCode,
  getJobsErrorMessage,
  parseInsufficientFunds,
} from "@/lib/jobs/jobUtils";
import { useBillingStore } from "@/store/billingStore";
import type { JobRef, MatchEstimate, MatchResponse } from "@/types/jobs.types";
import { useJobMatching } from "../hooks/useJobMatching";
import InsufficientFundsAlert from "./InsufficientFundsAlert";

export interface ScoreMatchesDialogProps {
  open: boolean;
  /** Jobs to score; the estimate's `maxJobs` caps what is sent. Keep the array stable while open. */
  refs: JobRef[];
  onClose: () => void;
  /** Called with the match result before the dialog shows its summary. */
  onScored: (response: MatchResponse) => void | Promise<void>;
  /** Message shown above the estimate (e.g. why the free match was not used). */
  notice?: string;
}

interface Notice {
  message: string;
  severity: AlertColor;
}

type Phase =
  | { kind: "estimating" }
  | { kind: "ready"; estimate: MatchEstimate; notice?: Notice }
  | { kind: "matching"; estimate: MatchEstimate }
  | { kind: "done"; response: MatchResponse }
  | { kind: "error"; message: string; estimate?: MatchEstimate };

const jobsLabel = (count: number) => `${count} ${count === 1 ? "job" : "jobs"}`;

const FREE_MATCH_LOST: Notice = {
  message: "Your free match is no longer available. Review the cost before scoring.",
  severity: "info",
};

const OUTCOME_UNKNOWN: Notice = {
  message: "The scoring request may have completed. Check your results before retrying.",
  severity: "warning",
};

/**
 * A network error, 5xx or non-API error carries no jobs domain code: the
 * request may have reached the backend and been charged after the response
 * was lost, so the outcome is unknown.
 */
function isOutcomeUnknown(err: unknown): boolean {
  if (getJobsErrorCode(err) !== null) return false;
  const status = getApiErrorStatus(err);
  return status === null || status >= 500;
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

/**
 * Confirms a match: shows the estimate (cached vs uncached jobs, cost or
 * free), then scores. Never charges without the user's confirmation; a free
 * estimate is confirmed with `expectFree` so it cannot turn into a charge.
 */
export default function ScoreMatchesDialog({
  open,
  refs,
  onClose,
  onScored,
  notice,
}: ScoreMatchesDialogProps) {
  const { estimate, match, insufficientFunds, reset } = useJobMatching();
  const [phase, setPhase] = useState<Phase>({ kind: "estimating" });

  const loadEstimate = useCallback(
    async (notice?: Notice) => {
      setPhase({ kind: "estimating" });
      try {
        const result = await estimate(refs);
        setPhase({ kind: "ready", estimate: result, notice });
      } catch (err) {
        setPhase({
          kind: "error",
          message: getJobsErrorMessage(err, "Could not estimate the cost. Please try again."),
        });
      }
    },
    [estimate, refs]
  );

  useEffect(() => {
    if (!open) return;
    reset();
    void loadEstimate(notice ? { message: notice, severity: "info" } : undefined);
  }, [open, loadEstimate, notice, reset]);

  const handleConfirm = async (current: MatchEstimate) => {
    setPhase({ kind: "matching", estimate: current });
    try {
      const response = await match(
        refs.slice(0, current.maxJobs),
        current.free ? { expectFree: true } : {}
      );
      await onScored(response);
      setPhase({ kind: "done", response });
    } catch (err) {
      const code = getJobsErrorCode(err);
      if (code === "FREE_MATCH_UNAVAILABLE") {
        await loadEstimate(FREE_MATCH_LOST);
      } else if (parseInsufficientFunds(err)) {
        // The hook captured the amounts; the alert below shows them.
        setPhase({ kind: "ready", estimate: current });
      } else if (code === "MATCH_IN_PROGRESS") {
        // One billed jobs request (scoring or suggestions) at a time per user.
        setPhase({
          kind: "error",
          message: "Another scoring or suggestion request is still running. Try again when it finishes.",
          estimate: current,
        });
      } else if (isOutcomeUnknown(err)) {
        // The fresh estimate shows what is already scored and the balance after any charge.
        void useBillingStore.getState().fetchBalance();
        await loadEstimate(OUTCOME_UNKNOWN);
      } else {
        setPhase({
          kind: "error",
          message: getJobsErrorMessage(err, "Could not score the jobs. Please try again."),
          estimate: current,
        });
      }
    }
  };

  const busy = phase.kind === "estimating" || phase.kind === "matching";
  const current =
    phase.kind === "ready" || phase.kind === "matching"
      ? phase.estimate
      : phase.kind === "error"
        ? phase.estimate
        : undefined;
  const estimateFunds =
    current && !current.free && !current.sufficientBalance
      ? {
          requiredCents: current.estimatedCostCents,
          availableCents: current.balanceCents,
          shortfallCents: Math.max(0, current.estimatedCostCents - current.balanceCents),
        }
      : null;
  const funds = insufficientFunds ?? estimateFunds;
  const scoreCount = current ? Math.min(refs.length, current.maxJobs) : 0;

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="score-matches-title"
    >
      <DialogTitle id="score-matches-title">
        {phase.kind === "done" ? "Matches updated" : `Score ${jobsLabel(refs.length)}`}
      </DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {phase.kind === "estimating" && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 2 }}>
            <CircularProgress size={20} />
            <Typography variant="body2">Estimating the cost...</Typography>
          </Box>
        )}
        {phase.kind === "ready" && phase.notice && (
          <Alert severity={phase.notice.severity}>{phase.notice.message}</Alert>
        )}
        {current && phase.kind !== "estimating" && <EstimateDetails estimate={current} />}
        {phase.kind === "matching" && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <CircularProgress size={20} />
            <Typography variant="body2">Scoring jobs, this can take a minute...</Typography>
          </Box>
        )}
        {phase.kind === "error" && <Alert severity="error">{phase.message}</Alert>}
        {funds && phase.kind !== "done" && <InsufficientFundsAlert info={funds} />}
        {phase.kind === "done" && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Typography variant="body1">
              {`Scored ${jobsLabel(phase.response.matches.length)}.`}
            </Typography>
            {phase.response.skipped.length > 0 && (
              <Typography variant="body2" color="text.secondary">
                {`${phase.response.skipped.length} skipped (could not be analyzed).`}
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              {phase.response.charge.free
                ? "This was your free match."
                : `Charged ${formatCurrency(phase.response.charge.costCents)}.`}
            </Typography>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {phase.kind === "done" ? (
          <Button variant="contained" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            {phase.kind === "error" && !phase.estimate ? (
              <Button variant="contained" onClick={() => void loadEstimate()}>
                Try again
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
        )}
      </DialogActions>
    </Dialog>
  );
}
