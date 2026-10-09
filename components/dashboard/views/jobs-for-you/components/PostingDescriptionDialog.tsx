"use client";

import React, { useId, useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import FullDescriptionField, { fullDescriptionError } from "./FullDescriptionField";

export interface PostingDescriptionDialogProps {
  open: boolean;
  /** E.g. "Add the full description" or "Edit the full description". */
  title: string;
  /** Text the field starts with (the saved description when editing). */
  initialText?: string;
  /** Saves the text; rejects with the API error, which the dialog shows. */
  onSave: (text: string) => Promise<void>;
  onClose: () => void;
}

interface ContentProps extends Omit<PostingDescriptionDialogProps, "open"> {
  titleId: string;
  onBusyChange: (busy: boolean) => void;
}

function DialogBody({ title, initialText = "", onSave, onClose, titleId, onBusyChange }: ContentProps) {
  const [text, setText] = useState(initialText);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const error = fullDescriptionError(text);
    setFieldError(error);
    if (error || !text.trim()) return;
    setSaving(true);
    onBusyChange(true);
    setSaveError(null);
    try {
      await onSave(text);
      onClose();
    } catch (err) {
      setSaveError(getJobsErrorMessage(err, "Could not save the description. Please try again."));
    } finally {
      setSaving(false);
      onBusyChange(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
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
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={saving || !text.trim()}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          Save
        </Button>
      </DialogActions>
    </form>
  );
}

/**
 * Dialog to paste (or edit) a job's full description, saved for the user
 * only. The field starts from `initialText` each time it opens; it stays
 * open with the error when saving fails.
 */
export default function PostingDescriptionDialog({ open, onClose, ...props }: PostingDescriptionDialogProps) {
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby={titleId}
    >
      {open && <DialogBody {...props} onClose={onClose} titleId={titleId} onBusyChange={setBusy} />}
    </Dialog>
  );
}
