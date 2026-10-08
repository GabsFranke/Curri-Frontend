"use client";

import React, { useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import type { FeedItem, JobState } from "@/types/jobs.types";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { createApplication } from "@/lib/api/cv";
import { markApplied } from "@/lib/api/jobs";
import { fetcherCvs } from "@/lib/swrFetchers";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import { useSnackbar } from "@/hooks/useSnackbar";
import { CV_LIST_KEY, getCvLabel, getPreferredCvId, isCvListKey } from "./TailorCvDialog";

/** `CvApplication.source` for applications recorded from Jobs For You. */
export const JOBS_FOR_YOU_APPLICATION_SOURCE = "jobs-for-you";

export interface ApplyDialogProps {
  open: boolean;
  item: FeedItem;
  onClose: () => void;
  /** Shortcut shown when the user has no CV to record the application on. */
  onRequestTailor?: () => void;
  /** Called once the server recorded `applied` (with the returned state). It must not call `markApplied` again. */
  onApplied?: (item: FeedItem, state: JobState) => void;
}

interface ApplyDialogContentProps extends Omit<ApplyDialogProps, "open"> {
  busyRef: React.RefObject<boolean>;
}

function ApplyDialogContent({ item, onClose, onRequestTailor, onApplied, busyRef }: ApplyDialogContentProps) {
  const { job } = item;
  const { mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  const { data: cvs, error: cvsError, isLoading } = useSWR<CvMetadata[]>(CV_LIST_KEY, fetcherCvs);
  const [cvChoice, setCvChoice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Set once the CvApplication exists; a retry then only marks the job as
  // applied, so it never records a second application.
  const [tracked, setTracked] = useState(false);

  const cvList = cvs ?? [];
  const cvId = cvChoice ?? getPreferredCvId(cvs, item);
  const hasNoCvs = !isLoading && !cvsError && cvList.length === 0;

  const handleTrack = async () => {
    if ((!tracked && !cvId) || submitting) return;
    busyRef.current = true;
    setSubmitting(true);
    let step: "track" | "mark" = "track";
    try {
      if (!tracked) {
        await createApplication(cvId, {
          company_name: job.company || "Unknown company",
          job_title: job.title || undefined,
          application_date: new Date().toISOString(),
          status: "APPLIED",
          application_url: job.url,
          source: JOBS_FOR_YOU_APPLICATION_SOURCE,
          notes: "Applied via Jobs For You",
        });
        setTracked(true);
        void mutate(isCvListKey, undefined, { revalidate: true });
      }
      step = "mark";
      const { state } = await markApplied(item.postingId);
      onApplied?.(item, state);
      showSnackbar("Application tracked", "success");
      onClose();
    } catch (error) {
      const fallback =
        step === "track"
          ? "Could not track this application. Please try again."
          : "Could not mark this job as applied. Please try again.";
      showSnackbar(getJobsErrorMessage(error, fallback), "error");
    } finally {
      busyRef.current = false;
      setSubmitting(false);
    }
  };

  /** Records the applied state only (no CvApplication), e.g. without a CV or without tracking. */
  const handleMarkOnly = async () => {
    if (submitting) return;
    busyRef.current = true;
    setSubmitting(true);
    try {
      const { state } = await markApplied(item.postingId);
      onApplied?.(item, state);
      showSnackbar("Marked as applied", "success");
      onClose();
    } catch (error) {
      showSnackbar(getJobsErrorMessage(error, "Could not mark this job as applied. Please try again."), "error");
    } finally {
      busyRef.current = false;
      setSubmitting(false);
    }
  };

  const handleTailor = () => {
    onClose();
    onRequestTailor?.();
  };

  return (
    <>
      <DialogTitle id="apply-dialog-title">Track this application?</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          The posting for {job.company ? `${job.title} at ${job.company}` : job.title} opened in a new tab. Record the
          application on the CV you sent to follow it in your tracker, or just mark the job as applied.
        </Typography>

        {isLoading ? (
          <CircularProgress size={24} aria-label="Loading your CVs" sx={{ alignSelf: "center" }} />
        ) : cvsError ? (
          <Alert severity="error">Could not load your CVs. You can skip and track it later.</Alert>
        ) : hasNoCvs ? (
          <Alert severity="info">Create a tailored CV to track applications.</Alert>
        ) : (
          <TextField
            select
            fullWidth
            label="CV used"
            value={cvId}
            onChange={(event) => setCvChoice(event.target.value)}
            disabled={submitting || tracked}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="" disabled>
              Choose a CV
            </option>
            {cvList.map((cv) => (
              <option key={cv.id} value={cv.id}>
                {getCvLabel(cv)}
              </option>
            ))}
          </TextField>
        )}

        {tracked && (
          <Alert severity="info">
            The application is recorded on your CV. Retry to mark this job as applied.
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>
          Skip
        </Button>
        {!tracked && (
          <Button onClick={handleMarkOnly} disabled={submitting}>
            Mark as applied
          </Button>
        )}
        {hasNoCvs ? (
          onRequestTailor && (
            <Button variant="contained" onClick={handleTailor}>
              Tailor CV
            </Button>
          )
        ) : (
          <Button
            variant="contained"
            onClick={handleTrack}
            disabled={tracked ? submitting : !cvId || submitting || isLoading || Boolean(cvsError)}
            startIcon={submitting ? <CircularProgress size={18} color="inherit" /> : undefined}
          >
            {tracked ? "Mark as applied" : "Track application"}
          </Button>
        )}
      </DialogActions>
    </>
  );
}

/**
 * Shown after the posting opens: records a `CvApplication` (status APPLIED,
 * source `jobs-for-you`) on the chosen CV, then marks the job as applied.
 * "Mark as applied" records only the job's applied state (no CV needed), and
 * "Skip" records nothing. It never records an application without a CV,
 * since the endpoint is per CV.
 */
export default function ApplyDialog({ open, item, onClose, onRequestTailor, onApplied }: ApplyDialogProps) {
  const busyRef = useRef(false);
  const handleDialogClose = () => {
    if (!busyRef.current) onClose();
  };

  return (
    <Dialog open={open} onClose={handleDialogClose} fullWidth maxWidth="xs" aria-labelledby="apply-dialog-title">
      {open && (
        <ApplyDialogContent
          item={item}
          onClose={onClose}
          onRequestTailor={onRequestTailor}
          onApplied={onApplied}
          busyRef={busyRef}
        />
      )}
    </Dialog>
  );
}
