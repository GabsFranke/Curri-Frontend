"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useSWRConfig } from "swr";
import { Box, Button, CircularProgress, IconButton, Link, MenuItem, TextField, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import CloseIcon from "@mui/icons-material/Close";
import { format } from "date-fns";
import { createApplication, updateApplication } from "@/lib/api/applications";
import { markApplied } from "@/lib/api/jobs";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import { isCvListKey, useCvList } from "@/hooks/useCvList";
import { APPLICATIONS_KEY } from "@/hooks/useApplications";
import { SAVED_JOBS_KEY } from "@/hooks/useSavedJobs";
import { useSnackbar } from "@/hooks/useSnackbar";
import { revalidateJobMarks } from "../hooks/useJobsFeed";
import type { FeedItem, JobState } from "@/types/jobs.types";
import { newCvPath } from "@/components/dashboard/cv-management/cvRoutes";
import { JOBS_SELECT_MENU_PROPS, getCvLabel, getPreferredCvId } from "./cvOptions";

/** How long "Marked as applied" shows before the panel closes. */
export const APPLIED_NOTICE_MS = 1500;

/** The panel's confirmation once the job is marked applied. */
export interface ApplyPanelProps {
  item: FeedItem;
  /** "overlay": compact, over the job card (`JobCard` `overlay`); "inline": full width at the top of the drawer. */
  variant?: "overlay" | "inline";
  /** Not yet, the close button, Escape, and the end of "Marked as applied". */
  onClose: () => void;
  /**
   * Called once the server recorded `applied`, with the state it returned (or
   * the item's, applied when the new application was made). It must not call
   * `markApplied` again.
   */
  onApplied?: (item: FeedItem, state: JobState) => void;
  /**
   * The CV this job's application was already recorded with ("" without
   * one), kept by the caller across closes and remounts: "Yes, I applied"
   * then only marks the job applied. The panel also remembers the one it
   * records itself. Null while none is recorded.
   */
  trackedCvId?: string | null;
  /** The application was recorded with this CV, "" without one (the caller keeps it as `trackedCvId`). */
  onTracked?: (cvId: string) => void;
  /** This panel's request made the job's application (it had none): its id, for the caller to delete when the answer is undone. */
  onCreated?: (applicationId: string) => void;
  /** Recording or marking failed, with the text the panel shows (the caller can say it when the panel is gone). */
  onError?: (message: string) => void;
  /** The job was already marked applied (e.g. from the drawer): the panel confirms instead of asking. */
  applied?: boolean;
  /**
   * A "Yes, I applied" of this job runs, here or in a panel that went away
   * (e.g. on the card while the drawer shows the job): the panel waits for
   * its result, with "Yes, I applied" and "Sent with" disabled.
   */
  pending?: boolean;
  /** This panel's request started (true) or ended (false); the caller keeps it as `pending`. */
  onPendingChange?: (pending: boolean) => void;
  /** Moves focus into the panel: set when Apply opened it, not when it shows again. */
  autoFocus?: boolean;
  /** Focus moved in (the caller clears `autoFocus`). */
  onAutoFocused?: () => void;
}

/**
 * "Did you apply?", shown after Apply opened the posting, instead of a
 * dialog. "Yes, I applied" records the job's application in Applications
 * (`POST /applications` with the posting: status APPLIED, applied today)
 * sent with the CV chosen under "Sent with" (preselected with
 * `getPreferredCvId`), or with none for "No CV", without CVs or when they
 * could not load. A new application marks the job applied on the server in
 * the same request. The server keeps one application per posting and
 * answers with the one it has: sent with another CV than the one chosen, it
 * is moved to that CV (with "No CV" it keeps its own), the panel keeps the
 * CV the server has, and it marks the job as applied. When that
 * move fails the application stays as it is, the job is still marked
 * applied and a snackbar says so. When marking fails after the application
 * was recorded, a retry only marks the job, the panel says where the
 * application is, and the feeds and the job's details load again (the job
 * is applied on the server). Errors show inline; success shows "Marked as
 * applied" for a moment, then the panel closes. Without CVs it offers
 * "Tailor a CV for this job", which opens the New CV page for the job.
 *
 * Not modal: with `autoFocus` focus moves into the panel and Tab goes
 * through its controls; Escape, "Not yet" and the close button close it (the
 * caller returns focus to Apply).
 */
export default function ApplyPanel({
  item,
  variant = "overlay",
  onClose,
  onApplied,
  trackedCvId = null,
  onTracked,
  onCreated,
  onError,
  applied: alreadyApplied = false,
  pending = false,
  onPendingChange,
  autoFocus = false,
  onAutoFocused,
}: ApplyPanelProps) {
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  const { job } = item;
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onAutoFocusedRef = useRef(onAutoFocused);
  onAutoFocusedRef.current = onAutoFocused;
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  const { data: cvs, error: cvsError, isLoading } = useCvList();
  const [cvChoice, setCvChoice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // The CV of the application recorded from this panel, until the caller passes it back.
  const [recordedCvId, setRecordedCvId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [appliedHere, setAppliedHere] = useState(false);

  // Once an application exists, a retry only marks the job applied: never a second application.
  const applied = alreadyApplied || appliedHere;
  // This panel's request, or another panel's for the same job.
  const busy = submitting || pending;
  const trackedOn = trackedCvId ?? recordedCvId;
  const tracked = trackedOn !== null;
  const cvList = cvs ?? [];
  const hasNoCvs = !isLoading && !cvsError && cvList.length === 0;
  // "" is "No CV": the application is recorded without one.
  const cvId = trackedOn ?? cvChoice ?? getPreferredCvId(cvs, item);
  /** A CV as the panel names it: by its name, "no CV" for "", "another CV" for one not listed. */
  const cvName = (id: string) => {
    if (!id) return t("applyPanel.noCv");
    const cv = cvList.find((listed) => listed.id === id);
    return cv ? getCvLabel(cv, t("cvOptions.untitledCv")) : t("applyPanel.anotherCv");
  };

  // Apply opened the panel: focus moves in, so Tab goes through its controls.
  useEffect(() => {
    if (!autoFocus) return;
    rootRef.current?.focus();
    onAutoFocusedRef.current?.();
  }, [autoFocus]);

  // Focus stays in the panel while "Marked as applied" shows (the button that had it is gone).
  useEffect(() => {
    const root = rootRef.current;
    const active = document.activeElement;
    if (applied && (!active || active === document.body || root?.contains(active))) root?.focus();
  }, [applied]);

  // "Marked as applied" shows for a moment, then the panel closes.
  useEffect(() => {
    if (!applied) return;
    const timer = window.setTimeout(() => onCloseRef.current(), APPLIED_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [applied]);

  const handleConfirm = async () => {
    if (busy) return;
    setSubmitting(true);
    onPendingChange?.(true);
    setError(null);
    let step: "track" | "mark" = "track";
    try {
      // The job's state once it is applied, when the server already said it.
      let appliedState: JobState | null = null;
      if (!tracked) {
        // The company, job title and URL come from the posting.
        const { application, created } = await createApplication({
          posting_id: item.postingId,
          // Today, as a calendar day: the board shows the day an application names.
          application_date: format(new Date(), "yyyy-MM-dd"),
          status: "APPLIED",
          ...(cvId ? { cv_id: cvId } : {}),
        });
        // Recorded: the lists load again, even when what follows fails. Revalidated in place:
        // other open panels keep their CV list.
        void mutate(APPLICATIONS_KEY);
        void mutate(SAVED_JOBS_KEY);
        let recordedCv = application.cv_metadata_id ?? "";
        if (cvId && recordedCv !== cvId) {
          // The posting's application was there already, sent with another CV: now with this one.
          try {
            const moved = await updateApplication(application.id, { cv_id: cvId });
            recordedCv = moved.cv_metadata_id ?? "";
            void mutate(APPLICATIONS_KEY);
          } catch {
            // It stays as the server has it; the job is still marked applied below.
            showSnackbar(
              t("applyPanel.switchFailed", { current: cvName(recordedCv), wanted: cvName(cvId) }),
              "warning"
            );
          }
        }
        if (cvId) void mutate(isCvListKey);
        setRecordedCvId(recordedCv);
        onTracked?.(recordedCv);
        // Made now, it marked the job applied in the same request (a first mark stays, as on the server).
        if (created) {
          onCreated?.(application.id);
          appliedState = { ...item.state, appliedAt: item.state.appliedAt ?? application.created_at };
        }
      }
      if (!appliedState) {
        step = "mark";
        appliedState = (await markApplied(item.postingId)).state;
      }
      onApplied?.(item, appliedState);
      setAppliedHere(true);
    } catch (err) {
      // The recorded application marked the job applied on the server: the feeds and its details
      // catch up (once marking succeeds, the caller writes the answer into them).
      if (step === "mark") revalidateJobMarks(mutate, [item.postingId]);
      const message = getJobsErrorMessage(err, step === "track" ? t("applyPanel.trackFailed") : t("applyPanel.markFailed"), text);
      setError(message);
      onError?.(message);
    } finally {
      setSubmitting(false);
      onPendingChange?.(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape") return;
    // Escape closes the panel only, never the drawer around it (also while the request runs).
    event.stopPropagation();
    if (!submitting) onClose();
  };

  return (
    <Box
      ref={rootRef}
      role="group"
      // The title goes with the question; the confirmation keeps the panel's name.
      aria-labelledby={applied ? undefined : titleId}
      aria-label={applied ? t("applyPanel.title") : undefined}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      sx={[
        { outline: "none", borderRadius: (theme) => `${theme.tokens.radius.lg}px`, border: 1 },
        variant === "overlay"
          ? { width: "100%", maxWidth: 360, p: 2, bgcolor: "background.paper", borderColor: "divider", boxShadow: (theme) => theme.tokens.shadow.lg }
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
                {t("applyPanel.title")}
              </Typography>
              <Typography variant="body2" noWrap title={job.title} sx={{ color: "text.secondary" }}>
                {job.title}
              </Typography>
            </Box>
            <IconButton size="small" aria-label={t("applyPanel.close")} onClick={onClose} disabled={submitting} sx={{ mt: -0.5, mr: -0.75 }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>

          {isLoading ? (
            <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
              {t("applyPanel.loadingCvs")}
            </Typography>
          ) : cvsError ? (
            <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
              {t("applyPanel.cvsFailed")}
            </Typography>
          ) : hasNoCvs ? (
            <Link
              component="button"
              type="button"
              variant="body2"
              onClick={() => router.push(newCvPath(item.postingId))}
              sx={{ alignSelf: "flex-start" }}
            >
              {t("applyPanel.tailorCv")}
            </Link>
          ) : (
            <TextField
              select
              size="small"
              fullWidth
              label={t("applyPanel.sentWith")}
              value={cvId}
              onChange={(event) => setCvChoice(event.target.value)}
              disabled={busy || tracked}
              slotProps={{
                inputLabel: { shrink: true },
                select: { displayEmpty: true, MenuProps: JOBS_SELECT_MENU_PROPS },
              }}
            >
              <MenuItem value="">{t("applyPanel.noCvOption")}</MenuItem>
              {cvList.map((cv) => (
                <MenuItem key={cv.id} value={cv.id}>
                  {getCvLabel(cv, t("cvOptions.untitledCv"))}
                </MenuItem>
              ))}
            </TextField>
          )}

          {error && (
            <Typography role="alert" variant="caption" color="error" component="p">
              {error}
            </Typography>
          )}
          {tracked && (
            <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
              {t("applyPanel.tracked")}
            </Typography>
          )}

          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
            <Button
              size="small"
              variant="contained"
              onClick={() => void handleConfirm()}
              disabled={busy || isLoading}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {t("applyPanel.confirm")}
            </Button>
            <Button size="small" onClick={onClose} disabled={submitting}>
              {t("applyPanel.notYet")}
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
              {t("applyPanel.markedApplied")}
            </Typography>
          </>
        )}
      </Box>
    </Box>
  );
}
