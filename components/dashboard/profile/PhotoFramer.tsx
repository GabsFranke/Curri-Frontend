"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import SliderRow from "@/components/ui/SliderRow";
import { DEFAULT_PHOTO_FOCUS, type PhotoFocus } from "@/lib/api/users";

/** A drag or a key press sends one request this long after the last change. */
export const FRAME_SAVE_DELAY = 400;

const MIN_POINT = 0.05;
const MAX_POINT = 0.95;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number) => Number(value.toFixed(4));
const clampFocus = (focus: PhotoFocus): PhotoFocus => ({
  x: round(clamp(focus.x, MIN_POINT, MAX_POINT)),
  y: round(clamp(focus.y, MIN_POINT, MAX_POINT)),
  zoom: round(clamp(focus.zoom, MIN_ZOOM, MAX_ZOOM)),
});
const sameFocus = (a: PhotoFocus, b: PhotoFocus) => a.x === b.x && a.y === b.y && a.zoom === b.zoom;

export interface PhotoFramerProps {
  /** The whole stored photo as a data URI. */
  original: string;
  focus: PhotoFocus;
  /** The framing to store, 400 ms after the last change (a whole drag is one call). */
  onChange: (focus: PhotoFocus) => void;
}

/**
 * Chooses which part of the user's photo CV templates show. The frame shows
 * the whole photo with the chosen point in the middle, under an oval the face
 * should stay inside; drag the photo, or use the arrow keys (Shift for bigger
 * steps), and set the size with the slider or the plus and minus keys. Changes
 * show at once and reach `onChange` once they stop; a pending one is sent when
 * this unmounts.
 */
export default function PhotoFramer({ original, focus, onChange }: PhotoFramerProps) {
  const [local, setLocal] = useState<PhotoFocus>(focus);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const localRef = useRef(local);
  const frameRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef(false);
  const drag = useRef<{ px: number; py: number; x: number; y: number; frame: number; moved: boolean } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!pending.current) return;
    pending.current = false;
    onChangeRef.current(localRef.current);
  }, []);

  const show = (next: PhotoFocus) => {
    const clamped = clampFocus(next);
    localRef.current = clamped;
    setLocal(clamped);
    return clamped;
  };

  const save = () => {
    pending.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, FRAME_SAVE_DELAY);
  };

  const change = (next: PhotoFocus) => {
    if (sameFocus(clampFocus(next), localRef.current)) return;
    show(next);
    save();
  };

  // A pending change goes out when the framer goes away.
  useEffect(() => flush, [flush]);

  // A framing that arrives from outside (the other place that shows the framer, another tab) is followed while nothing here is moving.
  useEffect(() => {
    if (drag.current || pending.current) return;
    show(focus);
  }, [focus.x, focus.y, focus.zoom]); // eslint-disable-line react-hooks/exhaustive-deps -- show only sets state

  const { width: imageWidth, height: imageHeight } = size;
  const shortSide = Math.min(imageWidth, imageHeight);
  // Everything is in percent of the square frame, so the maths needs no measuring: scale = (frame / short side) * zoom.
  const widthPercent = (imageWidth / shortSide) * local.zoom * 100;
  const heightPercent = (imageHeight / shortSide) * local.zoom * 100;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const frame = frameRef.current?.getBoundingClientRect().width || 1;
    drag.current = { px: event.clientX, py: event.clientY, x: localRef.current.x, y: localRef.current.y, frame, moved: false };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    const scale = (start.frame / shortSide) * localRef.current.zoom;
    start.moved = true;
    show({
      ...localRef.current,
      x: start.x - (event.clientX - start.px) / (imageWidth * scale),
      y: start.y - (event.clientY - start.py) / (imageHeight * scale),
    });
  };

  const endDrag = () => {
    const start = drag.current;
    drag.current = null;
    if (start?.moved) save();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 0.05 : 0.01;
    const { x, y, zoom } = localRef.current;
    // The arrow moves the photo the way it points, so the chosen point moves the other way.
    const moves: Record<string, PhotoFocus> = {
      ArrowLeft: { x: x + step, y, zoom },
      ArrowRight: { x: x - step, y, zoom },
      ArrowUp: { x, y: y + step, zoom },
      ArrowDown: { x, y: y - step, zoom },
      "+": { x, y, zoom: zoom + 0.05 },
      "=": { x, y, zoom: zoom + 0.05 },
      "-": { x, y, zoom: zoom - 0.05 },
    };
    const next = moves[event.key];
    if (!next) return;
    event.preventDefault();
    change(next);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, minWidth: 0 }}>
      <Box
        ref={frameRef}
        tabIndex={0}
        role="group"
        aria-label="Your photo. Drag, or use the arrow keys, to move it. Plus and minus change the size."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        sx={(theme) => ({
          position: "relative",
          width: "100%",
          aspectRatio: "1",
          overflow: "hidden",
          bgcolor: "background.default",
          borderRadius: `${theme.tokens.radius.md}px`,
          cursor: "grab",
          "&:active": { cursor: "grabbing" },
          touchAction: "none",
          userSelect: "none",
          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        })}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a data URI from the API */}
        <img
          src={original}
          alt=""
          draggable={false}
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) setSize({ width: naturalWidth, height: naturalHeight });
          }}
          style={{
            position: "absolute",
            display: "block",
            maxWidth: "none",
            pointerEvents: "none",
            width: `${widthPercent}%`,
            height: `${heightPercent}%`,
            left: `${50 - local.x * widthPercent}%`,
            top: `${50 - local.y * heightPercent}%`,
          }}
        />
        <Box
          aria-hidden
          sx={(theme) => ({
            position: "absolute",
            left: "50%",
            top: "50%",
            width: "42%",
            aspectRatio: "4 / 5",
            transform: "translate(-50%, -50%)",
            border: 2,
            borderColor: "text.primary",
            borderRadius: "50% / 45%",
            boxShadow: `0 0 0 999px ${alpha(theme.palette.background.default, 0.6)}`,
            pointerEvents: "none",
          })}
        />
      </Box>
      <SliderRow
        label="Size"
        value={Math.round(local.zoom * 100)}
        min={MIN_ZOOM * 100}
        max={MAX_ZOOM * 100}
        step={1}
        unit="%"
        onChange={(percent) => change({ ...localRef.current, zoom: percent / 100 })}
      />
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Keep your face inside the oval, so every shape shows it.
      </Typography>
      <Box>
        <Button size="small" variant="text" color="inherit" onClick={() => change(DEFAULT_PHOTO_FOCUS)}>
          Reset
        </Button>
      </Box>
    </Box>
  );
}
