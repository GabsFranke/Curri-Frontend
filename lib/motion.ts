"use client";

import { useSyncExternalStore } from "react";
import { keyframes, type Theme } from "@mui/material/styles";

/** The media query of visitors who ask for less motion. */
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** The same query as an sx media key. */
export const REDUCED_MOTION = `@media ${REDUCED_MOTION_QUERY}`;

const fadeInFrames = keyframes`from { opacity: 0; } to { opacity: 1; }`;

/** For `sx`: the element fades in when it mounts, on the theme's motion (not at all under reduced motion). */
export const fadeIn = (theme: Theme) => ({
  animation: `${fadeInFrames} ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
  [REDUCED_MOTION]: { animation: "none" },
});

const fadeRiseFrames = keyframes`from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); }`;

/**
 * For `sx`: the element fades in and rises a few pixels when it mounts (or when
 * this style is first applied), on the theme's motion; `delayMs` staggers a
 * run of siblings. Not at all under reduced motion.
 */
export const fadeRise = (theme: Theme, delayMs = 0) => ({
  animation: `${fadeRiseFrames} ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing} ${delayMs}ms backwards`,
  [REDUCED_MOTION]: { animation: "none" },
});

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener?.("change", onChange);
  return () => query.removeEventListener?.("change", onChange);
}

const readReducedMotion = () =>
  typeof window.matchMedia === "function" && window.matchMedia(REDUCED_MOTION_QUERY).matches;

/** True when the visitor asks for reduced motion; false on the server and where `matchMedia` is missing. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false);
}

/** `element.animate`, or null where the Web Animations API is missing (jsdom). */
export function animate(
  element: Element,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions
): Animation | null {
  return typeof element.animate === "function" ? element.animate(keyframes, options) : null;
}
