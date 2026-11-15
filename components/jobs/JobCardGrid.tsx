"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Box, Card, CardContent, Skeleton } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import type { Breakpoint, SxProps, Theme } from "@mui/material/styles";
import { REDUCED_MOTION, animate, usePrefersReducedMotion } from "@/lib/motion";
import { useJobsText } from "@/lib/jobs/useJobsText";

export interface JobCardGridProps {
  /** Usually `JobCard` elements; each child is wrapped in a list item. */
  children?: React.ReactNode;
  /** Replaces the children with skeleton cards and marks the list busy. */
  loading?: boolean;
  /** Number of skeleton cards while loading, defaults to 6. */
  skeletonCount?: number;
  /** The cards are the previous search's while the new list loads: they dim a little until this is false. */
  stale?: boolean;
  /** Columns per breakpoint, defaults to one column, two from `lg`. */
  columns?: Partial<Record<Breakpoint, number>>;
  /** Accessible name of the list, defaults to the "Jobs" message. */
  "aria-label"?: string;
  sx?: SxProps<Theme>;
}

const DEFAULT_COLUMNS: Partial<Record<Breakpoint, number>> = { xs: 1, lg: 2 };

/** The longest an arrival of many cards spreads out, in ms, and the wait between two cards up to that. */
const MAX_STAGGER_MS = 150;
const STAGGER_STEP_MS = 30;

/** How far a card rises while it fades in, in px. */
const ENTER_RISE_PX = 6;

/** A card's layout box in the list. Ignores transforms, so it is also right while a card is mid-animation. */
interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The list as it was at its last commit: where each card sat and what it showed. */
interface Snapshot {
  keys: string[];
  boxes: Map<string, Rect>;
  nodes: Map<string, React.ReactNode>;
}

/** A card that left, still fading out where it was. */
interface Ghost {
  key: string;
  node: React.ReactNode;
  box: Rect;
}

const listItems = (list: HTMLElement) =>
  Array.from(list.children).filter((child): child is HTMLLIElement => child instanceof HTMLLIElement);

/** How far a card is moved from its place right now by a running glide, in px (the `translate` property). */
function currentShift(item: HTMLElement): { x: number; y: number } {
  const [x = "0", y = "0"] = getComputedStyle(item).translate.split(" ");
  return { x: parseFloat(x) || 0, y: parseFloat(y) || 0 };
}

/** The box of each card; `keys` are in the order of the list's `li` children. */
function measureCards(list: HTMLElement, keys: string[]): Map<string, Rect> {
  const items = listItems(list);
  return new Map(
    keys.flatMap((key, index): [string, Rect][] => {
      const item = items[index];
      return item
        ? [[key, { left: item.offsetLeft, top: item.offsetTop, width: item.offsetWidth, height: item.offsetHeight }]]
        : [];
    })
  );
}

function JobCardSkeleton() {
  return (
    <Card variant="outlined" aria-hidden sx={{ height: "100%" }}>
      <CardContent>
        <Skeleton variant="text" width="70%" height={28} />
        <Skeleton variant="text" width="45%" />
        <Box sx={{ display: "flex", gap: 1, my: 1 }}>
          <Skeleton variant="rounded" width={96} height={24} />
          <Skeleton variant="rounded" width={72} height={24} />
        </Box>
        <Skeleton variant="text" />
        <Skeleton variant="text" />
        <Skeleton variant="text" />
        <Skeleton variant="text" width="80%" />
      </CardContent>
    </Card>
  );
}

/**
 * A card that left, fading out at its last place. It is not a list item and
 * does not take part in the layout, so the cards that stay close up at once.
 */
function GhostCard({ ghost, onDone }: { ghost: Ghost; onDone: (key: string) => void }) {
  const theme = useTheme();
  const ref = useRef<HTMLDivElement>(null);
  const { key, node, box } = ghost;

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const animation = animate(
      element,
      [
        { opacity: 1, transform: "scale(1)" },
        { opacity: 0, transform: "scale(0.98)" },
      ],
      { duration: theme.tokens.motion.base, easing: theme.tokens.motion.easing, fill: "forwards" }
    );
    if (!animation) {
      onDone(key);
      return;
    }
    // A cancel (the ghost went away early) also rejects `finished`: only a live ghost reports back.
    let live = true;
    const done = () => live && onDone(key);
    animation.finished.then(done, done);
    return () => {
      live = false;
      animation.cancel();
    };
    // Plays once, whatever the parent renders meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      role="presentation"
      aria-hidden
      inert
      style={{ position: "absolute", pointerEvents: "none", ...box }}
    >
      {node}
    </div>
  );
}

/**
 * Responsive list of job cards: one column on mobile, more on wide screens.
 * Cards that arrive fade in, cards that leave fade out where they were while
 * the rest close up, and the cards that stay glide to their new place. None of
 * it plays for visitors who prefer reduced motion, or without the Web Animations API.
 */
export default function JobCardGrid({
  children,
  loading = false,
  skeletonCount = 6,
  stale = false,
  columns = DEFAULT_COLUMNS,
  "aria-label": ariaLabelProp,
  sx,
}: JobCardGridProps) {
  const theme = useTheme();
  const { t } = useJobsText();
  const ariaLabel = ariaLabelProp ?? t("grid.label");
  const reducedMotion = usePrefersReducedMotion();
  const listRef = useRef<HTMLUListElement>(null);
  const snapshotRef = useRef<Snapshot | undefined>(undefined);
  /** The glide each card is playing, so a new one can start from where the card is on screen. */
  const glidesRef = useRef(new Map<string, Animation>());
  const [ghosts, setGhosts] = useState<Ghost[]>([]);

  const gridTemplateColumns = Object.fromEntries(
    Object.entries(columns).map(([breakpoint, count]) => [
      breakpoint,
      `repeat(${count}, minmax(0, 1fr))`,
    ])
  );

  // The children's own keys carry over, so a card is the same card from one render to the next.
  const cards = loading
    ? []
    : React.Children.toArray(children).map((child, index) => ({
        key: React.isValidElement(child) && child.key !== null ? String(child.key) : String(index),
        node: child,
      }));

  // After every commit: measures the cards and compares them with the last commit's. It only sets
  // state when a card has left, and the commit that follows finds nothing new, so it cannot loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const keys = cards.map((card) => card.key);
    const boxes = measureCards(list, keys);
    const previous = snapshotRef.current;
    snapshotRef.current = { keys, boxes, nodes: new Map(cards.map((card) => [card.key, card.node])) };
    // The first list on screen stays as drawn (it may come from the server). While loading there are
    // no cards, so the list after it is all arrivals.
    if (!previous || reducedMotion) return;

    const { slow, easing } = theme.tokens.motion;
    const items = listItems(list);
    const arrived = keys.filter((key) => !previous.boxes.has(key));
    const step = Math.min(STAGGER_STEP_MS, MAX_STAGGER_MS / Math.max(arrived.length - 1, 1));
    keys.forEach((key, index) => {
      const item = items[index];
      const before = previous.boxes.get(key);
      const after = boxes.get(key);
      if (!item || !after) return;
      if (!before) {
        animate(
          item,
          [
            { opacity: 0, transform: `translateY(${ENTER_RISE_PX}px)` },
            { opacity: 1, transform: "none" },
          ],
          { duration: slow, delay: arrived.indexOf(key) * step, easing, fill: "backwards" }
        );
        return;
      }
      // First, last, invert, play: from where the card was to where it is now. A card that did not move
      // keeps any glide it is playing. One that moves again mid-glide is off its place by `shift`: the new
      // glide starts from there. Glides use `translate` and arrivals `transform`, so a card that is still
      // fading in keeps going, and keeps moving.
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      const running = glidesRef.current.get(key);
      const shift = running ? currentShift(item) : { x: 0, y: 0 };
      running?.cancel();
      glidesRef.current.delete(key);
      const glide = animate(item, [{ translate: `${dx + shift.x}px ${dy + shift.y}px` }, { translate: "none" }], {
        duration: slow,
        easing,
      });
      if (!glide) return;
      glidesRef.current.set(key, glide);
      const forget = () => {
        if (glidesRef.current.get(key) === glide) glidesRef.current.delete(key);
      };
      glide.finished.then(forget, forget);
    });

    // Without the Web Animations API a ghost could never finish fading, so the card just goes.
    const left: Ghost[] =
      typeof list.animate === "function"
        ? previous.keys
            .filter((key) => !boxes.has(key))
            .map((key) => ({ key, node: previous.nodes.get(key), box: previous.boxes.get(key)! }))
        : [];
    if (left.length > 0 || ghosts.some((ghost) => boxes.has(ghost.key))) {
      // A card that came back drops its ghost; one that left again replaces its own.
      setGhosts((current) => [
        ...current.filter((ghost) => !boxes.has(ghost.key) && !left.some((gone) => gone.key === ghost.key)),
        ...left,
      ]);
    }
  });

  // The list can change size without a commit (a resize, a card growing): keep the boxes current.
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const snapshot = snapshotRef.current;
      if (snapshot) snapshot.boxes = measureCards(list, snapshot.keys);
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  const removeGhost = (key: string) => setGhosts((current) => current.filter((ghost) => ghost.key !== key));

  return (
    <Box
      component="ul"
      ref={listRef}
      aria-label={ariaLabel}
      aria-busy={loading || undefined}
      // No cards: it is empty (it only holds fading ghosts), so it is not a list to announce.
      aria-hidden={(!loading && cards.length === 0) || undefined}
      sx={[
        { listStyle: "none", p: 0, m: 0, display: "grid", gap: 2, gridTemplateColumns, position: "relative" },
        (t: Theme) => ({
          // Dimmed while it still shows the previous search's cards.
          opacity: stale ? 0.6 : 1,
          transition: `opacity ${t.tokens.motion.base}ms ${t.tokens.motion.easing}`,
          [REDUCED_MOTION]: { transition: "none" },
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {loading
        ? Array.from({ length: skeletonCount }, (_, index) => (
            <li key={`skeleton-${index}`}>
              <JobCardSkeleton />
            </li>
          ))
        : cards.map((card) => <li key={card.key}>{card.node}</li>)}
      {ghosts.map((ghost) => (
        <GhostCard key={`ghost-${ghost.key}`} ghost={ghost} onDone={removeGhost} />
      ))}
    </Box>
  );
}
