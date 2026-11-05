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

/** The CV photo is always this 4:5 canvas; the frame shows exactly it. */
export const CANVAS_WIDTH = 640;
export const CANVAS_HEIGHT = 800;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 3;
const FRAME_MAX_WIDTH = 280;
/** The centring guides fade out this long after the last change. */
const GUIDE_HIDE_DELAY = 800;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number) => Number(value.toFixed(4));
const clampFocus = (focus: PhotoFocus): PhotoFocus => ({
  x: round(clamp(focus.x, 0, 1)),
  y: round(clamp(focus.y, 0, 1)),
  zoom: round(clamp(focus.zoom, MIN_ZOOM, MAX_ZOOM)),
});
const sameFocus = (a: PhotoFocus, b: PhotoFocus) => a.x === b.x && a.y === b.y && a.zoom === b.zoom;

/**
 * Where the photo sits on the 640 by 800 canvas, in canvas px. `focus` is the
 * point of the photo at the canvas centre; zoom 1 means the photo just covers
 * the canvas. An axis the photo overfills stays covered, one it underfills
 * stays whole inside. The server uses the same formula.
 */
export function photoPlacement(width: number, height: number, focus: PhotoFocus) {
  const scale = Math.max(CANVAS_WIDTH / width, CANVAS_HEIGHT / height) * focus.zoom;
  const pw = width * scale;
  const ph = height * scale;
  const place = (at: number, size: number, canvas: number) => {
    const start = canvas / 2 - at * size;
    return size >= canvas ? clamp(start, canvas - size, 0) : clamp(start, 0, canvas - size);
  };
  return { left: place(focus.x, pw, CANVAS_WIDTH), top: place(focus.y, ph, CANVAS_HEIGHT), width: pw, height: ph };
}

export interface PhotoFramerProps {
  /** The whole stored photo as a data URI. */
  original: string;
  focus: PhotoFocus;
  /** The framing to store, 400 ms after the last change (a whole drag is one call). */
  onChange: (focus: PhotoFocus) => void;
}

/**
 * Places the user's photo in the 4:5 frame CV templates print. The frame is
 * fixed and shows exactly the result; the photo drags inside it and the zoom
 * goes below 100% to show more of it, the gaps filled by a blurred copy. Move
 * it with the arrow keys too (Shift for bigger steps) and zoom with the slider
 * or the plus and minus keys. Changes show at once and reach `onChange` once
 * they stop; a pending one is sent when this unmounts.
 */
export default function PhotoFramer({ original, focus, onChange }: PhotoFramerProps) {
  const [local, setLocal] = useState<PhotoFocus>(focus);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const localRef = useRef(local);
  const frameRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [guides, setGuides] = useState(false);
  const guideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef(false);
  const drag = useRef<{ px: number; py: number; moved: boolean } | null>(null);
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

  const holdGuides = () => {
    if (guideTimer.current) clearTimeout(guideTimer.current);
    guideTimer.current = null;
    setGuides(true);
  };

  const fadeGuides = () => {
    holdGuides();
    guideTimer.current = setTimeout(() => setGuides(false), GUIDE_HIDE_DELAY);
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

  /** The x and y the clamped position really gives, so a move back from an edge has no dead zone. */
  const settle = (next: PhotoFocus): PhotoFocus => {
    const clamped = clampFocus(next);
    if (!size) return clamped;
    const placed = photoPlacement(size.width, size.height, clamped);
    return {
      ...clamped,
      x: round(clamp((CANVAS_WIDTH / 2 - placed.left) / placed.width, 0, 1)),
      y: round(clamp((CANVAS_HEIGHT / 2 - placed.top) / placed.height, 0, 1)),
    };
  };

  // A pending change goes out when the framer goes away.
  useEffect(() => flush, [flush]);

  useEffect(
    () => () => {
      if (guideTimer.current) clearTimeout(guideTimer.current);
    },
    [],
  );

  // A framing that arrives from outside (the other place that shows the framer, another tab) is followed while nothing here is moving.
  useEffect(() => {
    if (drag.current || pending.current) return;
    show(focus);
  }, [focus.x, focus.y, focus.zoom]); // eslint-disable-line react-hooks/exhaustive-deps -- show only sets state

  const placed = size ? photoPlacement(size.width, size.height, local) : null;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { px: event.clientX, py: event.clientY, moved: false };
    holdGuides();
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || !size) return;
    // The photo follows the pointer: a pixel of drag is a share of the displayed photo's width or height.
    const frameWidth = frameRef.current?.getBoundingClientRect().width || 1;
    const current = settle(localRef.current);
    const at = photoPlacement(size.width, size.height, current);
    const shownWidth = (frameWidth * at.width) / CANVAS_WIDTH;
    const shownHeight = (frameWidth * at.height) / CANVAS_WIDTH;
    const dx = event.clientX - start.px;
    const dy = event.clientY - start.py;
    start.px = event.clientX;
    start.py = event.clientY;
    start.moved = true;
    show(settle({ ...current, x: current.x - dx / shownWidth, y: current.y - dy / shownHeight }));
  };

  const endDrag = () => {
    const start = drag.current;
    drag.current = null;
    if (start?.moved) save();
    if (start) fadeGuides();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 0.05 : 0.01;
    const { x, y, zoom } = settle(localRef.current);
    // The arrow moves the photo the way it points, so the point at the centre moves the other way.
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
    fadeGuides();
    change(event.key.startsWith("Arrow") ? settle(next) : next);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, minWidth: 0, maxWidth: FRAME_MAX_WIDTH }}>
      <Box
        ref={frameRef}
        tabIndex={0}
        role="group"
        aria-label="Your photo. Drag it to position it, or use the arrow keys to move it. Plus and minus change the zoom."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        sx={(theme) => ({
          position: "relative",
          width: "100%",
          aspectRatio: "4 / 5",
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
        {/* The blurred fill: the same photo covering the frame, seen through the gaps of a zoomed-out one. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- a data URI from the API */}
        <img
          src={original}
          alt=""
          draggable={false}
          data-testid="photo-fill"
          style={{
            position: "absolute",
            inset: 0,
            display: "block",
            width: "100%",
            height: "100%",
            maxWidth: "none",
            objectFit: "cover",
            filter: "blur(10px)",
            transform: "scale(1.1)",
            pointerEvents: "none",
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- a data URI from the API */}
        <img
          src={original}
          alt=""
          draggable={false}
          data-testid="photo-sharp"
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) setSize({ width: naturalWidth, height: naturalHeight });
          }}
          style={{
            position: "absolute",
            display: "block",
            maxWidth: "none",
            pointerEvents: "none",
            visibility: placed ? "visible" : "hidden",
            left: `${round(((placed?.left ?? 0) / CANVAS_WIDTH) * 100)}%`,
            top: `${round(((placed?.top ?? 0) / CANVAS_HEIGHT) * 100)}%`,
            width: `${round(((placed?.width ?? CANVAS_WIDTH) / CANVAS_WIDTH) * 100)}%`,
            height: `${round(((placed?.height ?? CANVAS_HEIGHT) / CANVAS_HEIGHT) * 100)}%`,
          }}
        />
        {/* Centring guides: only while adjusting, never part of the CV. */}
        <Box
          aria-hidden
          data-testid="photo-guides"
          sx={(theme) => {
            const line = alpha(theme.palette.common.white, 0.85);
            const outline = `0 0 2px ${alpha(theme.palette.common.black, 0.6)}`;
            return {
              position: "absolute",
              inset: 0,
              zIndex: 1,
              pointerEvents: "none",
              opacity: guides ? 1 : 0,
              transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
              "@media (prefers-reduced-motion: reduce)": { transition: "none" },
              "& > *": { position: "absolute", boxSizing: "border-box" },
              "& .guide-vertical": { left: "50%", top: 0, bottom: 0, width: "1px", transform: "translateX(-50%)", backgroundColor: line, boxShadow: outline },
              "& .guide-horizontal": { top: "50%", left: 0, right: 0, height: "1px", transform: "translateY(-50%)", backgroundColor: line, boxShadow: outline },
              "& .guide-oval": {
                left: "50%",
                top: "50%",
                width: "56%",
                aspectRatio: "3 / 4",
                transform: "translate(-50%, -50%)",
                borderRadius: "50%",
                border: `1.5px solid ${line}`,
                boxShadow: `${outline}, inset ${outline}`,
              },
            };
          }}
        >
          <Box className="guide-vertical" />
          <Box className="guide-horizontal" />
          <Box className="guide-oval" />
        </Box>
      </Box>
      <SliderRow
        label="Zoom"
        value={Math.round(local.zoom * 100)}
        min={MIN_ZOOM * 100}
        max={MAX_ZOOM * 100}
        step={1}
        unit="%"
        onChange={(percent) => {
          fadeGuides();
          change({ ...localRef.current, zoom: percent / 100 });
        }}
      />
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Drag to position it. Zoom out to show more.
      </Typography>
      <Box>
        <Button size="small" variant="text" color="inherit" onClick={() => change(DEFAULT_PHOTO_FOCUS)}>
          Reset
        </Button>
      </Box>
    </Box>
  );
}
