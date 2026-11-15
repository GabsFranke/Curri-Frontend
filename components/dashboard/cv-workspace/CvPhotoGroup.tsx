"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import InlineConfirm from "@/components/ui/InlineConfirm";
import { InspectorGroup } from "@/components/ui/Inspector";
import PhotoFramer from "@/components/dashboard/profile/PhotoFramer";
import { DEFAULT_PHOTO_FOCUS, cvPhotoKey, getCvPhoto } from "@/lib/api/users";
import { usePhotoActions } from "@/hooks/usePhotoActions";
import { usePhotoPicker } from "@/hooks/usePhotoPicker";
import { usePhotoStore } from "@/store/photoStore";

export interface CvPhotoGroupProps {
  cvId: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  /** Called after a change of the photo or its framing is stored: the CV may have moved back to draft on the server. */
  onChanged?: () => Promise<unknown> | void;
}

/**
 * The Photo group of a CV's Design tab, for a template with a photo spot: the
 * framer with Replace photo, and Remove when the CV has its own photo (else it
 * follows the profile), or Add photo while there is none. It
 * reads the photo only while it is mounted, so a CV without a spot never does.
 * While the CV is exported its controls are off: the PDF is made from the photo
 * as it was.
 */
export default function CvPhotoGroup({ cvId, open, onToggle, onChanged }: CvPhotoGroupProps) {
  const t = useTranslations("cv.cvPhotoGroup");
  const { data, error: loadError, mutate: reload } = useSWR(cvPhotoKey(cvId), () => getCvPhoto(cvId));
  const { upload, remove, frame, busy: changing, error } = usePhotoActions(cvId);
  const exporting = usePhotoStore((state) => state.photoExporting);
  const busy = changing || exporting;
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const removeButtonRef = useRef<HTMLButtonElement>(null);

  const changed = async (change: Promise<string | null>) => {
    const failure = await change;
    if (failure === null) await onChanged?.();
    return failure;
  };
  const { input, open: pickFile } = usePhotoPicker((file) => void changed(upload(file)));

  return (
    <InspectorGroup title={t("title")} open={open} onToggle={onToggle}>
      {input}
      {!data && loadError && (
        <>
          <Typography role="alert" variant="body2" sx={{ color: "error.text" }}>
            {t("loadFailed")}
          </Typography>
          <Box>
            <Button size="small" variant="outlined" onClick={() => void reload()}>
              {t("tryAgain")}
            </Button>
          </Box>
        </>
      )}
      {data && (
        <>
          {data.original && (
            <>
              <PhotoFramer
                original={data.original}
                focus={data.focus ?? DEFAULT_PHOTO_FOCUS}
                onChange={(focus) => changed(frame(focus))}
                disabled={exporting}
              />
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {data.own ? t("own") : t("fromProfile")}
              </Typography>
            </>
          )}
          {!data.original && (
            <>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("empty")}
              </Typography>
              <Box>
                <Button size="small" variant="outlined" onClick={pickFile} disabled={busy}>
                  {t("addPhoto")}
                </Button>
              </Box>
            </>
          )}
          {error && (
            <Typography role="alert" variant="body2" sx={{ color: "error.text" }}>
              {error}
            </Typography>
          )}
          {data.original && (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              <Button size="small" variant="outlined" onClick={pickFile} disabled={busy}>
                {t("replace")}
              </Button>
              {data.own && (
                <Button
                  ref={removeButtonRef}
                  size="small"
                  variant="text"
                  color="inherit"
                  onClick={() => setConfirmingRemove(true)}
                  disabled={busy}
                >
                  {t("remove")}
                </Button>
              )}
            </Box>
          )}
          {data.original && data.own && confirmingRemove && (
            <InlineConfirm
              label={t("confirmLabel")}
              tone="error"
              onClose={() => setConfirmingRemove(false)}
              returnFocusRef={removeButtonRef}
              actions={
                <>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    disabled={busy}
                    onClick={() => {
                      setConfirmingRemove(false);
                      void changed(remove());
                    }}
                  >
                    {t("remove")}
                  </Button>
                  <Button size="small" variant="text" color="inherit" onClick={() => setConfirmingRemove(false)}>
                    {t("keep")}
                  </Button>
                </>
              }
            >
              <Typography variant="body2">
                {t("confirmText")}
              </Typography>
            </InlineConfirm>
          )}
        </>
      )}
    </InspectorGroup>
  );
}
