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
import type { JobListing } from "@/types/jobs.types";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { createApplication } from "@/lib/api/cv";
import { fetcherCvs } from "@/lib/swrFetchers";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import { useSnackbar } from "@/hooks/useSnackbar";
import { CV_LIST_KEY, getCvLabel, getPreferredCvId, isCvListKey } from "./TailorCvDialog";

/** `CvApplication.source` for applications recorded from Jobs For You. */
export const JOBS_FOR_YOU_APPLICATION_SOURCE = "jobs-for-you";

export interface ApplyDialogProps {
  open: boolean;
  job: JobListing;
  onClose: () => void;
  /** Shortcut shown when the user has no CV to record the application on. */
  onRequestTailor?: () => void;
}

interface ApplyDialogContentProps extends Omit<ApplyDialogProps, "open"> {
  busyRef: React.RefObject<boolean>;
}

function ApplyDialogContent({ job, onClose, onRequestTailor, busyRef }: ApplyDialogContentProps) {
  const { mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  const { data: cvs, error: cvsError, isLoading } = useSWR<CvMetadata[]>(CV_LIST_KEY, fetcherCvs);
  const [cvChoice, setCvChoice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cvList = cvs ?? [];
  const cvId = cvChoice ?? getPreferredCvId(cvs, job);
  const hasNoCvs = !isLoading && !cvsError && cvList.length === 0;

  const handleTrack = async () => {
    if (!cvId || submitting) return;
    busyRef.current = true;
    setSubmitting(true);
    try {
      await createApplication(cvId, {
        company_name: job.company || "Unknown company",
        job_title: job.title || undefined,
        application_date: new Date().toISOString(),
        status: "APPLIED",
        application_url: job.url,
        source: JOBS_FOR_YOU_APPLICATION_SOURCE,
        notes: "Applied via Jobs For You",
      });
      showSnackbar("Application tracked", "success");
      void mutate(isCvListKey, undefined, { revalidate: true });
      onClose();
    } catch (error) {
      showSnackbar(getJobsErrorMessage(error, "Could not track this application. Please try again."), "error");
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
          application on the CV you sent to follow it in your tracker.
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
            disabled={submitting}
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
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>
          Skip
        </Button>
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
            disabled={!cvId || submitting || isLoading || Boolean(cvsError)}
            startIcon={submitting ? <CircularProgress size={18} color="inherit" /> : undefined}
          >
            Track application
          </Button>
        )}
      </DialogActions>
    </>
  );
}

/**
 * Shown after the posting opens: records a `CvApplication` (status APPLIED,
 * source `jobs-for-you`) on the chosen CV, or lets the user skip. It never
 * records an application without a CV, since the endpoint is per CV.
 */
export default function ApplyDialog({ open, job, onClose, onRequestTailor }: ApplyDialogProps) {
  const busyRef = useRef(false);
  const handleDialogClose = () => {
    if (!busyRef.current) onClose();
  };

  return (
    <Dialog open={open} onClose={handleDialogClose} fullWidth maxWidth="xs" aria-labelledby="apply-dialog-title">
      {open && (
        <ApplyDialogContent job={job} onClose={onClose} onRequestTailor={onRequestTailor} busyRef={busyRef} />
      )}
    </Dialog>
  );
}
