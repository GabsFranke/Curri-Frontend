"use client";

import React, { useId, useState } from "react";
import { Button, MenuItem, TextField } from "@mui/material";
import JobsDialog, { useDialogMount } from "@/components/jobs/JobsDialog";
import type { Application, CreateApplicationRequest } from "@/lib/api/applications";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import ApplicationForm from "../cv-management/ApplicationForm";
import { JOBS_SELECT_MENU_PROPS, getCvLabel } from "../views/jobs-for-you/components/TailorCvDialog";
import { useSnackbar } from "@/hooks/useSnackbar";

/** The "Sent with" select's value for no CV. */
const NO_CV = "";

export interface AddApplicationDialogProps {
  open: boolean;
  onClose: () => void;
  /** The user's CVs, for "Sent with". */
  cvs: readonly CvMetadata[] | undefined;
  /** "Sent with" starts on this CV (the page's CV filter), else on No CV. */
  defaultCvId: string | null;
  /** Saves it (`POST /applications`); rejects when it could not. */
  onCreate: (request: CreateApplicationRequest) => Promise<Application>;
}

function AddApplicationContent({
  cvs,
  defaultCvId,
  onCreate,
  onClose,
  formId,
  onBusyChange,
}: Omit<AddApplicationDialogProps, "open"> & { formId: string; onBusyChange: (busy: boolean) => void }) {
  const { showSnackbar } = useSnackbar();
  const [cvId, setCvId] = useState(defaultCvId ?? NO_CV);
  const defaultCv = defaultCvId ? cvs?.find((cv) => cv.id === defaultCvId) : undefined;

  const handleSubmit = async (data: CreateApplicationRequest) => {
    onBusyChange(true);
    try {
      await onCreate({ ...data, ...(cvId ? { cv_id: cvId } : {}) });
      showSnackbar(`Added ${data.company_name}`, "success");
      onClose();
    } catch {
      showSnackbar("Could not add the application. Please try again.", "error");
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <ApplicationForm
      id={formId}
      onSubmit={(data) => void handleSubmit(data)}
      // Sent with the filtered CV: its job fills the form, as it did on the CV's own page.
      initialData={{
        company_name: defaultCv?.company_name,
        job_title: defaultCv?.job_title,
        application_url: defaultCv?.job_post_url,
      }}
    >
      <TextField
        select
        fullWidth
        label="Sent with"
        value={cvId}
        onChange={(event) => setCvId(event.target.value)}
        helperText="The CV you applied with, if any"
        // "No CV" is a choice of its own: it shows, under the label.
        slotProps={{ select: { displayEmpty: true, MenuProps: JOBS_SELECT_MENU_PROPS }, inputLabel: { shrink: true } }}
      >
        <MenuItem value={NO_CV}>No CV</MenuItem>
        {(cvs ?? []).map((cv) => (
          <MenuItem key={cv.id} value={cv.id}>
            {getCvLabel(cv)}
          </MenuItem>
        ))}
      </TextField>
    </ApplicationForm>
  );
}

/**
 * AddApplicationDialog Component
 *
 * "Add application": the application's fields (`ApplicationForm`) and the CV
 * it was sent with ("Sent with": No CV or one of the user's CVs; the page's
 * CV filter picks it at first). Saved through `POST /applications`; on
 * success the dialog closes and a snackbar names the company, on failure it
 * stays open and says so. Each opening starts from an empty form.
 */
export default function AddApplicationDialog({ open, onClose, ...rest }: AddApplicationDialogProps) {
  const formId = useId();
  const [busy, setBusy] = useState(false);
  const { mounted, onExited, session } = useDialogMount(open);

  return (
    <JobsDialog
      open={open}
      onClose={onClose}
      busy={busy}
      title="Add application"
      subtitle="A job you applied to, and how it is going."
      slotProps={{ transition: { onExited } }}
      actions={
        <>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="contained" disabled={busy}>
            {busy ? "Adding..." : "Add application"}
          </Button>
        </>
      }
    >
      {mounted && (
        <AddApplicationContent key={session} {...rest} onClose={onClose} formId={formId} onBusyChange={setBusy} />
      )}
    </JobsDialog>
  );
}
