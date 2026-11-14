"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import CropOutlinedIcon from "@mui/icons-material/CropOutlined";
import { alpha, type Theme } from "@mui/material/styles";
import useSWR from "swr";
import { cvPhotoKey, getCvPhoto } from "@/lib/api/users";
import { usePhotoPicker } from "@/hooks/usePhotoPicker";
import { usePhotoStore } from "@/store/photoStore";
import { keepFocus, pillButtonSx, pillDangerButtonSx, pillQuestionSx, pillSx } from "./toolbarPill";

/** Space kept between the pill and the canvas's right edge, in px. */
const EDGE_GAP = 8;

export interface PhotoToolbarProps {
  /** The CV the page shows: Remove takes its own photo away, so the pill asks the server whether it has one. */
  cvId: string;
  /** Where the photo starts, in px from the canvas's top left. */
  top: number;
  left: number;
  /** The page holds a photo: Replace and Adjust instead of Add. Remove shows only when the CV has its own. */
  hasPhoto: boolean;
  /** Stores the chosen file. The toolbar shows progress until it settles; a failure is the caller's to show. */
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
  /** Opens the framing in the Design tab; the pill closes. Adjust shows only with a photo. */
  onAdjust: () => void;
  onClose: () => void;
  /** The page scrolled the photo out of view: the pill stays mounted (it keeps its state and listeners) but hidden. */
  offscreen?: boolean;
  /** Moves on with every click on the photo: the focus goes back to the pill's first button, so Escape works. */
  focusRequest?: number;
}

/**
 * The ink pill over the photo spot of the CV page, like the line toolbar:
 * Add photo, or Replace photo, Adjust and Remove. Add and Replace open the system
 * file picker at once; Remove asks first, inline, like the line toolbar's
 * Delete entry. It closes on Escape, on a click outside it and when the action
 * is done; while the photo is on its way it shows the progress.
 */
export default function PhotoToolbar({
  cvId,
  top,
  left,
  hasPhoto,
  onUpload,
  onRemove,
  onAdjust,
  onClose,
  offscreen = false,
  focusRequest = 0,
}: PhotoToolbarProps) {
  const t = useTranslations("cv.photoToolbar");
  const rootRef = useRef<HTMLDivElement>(null);
  // Read once the pill is open; Remove stays out until it is known.
  const { data: cvPhoto } = useSWR(cvPhotoKey(cvId), () => getCvPhoto(cvId));
  const canRemove = hasPhoto && cvPhoto?.own === true;
  const [working, setWorking] = useState<string | null>(null);
  // The PDF is being made from the photo as it is: nothing here changes it until the export ends.
  const exporting = usePhotoStore((state) => state.photoExporting);
  const locked = working !== null || exporting;
  const workingRef = useRef(false);
  const [confirming, setConfirming] = useState(false);
  const confirmingRef = useRef(false);
  const questionId = useId();
  // Where the focus goes on a click on the photo: the first button, or Keep while it asks.
  const entryRef = useRef<HTMLButtonElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  const ask = (asking: boolean) => {
    confirmingRef.current = asking;
    setConfirming(asking);
  };

  // The question opens on Keep; Keep or Escape puts the focus back on Remove.
  useEffect(() => {
    if (confirming) entryRef.current?.focus();
    else if (wasConfirming.current) removeRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  // A click on the photo while the pill is open focuses it again (it opens focused, too).
  useEffect(() => {
    entryRef.current?.focus();
  }, [focusRequest]);

  const finish = async (label: string, action: () => Promise<void>) => {
    ask(false);
    workingRef.current = true;
    setWorking(label);
    try {
      await action();
    } finally {
      workingRef.current = false;
      onClose();
    }
  };
  // A photo near the right edge: the pill stays on one row and moves left to fit.
  const [overflow, setOverflow] = useState(0);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const canvas = root?.offsetParent;
    if (!root || !canvas) return;
    setOverflow(Math.max(0, left + root.offsetWidth + EDGE_GAP - canvas.clientWidth));
  }, [left, hasPhoto, canRemove, working, confirming]);

  const { input, open } = usePhotoPicker((file) => {
    // A file picked in a dialog that was open when the export started.
    if (!usePhotoStore.getState().photoExporting) void finish(t("uploading"), () => onUpload(file));
  });

  // Escape and a click outside close it; neither does while the photo is on its way.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || workingRef.current) return;
      if (confirmingRef.current) ask(false);
      else onClose();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!workingRef.current && !rootRef.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [onClose]);

  const disabledSx = (theme: Theme) => ({ ...pillButtonSx(theme), "&.Mui-disabled": { color: alpha(theme.palette.common.white, 0.48) } });

  return (
    <Box
      ref={rootRef}
      role="toolbar"
      data-toolbar="photo"
      aria-label={t("ariaLabel")}
      aria-busy={working !== null}
      sx={(theme) => ({
        ...pillSx(theme, top, left - overflow),
        width: "max-content",
        flexWrap: "nowrap",
        visibility: offscreen ? "hidden" : "visible",
      })}
    >
      {input}
      {confirming ? (
        <Box role="group" aria-labelledby={questionId} sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
          <Box component="span" id={questionId} sx={pillQuestionSx}>
            {t("question")}
          </Box>
          <Button
            size="small"
            variant="text"
            color="inherit"
            onMouseDown={keepFocus}
            disabled={exporting}
            onClick={() => void finish(t("removing"), onRemove)}
            sx={pillDangerButtonSx}
          >
            {t("remove")}
          </Button>
          <Button
            ref={entryRef}
            size="small"
            variant="text"
            color="inherit"
            onMouseDown={keepFocus}
            onClick={() => ask(false)}
            sx={pillButtonSx}
          >
            {t("keep")}
          </Button>
        </Box>
      ) : (
        <>
          <Button
            ref={entryRef}
            size="small"
            variant="text"
            color="inherit"
            disabled={locked}
            startIcon={<PhotoCameraOutlinedIcon fontSize="inherit" />}
            onMouseDown={keepFocus}
            onClick={open}
            sx={disabledSx}
          >
            {hasPhoto ? t("replace") : t("add")}
          </Button>
          {hasPhoto && (
            <Button
              size="small"
              variant="text"
              color="inherit"
              disabled={locked}
              startIcon={<CropOutlinedIcon fontSize="inherit" />}
              onMouseDown={keepFocus}
              onClick={onAdjust}
              sx={disabledSx}
            >
              {t("adjust")}
            </Button>
          )}
          {canRemove && (
            <Button
              ref={removeRef}
              size="small"
              variant="text"
              color="inherit"
              disabled={locked}
              startIcon={<DeleteOutlineIcon fontSize="inherit" />}
              onMouseDown={keepFocus}
              onClick={() => ask(true)}
              sx={disabledSx}
            >
              {t("remove")}
            </Button>
          )}
        </>
      )}
      {working && (
        <Box
          role="status"
          sx={(theme) => ({
            display: "inline-flex",
            alignItems: "center",
            gap: 0.75,
            px: 1,
            color: alpha(theme.palette.common.white, 0.72),
            typography: "caption",
            whiteSpace: "nowrap",
          })}
        >
          <CircularProgress size={11} thickness={5} color="inherit" aria-hidden />
          {working}
        </Box>
      )}
    </Box>
  );
}
