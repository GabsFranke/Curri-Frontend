"use client";

import { useId, useRef, useState } from "react";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import InlineConfirm from "@/components/ui/InlineConfirm";
import PhotoFramer from "./PhotoFramer";
import { DEFAULT_PHOTO_FOCUS, USER_PHOTO_KEY, getUserPhoto } from "@/lib/api/users";
import { usePhotoActions } from "@/hooks/usePhotoActions";
import { usePhotoPicker } from "@/hooks/usePhotoPicker";

/**
 * The user's photo, on the profile: the one new CVs start with, with Add photo,
 * or Replace and Remove. Its location and camera
 * details are removed on upload by the server. A refused photo says why here.
 * Adjust opens the framer under the row: which part of the photo shows.
 * Remove asks first: it keeps the CVs' own copies, or also clears them.
 */
export default function ProfilePhoto() {
  const titleId = useId();
  const { data } = useSWR(USER_PHOTO_KEY, getUserPhoto);
  const photo = data?.photo ?? null;
  const { upload, remove, frame, busy, error } = usePhotoActions();
  const { input, open } = usePhotoPicker((file) => void upload(file));
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const framerId = useId();
  const removeButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Box
      component="section"
      aria-labelledby={titleId}
      sx={(theme) => ({
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 2,
        px: 2,
        py: 1.75,
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.lg}px`,
        bgcolor: "background.paper",
      })}
    >
      <Box
        sx={(theme) => ({
          width: 72,
          height: 90,
          flexShrink: 0,
          overflow: "hidden",
          borderRadius: `${theme.tokens.radius.sm}px`,
          "& img, & svg": { display: "block", width: "100%", height: "100%" },
          "& img": { objectFit: "cover" },
        })}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- a data URI from the API
          <img src={photo} alt="Your photo" />
        ) : (
          <Box component="svg" viewBox="0 0 400 500" role="img" aria-label="No photo yet">
            <Box component="rect" width="400" height="500" sx={(theme) => ({ fill: theme.tokens.paper.line })} />
            <Box component="circle" cx="200" cy="190" r="85" sx={(theme) => ({ fill: theme.tokens.paper.muted })} />
            <Box
              component="path"
              d="M40 500 C40 380 110 320 200 320 C290 320 360 380 360 500 Z"
              sx={(theme) => ({ fill: theme.tokens.paper.muted })}
            />
          </Box>
        )}
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1, flex: "1 1 240px", minWidth: 0 }}>
        <Typography id={titleId} variant="subtitle2" component="h2">
          Photo
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          CVs without a photo of their own use this one, new CVs included. A CV with its own photo keeps it. Location and camera details are removed when you upload.
        </Typography>
        {error && (
          <Typography role="alert" variant="body2" sx={{ color: "error.text" }}>
            {error}
          </Typography>
        )}
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {input}
          {photo ? (
            <>
              <Button size="small" variant="outlined" onClick={open} disabled={busy}>
                Replace
              </Button>
              <Button
                size="small"
                variant="text"
                color="inherit"
                aria-expanded={adjusting}
                aria-controls={adjusting ? framerId : undefined}
                onClick={() => setAdjusting(!adjusting)}
              >
                Adjust
              </Button>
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
            </>
          ) : (
            <Button size="small" variant="outlined" onClick={open} disabled={busy}>
              Add photo
            </Button>
          )}
        </Box>
        {photo && adjusting && data?.original && (
          <Box id={framerId} sx={{ maxWidth: 320 }}>
            <PhotoFramer
              original={data.original}
              focus={data.focus ?? DEFAULT_PHOTO_FOCUS}
              onChange={frame}
            />
          </Box>
        )}
        {photo && confirmingRemove && (
          <InlineConfirm
            label="Remove your photo?"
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
                    void remove();
                  }}
                >
                  Remove
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  onClick={() => {
                    setConfirmingRemove(false);
                    void remove(true);
                  }}
                >
                  Also remove from all CVs
                </Button>
                <Button size="small" variant="text" color="inherit" onClick={() => setConfirmingRemove(false)}>
                  Keep
                </Button>
              </>
            }
          >
            <Typography variant="body2">
              Remove your photo? CVs that use it show the placeholder instead, and their finalized PDFs stay as they are. CVs with their own photo keep it. Also remove from all CVs removes those photos too, deletes the PDFs that show a photo and moves those CVs back to draft.
            </Typography>
          </InlineConfirm>
        )}
      </Box>
    </Box>
  );
}
