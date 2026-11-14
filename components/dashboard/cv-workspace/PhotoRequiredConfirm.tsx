"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, type RefObject } from "react";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import InlineConfirm from "@/components/ui/InlineConfirm";
import { usePhotoActions } from "@/hooks/usePhotoActions";
import { usePhotoPicker } from "@/hooks/usePhotoPicker";

export interface PhotoRequiredConfirmProps {
  /** The CV being finalized: the photo is stored as its own. */
  cvId: string;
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
export default function PhotoRequiredConfirm({ cvId, returnFocusRef, onClose, onUploaded }: PhotoRequiredConfirmProps) {
  const t = useTranslations("cv.photoRequired");
  const { upload, busy, error } = usePhotoActions(cvId);
  const addRef = useRef<HTMLButtonElement>(null);
  // Set by Not now or Escape only (not by unmounting): a dismissed confirm must not export when the upload ends.
  const dismissedRef = useRef(false);
  const { input, open } = usePhotoPicker((file) => {
    void upload(file).then((failure) => {
      if (failure === null && !dismissedRef.current) onUploaded();
    });
  });
  const dismiss = () => {
    dismissedRef.current = true;
    onClose();
  };

  // Add photo is off during an upload, which drops the focus: a failure puts it back, so Escape works again.
  useEffect(() => {
    if (!busy && error) addRef.current?.focus();
  }, [busy, error]);

  return (
    <>
      {input}
      <InlineConfirm
        label={t("title")}
        onClose={dismiss}
        returnFocusRef={returnFocusRef}
        actions={
          <>
            <Button ref={addRef} size="small" variant="contained" onClick={open} disabled={busy}>
              {t("addPhoto")}
            </Button>
            <Button size="small" variant="text" color="inherit" onClick={dismiss} disabled={busy}>
              {t("notNow")}
            </Button>
          </>
        }
      >
        <Typography variant="body2">{t("message")}</Typography>
        {busy && (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("uploading")}
          </Typography>
        )}
        {error && (
          <Typography variant="body2" sx={{ color: "error.text" }}>
            {error}
          </Typography>
        )}
      </InlineConfirm>
    </>
  );
}
