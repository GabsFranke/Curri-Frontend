"use client";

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
 */
export default function CvPhotoGroup({ cvId, open, onToggle, onChanged }: CvPhotoGroupProps) {
  const { data } = useSWR(cvPhotoKey(cvId), () => getCvPhoto(cvId));
  const { upload, remove, frame, busy, error } = usePhotoActions(cvId);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const removeButtonRef = useRef<HTMLButtonElement>(null);

  const changed = async (change: Promise<string | null>) => {
    if ((await change) === null) await onChanged?.();
  };
  const { input, open: pickFile } = usePhotoPicker((file) => void changed(upload(file)));

  return (
    <InspectorGroup title="Photo" open={open} onToggle={onToggle}>
      {input}
      {data && (
        <>
          {data.original && (
            <>
              <PhotoFramer
                original={data.original}
                focus={data.focus ?? DEFAULT_PHOTO_FOCUS}
                onChange={(focus) => void changed(frame(focus))}
              />
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                This photo is only for this CV.
              </Typography>
              {!data.own && (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  Using the photo from your profile.
                </Typography>
              )}
            </>
          )}
          {!data.original && (
            <>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Your photo fills the spot on this template. Location and camera details are removed when you upload.
              </Typography>
              <Box>
                <Button size="small" variant="outlined" onClick={pickFile} disabled={busy}>
                  Add photo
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
                Replace photo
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
                  Remove
                </Button>
              )}
            </Box>
          )}
          {data.original && data.own && confirmingRemove && (
            <InlineConfirm
              label="Remove this photo from this CV?"
              tone="error"
              onClose={() => setConfirmingRemove(false)}
              returnFocusRef={removeButtonRef}
              actions={
                <>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    onClick={() => {
                      setConfirmingRemove(false);
                      void changed(remove());
                    }}
                  >
                    Remove
                  </Button>
                  <Button size="small" variant="text" color="inherit" onClick={() => setConfirmingRemove(false)}>
                    Keep
                  </Button>
                </>
              }
            >
              <Typography variant="body2">
                Remove this photo from this CV? It shows your profile photo again, or the placeholder. If it was finalized, it goes back to draft and its PDF is deleted.
              </Typography>
            </InlineConfirm>
          )}
        </>
      )}
    </InspectorGroup>
  );
}
