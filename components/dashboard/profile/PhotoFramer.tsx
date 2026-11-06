"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import SliderRow from "@/components/ui/SliderRow";
import type { PhotoFocus } from "@/lib/api/users";
import { usePhotoStore } from "@/store/photoStore";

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
/** A pointer must travel this far (in px) before it drags: a click with a shaky hand moves nothing. */
const DRAG_THRESHOLD = 3;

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
 * the canvas. The placement is free on both axes, with no clamp: any gap shows
 * the blurred fill. The server uses the same formula.
 */
export function photoPlacement(width: number, height: number, focus: PhotoFocus) {
  const scale = Math.max(CANVAS_WIDTH / width, CANVAS_HEIGHT / height) * focus.zoom;
  const pw = width * scale;
  const ph = height * scale;
  return { left: CANVAS_WIDTH / 2 - focus.x * pw, top: CANVAS_HEIGHT / 2 - focus.y * ph, width: pw, height: ph };
}

/**
 * The framing of a photo that was never framed, which starts with no gap: zoom
 * 1, centred across, and the point at 38% of the height (a head sits above the
 * middle) kept where the photo still covers the canvas. The server uses the
 * same formula.
 */
export function defaultFocusFor(width: number, height: number): PhotoFocus {
  const ph = height * Math.max(CANVAS_WIDTH / width, CANVAS_HEIGHT / height);
  const y = ph > CANVAS_HEIGHT ? clamp(0.38, CANVAS_HEIGHT / 2 / ph, 1 - CANVAS_HEIGHT / 2 / ph) : 0.5;
  return { x: 0.5, y, zoom: 1 };
}

export interface PhotoFramerProps {
  /** The whole stored photo as a data URI. */
  original: string;
  focus: PhotoFocus;
  /**
   * The framing to store, 400 ms after the last change (a whole drag is one
   * call). When it returns a promise, the framer keeps what the user set until
   * it settles, then shows `focus` again: the stored one, also after a failure.
   */
  onChange: (focus: PhotoFocus) => unknown;
  /** Nothing can be moved (the CV is being exported). */
  disabled?: boolean;
}

/**
 * Places a photo in the 4:5 frame CV templates print. The frame is fixed and
 * shows exactly the result; the photo drags freely inside it, even when it is
 * smaller than the frame, and the zoom goes below 100% to show more of it, the
 * gaps filled by a blurred copy. Move
 * it with the arrow keys too (Shift for bigger steps) and zoom with the slider
 * or the plus and minus keys. Changes show at once and reach `onChange` once
 * they stop; a pending one is sent when this unmounts.
 */
export default function PhotoFramer({ original, focus, onChange, disabled = false }: PhotoFramerProps) {
  const [local, setLocal] = useState<PhotoFocus>(focus);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const localRef = useRef(local);
  const frameRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [guides, setGuides] = useState(false);
  const guideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef(false);
  // `from` is the framing when the pointer went down; the drag starts once the pointer has travelled DRAG_THRESHOLD.
  const drag = useRef<{ id: number; startX: number; startY: number; px: number; py: number; from: PhotoFocus; active: boolean } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // Saves that have not settled: while there are any, a framing from outside is the one before them.
  const inFlight = useRef(0);
  const [settled, setSettled] = useState(0);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!pending.current) return;
    pending.current = false;
    const result = onChangeRef.current(localRef.current);
    // After onChange has started the save: Finalize never sees a gap between waiting and saving.
    usePhotoStore.getState().setFramePending(false);
    if (result instanceof Promise) {
      inFlight.current += 1;
      void result
        .catch(() => undefined)
        .finally(() => {
          inFlight.current -= 1;
          setSettled((count) => count + 1);
        });
    }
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
    usePhotoStore.getState().setFramePending(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, FRAME_SAVE_DELAY);
  };

  const change = (next: PhotoFocus) => {
    if (disabled || sameFocus(clampFocus(next), localRef.current)) return;
    show(next);
    save();
  };

  // A pending change goes out when the framer goes away.
  useEffect(() => flush, [flush]);

  useEffect(
    () => () => {
      if (guideTimer.current) clearTimeout(guideTimer.current);
    },
    [],
  );

  // A framing that arrives from outside (the other place that shows the framer, another tab) is followed while nothing here is moving or being saved.
  // When the saves settle it is the stored one: the same as set here, or the old one after a failure.
  useEffect(() => {
    if (drag.current || pending.current || inFlight.current > 0) return;
    show(focus);
  }, [focus.x, focus.y, focus.zoom, settled]); // eslint-disable-line react-hooks/exhaustive-deps -- show only sets state

  const placed = size ? photoPlacement(size.width, size.height, local) : null;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // A second finger (a pinch) is not a second drag.
    if (event.button !== 0 || disabled || drag.current) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      px: event.clientX,
      py: event.clientY,
      from: localRef.current,
      active: false,
    };
    holdGuides();
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId || !size) return;
    if (!start.active) {
      if (Math.hypot(event.clientX - start.startX, event.clientY - start.startY) < DRAG_THRESHOLD) return;
      start.active = true;
      usePhotoStore.getState().setFramePending(true);
    }
    // The photo follows the pointer: a pixel of drag is a share of the displayed photo's width or height.
    const frameWidth = frameRef.current?.getBoundingClientRect().width || 1;
    const current = localRef.current;
    const at = photoPlacement(size.width, size.height, current);
    const shownWidth = (frameWidth * at.width) / CANVAS_WIDTH;
    const shownHeight = (frameWidth * at.height) / CANVAS_WIDTH;
    const dx = event.clientX - start.px;
    const dy = event.clientY - start.py;
    start.px = event.clientX;
    start.py = event.clientY;
    show({ ...current, x: current.x - dx / shownWidth, y: current.y - dy / shownHeight });
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    if (start.active && !sameFocus(localRef.current, start.from)) save();
    else usePhotoStore.getState().setFramePending(pending.current);
    fadeGuides();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Ctrl or Cmd with minus is the browser zoom, not the photo zoom.
    if (disabled || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? 0.05 : 0.01;
    const { x, y, zoom } = localRef.current;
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
    change(next);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, minWidth: 0, maxWidth: FRAME_MAX_WIDTH }}>
      <Box
        ref={frameRef}
        tabIndex={0}
        role="group"
        aria-disabled={disabled || undefined}
        aria-label="Your photo. Drag it to position it, or use the arrow keys to move it. Plus and minus change the zoom."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onKeyDown={handleKeyDown}
        sx={(theme) => ({
          position: "relative",
          width: "100%",
          aspectRatio: "4 / 5",
          overflow: "hidden",
          bgcolor: "background.default",
          borderRadius: `${theme.tokens.radius.md}px`,
          cursor: disabled ? "default" : "grab",
          "&:active": { cursor: disabled ? "default" : "grabbing" },
          opacity: disabled ? 0.6 : 1,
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
      <Box inert={disabled} sx={{ opacity: disabled ? 0.6 : 1 }}>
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
      </Box>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Drag to position it. Zoom out to show more.
      </Typography>
      <Box>
        <Button size="small" variant="text" color="inherit" disabled={!size || disabled}
          onClick={() => size && change(defaultFocusFor(size.width, size.height))}>
          Reset
        </Button>
      </Box>
    </Box>
  );
}
