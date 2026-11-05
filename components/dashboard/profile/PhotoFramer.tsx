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
/** The tall shape's width over its height; the oval is what a square and this shape both keep. */
const TALL_RATIO = 0.8;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number) => Number(value.toFixed(4));
const clampFocus = (focus: PhotoFocus): PhotoFocus => ({
  x: round(clamp(focus.x, MIN_POINT, MAX_POINT)),
  y: round(clamp(focus.y, MIN_POINT, MAX_POINT)),
  zoom: round(clamp(focus.zoom, MIN_ZOOM, MAX_ZOOM)),
});
const sameFocus = (a: PhotoFocus, b: PhotoFocus) => a.x === b.x && a.y === b.y && a.zoom === b.zoom;

/** A box in percent of the square frame. */
export interface FramerBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const roundBox = (box: FramerBox): FramerBox => ({
  left: round(box.left),
  top: round(box.top),
  width: round(box.width),
  height: round(box.height),
});

/**
 * Where everything sits in the frame, in percent of the square frame. The photo
 * is fitted inside it and never moves. `kept` is the rectangle the server keeps
 * (min(x, 1 - x) / zoom of the image either side of the focus, per axis), and
 * `oval` is what every template shape keeps of it: the overlap of the square
 * shape and the tall one, centred on the focus.
 */
export function framerGeometry(naturalWidth: number, naturalHeight: number, focus: PhotoFocus) {
  const widthPercent = naturalWidth >= naturalHeight ? 100 : (naturalWidth / naturalHeight) * 100;
  const heightPercent = naturalHeight >= naturalWidth ? 100 : (naturalHeight / naturalWidth) * 100;
  const image: FramerBox = {
    left: (100 - widthPercent) / 2,
    top: (100 - heightPercent) / 2,
    width: widthPercent,
    height: heightPercent,
  };

  const halfX = Math.min(focus.x, 1 - focus.x) / focus.zoom;
  const halfY = Math.min(focus.y, 1 - focus.y) / focus.zoom;
  const kept: FramerBox = {
    left: image.left + (focus.x - halfX) * widthPercent,
    top: image.top + (focus.y - halfY) * heightPercent,
    width: 2 * halfX * widthPercent,
    height: 2 * halfY * heightPercent,
  };

  // The kept rectangle in image pixels decides the oval; a pixel is the same share of the frame on both axes.
  const keptWidth = 2 * halfX * naturalWidth;
  const keptHeight = 2 * halfY * naturalHeight;
  const square = Math.min(keptWidth, keptHeight);
  const tallWidth = Math.min(keptWidth, keptHeight * TALL_RATIO);
  const percentPerPixel = widthPercent / naturalWidth;
  const ovalWidth = Math.min(square, tallWidth) * percentPerPixel;
  const ovalHeight = Math.min(square, tallWidth / TALL_RATIO) * percentPerPixel;
  const oval: FramerBox = {
    left: image.left + focus.x * widthPercent - ovalWidth / 2,
    top: image.top + focus.y * heightPercent - ovalHeight / 2,
    width: ovalWidth,
    height: ovalHeight,
  };

  return { image: roundBox(image), kept: roundBox(kept), oval: roundBox(oval) };
}

export interface PhotoFramerProps {
  /** The whole stored photo as a data URI. */
  original: string;
  focus: PhotoFocus;
  /** The framing to store, 400 ms after the last change (a whole drag is one call). */
  onChange: (focus: PhotoFocus) => void;
}

/**
 * Chooses which part of the user's photo CV templates show. The frame shows the
 * whole photo, fitted and still. The part the server keeps is bright, the rest
 * dimmed, and an oval inside it marks what every template shape shows. Drag the
 * oval onto the face, or use the arrow keys (Shift for bigger steps), and set
 * the zoom with the slider or the plus and minus keys. Changes show at once and
 * reach `onChange` once they stop; a pending one is sent when this unmounts.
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

  const { image, kept, oval } = framerGeometry(size.width, size.height, local);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const frame = frameRef.current?.getBoundingClientRect().width || 1;
    drag.current = { px: event.clientX, py: event.clientY, x: localRef.current.x, y: localRef.current.y, frame, moved: false };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    // The oval follows the pointer: a pixel of drag is a share of the fitted photo's width or height.
    start.moved = true;
    show({
      ...localRef.current,
      x: start.x + (event.clientX - start.px) / ((start.frame * image.width) / 100),
      y: start.y + (event.clientY - start.py) / ((start.frame * image.height) / 100),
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
    // The arrow moves the oval the way it points.
    const moves: Record<string, PhotoFocus> = {
      ArrowLeft: { x: x - step, y, zoom },
      ArrowRight: { x: x + step, y, zoom },
      ArrowUp: { x, y: y - step, zoom },
      ArrowDown: { x, y: y + step, zoom },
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
        aria-label="Your photo. Drag the oval, or use the arrow keys, to move it. Plus and minus change the zoom."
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
            left: `${image.left}%`,
            top: `${image.top}%`,
            width: `${image.width}%`,
            height: `${image.height}%`,
          }}
        />
        {/* What the server keeps: the shadow dims everything outside it. */}
        <Box
          aria-hidden
          data-testid="photo-kept"
          sx={(theme) => ({
            position: "absolute",
            left: `${kept.left}%`,
            top: `${kept.top}%`,
            width: `${kept.width}%`,
            height: `${kept.height}%`,
            boxShadow: `0 0 0 999px ${alpha(theme.palette.background.default, 0.6)}`,
            pointerEvents: "none",
          })}
        />
        {/* What every template shape keeps of it. */}
        <Box
          aria-hidden
          data-testid="photo-oval"
          sx={{
            position: "absolute",
            left: `${oval.left}%`,
            top: `${oval.top}%`,
            width: `${oval.width}%`,
            height: `${oval.height}%`,
            border: 2,
            borderColor: "text.primary",
            borderRadius: "50%",
            pointerEvents: "none",
          }}
        />
      </Box>
      <SliderRow
        label="Zoom"
        value={Math.round(local.zoom * 100)}
        min={MIN_ZOOM * 100}
        max={MAX_ZOOM * 100}
        step={1}
        unit="%"
        onChange={(percent) => change({ ...localRef.current, zoom: percent / 100 })}
      />
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Drag the oval onto your face. What&apos;s inside it shows on every template.
      </Typography>
      <Box>
        <Button size="small" variant="text" color="inherit" onClick={() => change(DEFAULT_PHOTO_FOCUS)}>
          Reset
        </Button>
      </Box>
    </Box>
  );
}
