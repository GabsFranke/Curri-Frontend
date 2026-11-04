"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import { alpha } from "@mui/material/styles";
import { usePhotoPicker } from "@/hooks/usePhotoPicker";
import { keepFocus, pillButtonSx, pillSx } from "./toolbarPill";

/** Space kept between the pill and the canvas's right edge, in px. */
const EDGE_GAP = 8;

export interface PhotoToolbarProps {
  /** Where the photo starts, in px from the canvas's top left. */
  top: number;
  left: number;
  /** The page holds the user's photo: Replace and Remove instead of Add. */
  hasPhoto: boolean;
  /** Stores the chosen file. The toolbar shows progress until it settles; a failure is the caller's to show. */
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
  onClose: () => void;
}

/**
 * The ink pill over the photo spot of the CV page, like the line toolbar:
 * Add photo, or Replace photo and Remove. Add and Replace open the system
 * file picker at once. It closes on Escape, on a click outside it and when
 * the action is done; while the photo is on its way it shows the progress.
 */
export default function PhotoToolbar({ top, left, hasPhoto, onUpload, onRemove, onClose }: PhotoToolbarProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [working, setWorking] = useState<string | null>(null);
  const workingRef = useRef(false);

  const finish = async (label: string, action: () => Promise<void>) => {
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
  }, [left, hasPhoto, working]);

  const { input, open } = usePhotoPicker((file) => void finish("Uploading photo...", () => onUpload(file)));

  // Escape and a click outside close it; neither does while the photo is on its way.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !workingRef.current) onClose();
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

  return (
    <Box ref={rootRef} role="toolbar" aria-label="Photo" aria-busy={working !== null} sx={(theme) => ({ ...pillSx(theme, top, left - overflow), width: "max-content", flexWrap: "nowrap" })}>
      {input}
      <Button
        size="small"
        variant="text"
        color="inherit"
        autoFocus
        disabled={working !== null}
        startIcon={<PhotoCameraOutlinedIcon fontSize="inherit" />}
        onMouseDown={keepFocus}
        onClick={open}
        sx={(theme) => ({ ...pillButtonSx(theme), "&.Mui-disabled": { color: alpha(theme.palette.common.white, 0.48) } })}
      >
        {hasPhoto ? "Replace photo" : "Add photo"}
      </Button>
      {hasPhoto && (
        <Button
          size="small"
          variant="text"
          color="inherit"
          disabled={working !== null}
          startIcon={<DeleteOutlineIcon fontSize="inherit" />}
          onMouseDown={keepFocus}
          onClick={() => void finish("Removing photo...", onRemove)}
          sx={(theme) => ({ ...pillButtonSx(theme), "&.Mui-disabled": { color: alpha(theme.palette.common.white, 0.48) } })}
        >
          Remove
        </Button>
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
