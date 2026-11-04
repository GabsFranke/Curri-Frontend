"use client";

import type { RefObject } from "react";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import InlineConfirm from "@/components/ui/InlineConfirm";
import { usePhotoActions } from "@/hooks/usePhotoActions";
import { usePhotoPicker } from "@/hooks/usePhotoPicker";

export interface PhotoRequiredConfirmProps {
  /** The Finalize and PDF button it opened under: focus goes back to it when this closes. */
  returnFocusRef: RefObject<HTMLElement | null>;
  /** Not now, or Escape. */
  onClose: () => void;
  /** The photo is stored: the caller closes this and finalizes again. */
  onUploaded: () => void;
}

/**
 * The server refused to finalize a CV on a photo template: it asks for the
 * photo in place, under the Finalize and PDF button. Add photo opens the file
 * picker; once the photo is stored, finalizing goes on by itself. A refused
 * photo says why inside the confirm, which stays open.
 */
export default function PhotoRequiredConfirm({ returnFocusRef, onClose, onUploaded }: PhotoRequiredConfirmProps) {
  const { upload, busy, error } = usePhotoActions();
  const { input, open } = usePhotoPicker((file) => {
    void upload(file).then((failure) => {
      if (failure === null) onUploaded();
    });
  });

  return (
    <InlineConfirm
      label="Photo needed"
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      actions={
        <>
          <Button size="small" variant="contained" onClick={open} disabled={busy}>
            Add photo
          </Button>
          <Button size="small" variant="text" color="inherit" onClick={onClose} disabled={busy}>
            Not now
          </Button>
        </>
      }
    >
      {input}
      <Typography variant="body2">This template has a photo spot, so it needs your photo before it can export.</Typography>
      {busy && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Uploading photo...
        </Typography>
      )}
      {error && (
        <Typography variant="body2" sx={{ color: "error.text" }}>
          {error}
        </Typography>
      )}
    </InlineConfirm>
  );
}
