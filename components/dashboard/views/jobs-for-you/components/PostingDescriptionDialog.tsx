"use client";

import React, { useRef, useState } from "react";
import { Alert, Button, CircularProgress } from "@mui/material";
import JobsDialog, { useDialogMount } from "@/components/jobs/JobsDialog";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import FullDescriptionField, { SAVE_DESCRIPTION_FAILED, fullDescriptionError } from "./FullDescriptionField";

export interface PostingDescriptionDialogProps {
  open: boolean;
  /** E.g. "Add the full description" or "Edit the full description". */
  title: string;
  /** Text the field starts with (the saved description when editing). */
  initialText?: string;
  /** The submit button, e.g. "Save and score" when saving also scores the job. "Save" by default. */
  submitLabel?: string;
  /** Saves the text; rejects with the API error, which the dialog shows. */
  onSave: (text: string) => Promise<void>;
  onClose: () => void;
}

interface ContentProps extends PostingDescriptionDialogProps {
  /** The close transition ended: the content can go. */
  onExited: () => void;
}

function DialogBody({ open, title, initialText = "", submitLabel = "Save", onSave, onClose, onExited }: ContentProps) {
  const [text, setText] = useState(initialText);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // The caller may clear the title once closed: the closing dialog keeps it.
  const titleRef = useRef(title);
  if (title) titleRef.current = title;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const error = fullDescriptionError(text);
    setFieldError(error);
    if (error || !text.trim()) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(text);
      onClose();
    } catch (err) {
      setSaveError(getJobsErrorMessage(err, SAVE_DESCRIPTION_FAILED));
    } finally {
      setSaving(false);
    }
  };

  return (
    <JobsDialog
      open={open}
      onClose={onClose}
      busy={saving}
      maxWidth="md"
      title={titleRef.current}
      onSubmit={handleSubmit}
      slotProps={{ transition: { onExited } }}
      actions={
        <>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={saving || !text.trim()}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <FullDescriptionField
        value={text}
        onChange={(value) => {
          setText(value);
          setFieldError(null);
        }}
        error={fieldError}
        disabled={saving}
        autoFocus
      />
      {saveError && <Alert severity="error">{saveError}</Alert>}
    </JobsDialog>
  );
}

/**
 * Dialog to paste (or edit) a job's full description, saved for the user
 * only. The field starts from `initialText` each time it opens; it stays
 * open with the error when saving fails, and cannot be closed while saving.
 */
export default function PostingDescriptionDialog(props: PostingDescriptionDialogProps) {
  const { mounted, onExited, session } = useDialogMount(props.open);
  return mounted ? <DialogBody key={session} {...props} onExited={onExited} /> : null;
}
