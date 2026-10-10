"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { Box, Button, CircularProgress, IconButton, Link, MenuItem, TextField, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CloseIcon from "@mui/icons-material/Close";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { createApplication } from "@/lib/api/cv";
import { markApplied } from "@/lib/api/jobs";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import { fetcherCvs } from "@/lib/swrFetchers";
import type { FeedItem, JobState } from "@/types/jobs.types";
import TailorCvDialog, {
  CV_LIST_KEY,
  JOBS_SELECT_MENU_PROPS,
  getCvLabel,
  getPreferredCvId,
  isCvListKey,
} from "./TailorCvDialog";

/** `CvApplication.source` for applications recorded from Jobs For You. */
export const JOBS_FOR_YOU_APPLICATION_SOURCE = "jobs-for-you";

/** How long "Marked as applied" shows before the panel closes. */
export const APPLIED_NOTICE_MS = 1500;

export interface ApplyPanelProps {
  item: FeedItem;
  /** "overlay": compact, over the job card (`JobCard` `overlay`); "inline": full width at the top of the drawer. */
  variant?: "overlay" | "inline";
  /** Not yet, the close button, Escape, and the end of "Marked as applied". */
  onClose: () => void;
  /** Called once the server recorded `applied` (with the returned state). It must not call `markApplied` again. */
  onApplied?: (item: FeedItem, state: JobState) => void;
}

const TRACK_FAILED = "Could not track this application. Please try again.";
const MARK_FAILED = "Could not mark this job as applied. Please try again.";

/**
 * "Did you apply?", shown after Apply opened the posting, instead of a
 * dialog. "Yes, I applied" records a `CvApplication` (status APPLIED, source
 * `jobs-for-you`) on the CV chosen under "Sent with" (preselected with
 * `getPreferredCvId`), then marks the job as applied; with "No CV" it only
 * marks the job. When marking fails after the application was recorded, a
 * retry only marks the job, so it never records a second application.
 * Errors show inline; success shows "Marked as applied" for a moment, then
 * the panel closes. Without CVs it offers "Tailor a CV for this job".
 *
 * Not modal: focus moves into the panel when it opens and Tab goes through
 * its controls; Escape, "Not yet" and the close button close it (the caller
 * returns focus to Apply).
 */
export default function ApplyPanel({ item, variant = "overlay", onClose, onApplied }: ApplyPanelProps) {
  const { job } = item;
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  /** Set by any close, so the end of "Marked as applied" does not close the panel a second time. */
  const closedRef = useRef(false);
  const { mutate } = useSWRConfig();
  const { data: cvs, error: cvsError, isLoading } = useSWR<CvMetadata[]>(CV_LIST_KEY, fetcherCvs);
  const [cvChoice, setCvChoice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Set once the CvApplication exists; a retry then only marks the job as
  // applied, so it never records a second application.
  const [tracked, setTracked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const [tailorOpen, setTailorOpen] = useState(false);

  const cvList = cvs ?? [];
  const hasNoCvs = !isLoading && !cvsError && cvList.length === 0;
  // "" is "No CV": only the job's applied state is recorded.
  const cvId = cvChoice ?? getPreferredCvId(cvs, item);

  // Focus starts in the panel, so Tab goes through its controls, and stays
  // there while "Marked as applied" shows (the button that had it is gone).
  useEffect(() => {
    const root = rootRef.current;
    const active = document.activeElement;
    if (!applied || !active || active === document.body || root?.contains(active)) root?.focus();
  }, [applied]);

  // "Marked as applied" shows for a moment, then the panel closes; when it
  // goes away earlier (the job left the list), it is closed all the same.
  useEffect(() => {
    if (!applied) return;
    const closeOnce = () => {
      if (closedRef.current) return;
      closedRef.current = true;
      onCloseRef.current();
    };
    const timer = window.setTimeout(closeOnce, APPLIED_NOTICE_MS);
    return () => {
      window.clearTimeout(timer);
      closeOnce();
    };
  }, [applied]);

  const close = () => {
    closedRef.current = true;
    onClose();
  };

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    let step: "track" | "mark" = "track";
    try {
      if (cvId && !tracked) {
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
        // Revalidate in place: other open panels keep their CV list meanwhile.
        void mutate(isCvListKey);
      }
      step = "mark";
      const { state } = await markApplied(item.postingId);
      onApplied?.(item, state);
      setApplied(true);
    } catch (err) {
      setError(getJobsErrorMessage(err, step === "track" ? TRACK_FAILED : MARK_FAILED));
    } finally {
      setSubmitting(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape") return;
    // Escape closes the panel only, never the drawer around it (also while the request runs).
    event.stopPropagation();
    if (!submitting) close();
  };

  return (
    <Box
      ref={rootRef}
      role="group"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      sx={[
        { outline: "none", borderRadius: 2, border: 1 },
        variant === "overlay"
          ? { width: "100%", maxWidth: 360, p: 2, bgcolor: "background.paper", borderColor: "divider", boxShadow: 8 }
          : (theme) => ({
              p: { xs: 2, sm: 2.5 },
              borderColor: alpha(theme.palette.primary.main, 0.4),
              bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.1 : 0.05),
              // Clear of the sticky action bar when focus scrolls the drawer to the panel.
              scrollMarginTop: { xs: 120, sm: 72 },
            }),
      ]}
    >
      {!applied && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography id={titleId} variant="subtitle1" component="p" sx={{ fontWeight: 600, lineHeight: 1.4 }}>
                Did you apply?
              </Typography>
              <Typography variant="body2" color="text.secondary" noWrap title={job.title}>
                {job.title}
              </Typography>
            </Box>
            <IconButton size="small" aria-label="Close" onClick={close} disabled={submitting} sx={{ mt: -0.5, mr: -0.75 }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>

          {isLoading ? (
            <Typography variant="caption" color="text.secondary" component="p">
              Loading your CVs...
            </Typography>
          ) : cvsError ? (
            <Typography variant="caption" color="text.secondary" component="p">
              Could not load your CVs. You can still mark the job as applied.
            </Typography>
          ) : hasNoCvs ? (
            <Link
              component="button"
              type="button"
              variant="body2"
              onClick={() => setTailorOpen(true)}
              sx={{ alignSelf: "flex-start" }}
            >
              Tailor a CV for this job
            </Link>
          ) : (
            <TextField
              select
              size="small"
              fullWidth
              label="Sent with"
              value={cvId}
              onChange={(event) => setCvChoice(event.target.value)}
              disabled={submitting || tracked}
              slotProps={{
                inputLabel: { shrink: true },
                select: { displayEmpty: true, MenuProps: JOBS_SELECT_MENU_PROPS },
              }}
            >
              <MenuItem value="">No CV</MenuItem>
              {cvList.map((cv) => (
                <MenuItem key={cv.id} value={cv.id}>
                  {getCvLabel(cv)}
                </MenuItem>
              ))}
            </TextField>
          )}

          {error && (
            <Typography role="alert" variant="caption" color="error" component="p">
              {error}
            </Typography>
          )}
          {error && tracked && (
            <Typography variant="caption" color="text.secondary" component="p">
              The application is recorded on your CV. Retry to mark this job as applied.
            </Typography>
          )}

          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
            <Button
              size="small"
              variant="contained"
              onClick={() => void handleConfirm()}
              disabled={submitting || isLoading}
              startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              Yes, I applied
            </Button>
            <Button size="small" onClick={close} disabled={submitting}>
              Not yet
            </Button>
          </Box>
        </Box>
      )}

      {/* Mounted from the start, so the confirmation is announced. */}
      <Box role="status" sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1 }}>
        {applied && (
          <>
            <CheckCircleOutlineIcon color="success" aria-hidden />
            <Typography variant="subtitle1" component="span" sx={{ fontWeight: 600 }}>
              Marked as applied
            </Typography>
          </>
        )}
      </Box>

      <TailorCvDialog
        open={tailorOpen}
        item={item}
        forceNew={item.state.tailoredCvId !== null}
        onClose={() => setTailorOpen(false)}
      />
    </Box>
  );
}
