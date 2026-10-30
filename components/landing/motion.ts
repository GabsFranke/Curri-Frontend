"use client";

import { keyframes } from "@mui/material/styles";

// Shared with the dashboard, which must not depend on the landing page; kept here for the landing's imports.
export { REDUCED_MOTION, REDUCED_MOTION_QUERY, animate, usePrefersReducedMotion } from "@/lib/motion";

/**
 * Calls `onChange` when `element` comes into view or leaves it, or crosses
 * one of the thresholds, with the share of it in view. Without
 * IntersectionObserver (old browsers, jsdom) nothing is ever reported, so
 * loops that wait for visibility stay on their first, finished frame.
 */
export function watchVisibility(
  element: Element,
  threshold: number | number[],
  onChange: (visible: boolean, ratio: number) => void
): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};
  const observer = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    onChange(entry?.isIntersecting ?? false, entry?.intersectionRatio ?? 0);
  }, { threshold });
  observer.observe(element);
  return () => observer.disconnect();
}

/** New text arriving: fades in from a blur. */
export const inBlur = keyframes`
  from { opacity: 0; filter: blur(5px); transform: translateY(3px); }
  to { opacity: 1; filter: none; transform: none; }
`;

/** A chip popping in. */
export const pop = keyframes`
  from { transform: scale(0.6); opacity: 0; }
`;

/** The rejection of every wait of a stopped loop. */
export const STOP = Symbol("stop");

/** Lets a loop end quietly when it is stopped; any other error still throws. */
export const ignoreStop = (error: unknown) => {
  if (error !== STOP) throw error;
};

/** How often a paused wait checks whether it may run again, in ms (instead of every frame). */
const PAUSED_CHECK_MS = 250;

export interface Loop {
  /** Resolves after `ms` of active time (`isActive()` and the tab shown); rejects with `STOP` once stopped. */
  wait(ms: number): Promise<void>;
  /** Cancels `animation` when the loop stops. */
  track(animation: Animation): Animation;
  /** Rejects every pending wait and cancels the tracked animations. */
  stop(): void;
}

/** A pausable, cancellable timeline for the page's small animations. */
export function createLoop(isActive: () => boolean): Loop {
  let stopped = false;
  const cancels = new Set<() => void>();
  const animations = new Set<Animation>();

  return {
    wait(ms) {
      return new Promise<void>((resolve, reject) => {
        if (stopped) {
          reject(STOP);
          return;
        }
        const running = () => isActive() && !document.hidden;
        let left = ms;
        let last = performance.now();
        let wasRunning = running();
        let frame = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const cancel = () => {
          cancelAnimationFrame(frame);
          clearTimeout(timer);
          cancels.delete(cancel);
          reject(STOP);
        };
        // Counts time only between two running checks, so a pause never counts toward `ms`.
        // Running, it checks every frame; paused, every PAUSED_CHECK_MS.
        const tick = () => {
          const now = performance.now();
          const isRunning = running();
          if (isRunning && wasRunning) left -= now - last;
          last = now;
          wasRunning = isRunning;
          if (left <= 0) {
            cancels.delete(cancel);
            resolve();
          } else if (isRunning) {
            frame = requestAnimationFrame(tick);
          } else {
            timer = setTimeout(tick, PAUSED_CHECK_MS);
          }
        };
        cancels.add(cancel);
        frame = requestAnimationFrame(tick);
      });
    },
    track(animation) {
      animations.add(animation);
      const forget = () => animations.delete(animation);
      animation.finished.then(forget, forget);
      return animation;
    },
    stop() {
      stopped = true;
      cancels.forEach((cancel) => cancel());
      animations.forEach((animation) => animation.cancel());
      animations.clear();
    },
  };
}
