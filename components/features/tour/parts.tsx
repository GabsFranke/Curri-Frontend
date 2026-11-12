"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import { widgetFrameSx } from "@/components/landing/widgets/frame";

/**
 * The box every tour visual sits in: the hero widgets' frame (border, ground,
 * radius) with its height left to the content (at least 300px, from the band's
 * wrapper) and the same padding.
 */
export const tourFrameSx = (theme: Theme) => ({ ...widgetFrameSx(theme), height: "auto" }) as const;

export interface FitWidthProps {
  /** The width in px the content is drawn at (its desktop width). */
  width: number;
  children: ReactNode;
}

/**
 * Draws `children` at `width` and, when the column is narrower (a phone),
 * scales the whole thing down to fit it, so a phone gets the desktop look
 * and not a reflowed one. The height follows the scale. Without
 * ResizeObserver (jsdom, old browsers) it stays at full size.
 */
export function FitWidth({ width, children }: FitWidthProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      setScale(Math.min(1, outer.clientWidth / width));
      setHeight(inner.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [width]);

  return (
    <Box ref={outerRef} sx={{ width: "100%", overflow: "hidden" }}>
      <Box
        ref={innerRef}
        sx={{
          width,
          mx: "auto",
          transformOrigin: "top left",
          transform: scale < 1 ? `scale(${scale})` : "none",
          // The layout box keeps its full height: take the difference back.
          mb: scale < 1 ? `${-(1 - scale) * height}px` : 0,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
