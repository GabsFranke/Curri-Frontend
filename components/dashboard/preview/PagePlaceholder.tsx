"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import TemplateSheet from "@/components/dashboard/templates/gallery/TemplateSheet";
import { FRAME_SCROLLBAR_PX } from "./StyleGenerator";

// The numbers `public/iframe-controller.js` fits the page with (`sendFitZoom`, `SHEET_WIDTH_PX`,
// `PAGE_SIDE_PX`, `FIT_MIN`, `FIT_MAX`) and `StyleGenerator` lays it out with. The frame's script cannot
// import them, so a change to one side is a change to the other, or the sheet jumps at the handover.
export const SHEET_WIDTH_PX = (210 * 96) / 25.4;
export const SHEET_HEIGHT_PX = (297 * 96) / 25.4;
/** The body's side padding around the sheets, zoomed with them. */
export const PAGE_SIDE_PX = 16;
export const FIT_MIN = 0.4;
export const FIT_MAX = 1;
/** The body's top padding in screen px (`calc(26px / zoom)` zoomed), room for the "Page 1" label. */
export const SHEET_TOP_PX = 26;
/** The label above a sheet: 11px mono, 7px of padding under it (`.curri-page-label`). */
const LABEL_FONT = "11px";
const LABEL_BOTTOM_GAP_PX = 7;

/** The zoom that fits the sheet and its side padding to a frame `width` px wide (`sendFitZoom`). */
export const fitZoomFor = (width: number) =>
  Math.min(FIT_MAX, Math.max(FIT_MIN, Math.floor((width / (SHEET_WIDTH_PX + 2 * PAGE_SIDE_PX)) * 100) / 100));

let scrollbarWidth: number | null = null;
/**
 * The width of the frame's scrollbar, which the frame reserves (`scrollbar-gutter: stable`). The probe
 * gets the frame's own scrollbar rule (`generateScrollbarCSS`), so it measures the same slim bar the
 * frame draws: 10px where `::-webkit-scrollbar` applies, Firefox's thin one elsewhere.
 */
const measureScrollbar = (): number => {
  if (typeof document === "undefined") return 0;
  if (scrollbarWidth === null) {
    const rule = document.createElement("style");
    rule.textContent =
      `.curri-scrollbar-probe::-webkit-scrollbar{width:${FRAME_SCROLLBAR_PX}px;height:${FRAME_SCROLLBAR_PX}px}` +
      "@supports not selector(::-webkit-scrollbar){.curri-scrollbar-probe{scrollbar-width:thin}}";
    const probe = document.createElement("div");
    probe.className = "curri-scrollbar-probe";
    probe.style.cssText = "position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll;visibility:hidden";
    document.head.appendChild(rule);
    document.body.appendChild(probe);
    scrollbarWidth = probe.offsetWidth - probe.clientWidth;
    probe.remove();
    rule.remove();
  }
  return scrollbarWidth;
};

export interface PagePlaceholderProps {
  /** The best image the browser already has; without it the sheet is blank paper. */
  src?: string | null;
  /** The zoom the page has when it is not the fit zoom (the viewer zoomed); null follows the width. */
  zoom?: number | null;
}

/**
 * A sheet of paper where the live page lands, drawn with the frame's own rules: the same zoom, the same
 * 26px above the sheet, the same centring, the "Page 1" label. It fills the box the frame fills and sits
 * under the frame, which fades in over it.
 */
export default function PagePlaceholder({ src, zoom = null }: PagePlaceholderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = rootRef.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The frame's width without its scrollbar gutter is what the page fits and centres in.
  const available = Math.max(0, width - measureScrollbar());
  const scale = zoom ?? fitZoomFor(available);
  const sheetWidth = SHEET_WIDTH_PX * scale;
  const sheetHeight = SHEET_HEIGHT_PX * scale;
  // Centred like `margin: 0 auto` in the body's content box; too narrow, it sits at the padding.
  const left = PAGE_SIDE_PX * scale + Math.max(0, (available - 2 * PAGE_SIDE_PX * scale - sheetWidth) / 2);

  return (
    <Box
      ref={rootRef}
      aria-hidden
      data-testid="page-placeholder"
      sx={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", bgcolor: "background.default" }}
    >
      {width > 0 && (
        <Box sx={{ position: "absolute", top: SHEET_TOP_PX, left, width: sheetWidth, height: sheetHeight }}>
          <Box
            sx={(theme) => ({
              position: "absolute",
              left: 0,
              bottom: "100%",
              pb: `${LABEL_BOTTOM_GAP_PX}px`,
              fontFamily: theme.tokens.font.mono,
              fontSize: LABEL_FONT,
              fontWeight: 500,
              lineHeight: 1,
              color: "text.secondary",
              whiteSpace: "nowrap",
            })}
          >
            Page 1
          </Box>
          <TemplateSheet
            src={src}
            sx={(theme) => ({
              width: "100%",
              height: "100%",
              borderRadius: "2px",
              boxShadow: theme.tokens.shadow.lg,
            })}
          />
        </Box>
      )}
    </Box>
  );
}
