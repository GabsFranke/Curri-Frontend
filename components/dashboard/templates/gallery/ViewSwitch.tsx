"use client";

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { fadeRise } from "@/lib/motion";

/** A view that is loading registers here; the switch waits until none is. */
const LoadGateContext = createContext<{ add: () => () => void } | null>(null);

/**
 * Call with true while the component stands in for content that is on its
 * way (a skeleton). A view that changed keeps showing the previous one until
 * nothing under it is loading. Outside a `ViewSwitch` it does nothing.
 */
export function useLoadGate(loading: boolean) {
  const gate = useContext(LoadGateContext);
  useEffect(() => (loading && gate ? gate.add() : undefined), [loading, gate]);
}

/** Tells `onIdle` when nothing under it is loading (also when nothing ever was). */
function IdleGate({ onIdle, children }: { onIdle: () => void; children: React.ReactNode }) {
  const count = useRef(0);
  const onIdleRef = useRef(onIdle);
  useEffect(() => {
    onIdleRef.current = onIdle;
  });
  // After the commit's effects have all run: a skeleton replaced by another is not idle.
  const check = useCallback(() => {
    void Promise.resolve().then(() => {
      if (count.current === 0) onIdleRef.current();
    });
  }, []);
  const gate = useMemo(
    () => ({
      add: () => {
        count.current += 1;
        return () => {
          count.current -= 1;
          check();
        };
      },
    }),
    [check]
  );
  useEffect(check, [check]);
  return <LoadGateContext.Provider value={gate}>{children}</LoadGateContext.Provider>;
}

/** The nearest ancestor that scrolls, where the gallery sits (the page, or Browse all's dialog). */
export function scrollParent(element: HTMLElement | null): HTMLElement | null {
  for (let node = element?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

const layerSx = { gridArea: "1 / 1", minWidth: 0 } as const;

/**
 * The gallery's content. When `viewKey` changes (a chip, a sort, a filter,
 * rows to a grid) the new view mounts out of sight and loads while the
 * previous one stays on screen, so the page never flashes skeletons after its
 * first load; then the new view takes its place, fading in and rising a
 * little. `columns` are the card columns of both layers. When `scrollKey`
 * changes (another group) the new view starts at the top of the page, where its
 * heading and the way back are; coming back to `homeKey` (the rows) returns to
 * the place it was left at.
 */
export default function ViewSwitch({
  viewKey,
  scrollKey,
  homeKey,
  columns,
  children,
}: {
  viewKey: string;
  scrollKey: string;
  homeKey: string;
  columns: React.CSSProperties["gridTemplateColumns"];
  children: React.ReactNode;
}) {
  const [settledKey, setSettledKey] = useState<string | null>(null);
  // The last view that finished loading, as it was drawn.
  const last = useRef<{ key: string; node: React.ReactNode } | null>(null);
  const settled = settledKey === viewKey;
  const root = useRef<HTMLDivElement>(null);
  const leftFrom = useRef(scrollKey);
  const placedFor = useRef(scrollKey);
  const homeScroll = useRef(0);
  useLayoutEffect(() => {
    if (leftFrom.current !== scrollKey) {
      // The view being left is still on screen, so the page still has its height.
      if (leftFrom.current === homeKey) homeScroll.current = scrollParent(root.current)?.scrollTop ?? 0;
      leftFrom.current = scrollKey;
    }
    if (!settled) return;
    last.current = { key: viewKey, node: children };
    if (placedFor.current !== scrollKey) {
      placedFor.current = scrollKey;
      scrollParent(root.current)?.scrollTo({ top: scrollKey === homeKey ? homeScroll.current : 0 });
    }
  });
  const previous = !settled && last.current && last.current.key !== viewKey ? last.current : null;
  const gridSx = { ...layerSx, display: "grid", gap: 2, gridTemplateColumns: columns, alignContent: "start" } as const;

  return (
    <Box ref={root} sx={{ gridColumn: "1 / -1", minWidth: 0, display: "grid" }}>
      {previous && (
        <Box key={`previous:${previous.key}`} aria-hidden inert sx={{ ...gridSx, pointerEvents: "none" }}>
          {previous.node}
        </Box>
      )}
      <IdleGate key={viewKey} onIdle={() => setSettledKey(viewKey)}>
        <Layer hidden={previous !== null} settled={settled} sx={gridSx}>
          {children}
        </Layer>
      </IdleGate>
    </Box>
  );
}

/** The new view: out of sight while the previous one shows, and fading in once it takes its place. */
function Layer({
  hidden,
  settled,
  sx,
  children,
}: {
  hidden: boolean;
  settled: boolean;
  sx: SxProps<Theme>;
  children: React.ReactNode;
}) {
  // A first view has nothing before it to fade from: it shows as it loads.
  const [waited] = useState(hidden);
  return (
    <Box sx={[...(Array.isArray(sx) ? sx : [sx]), hidden && { visibility: "hidden" }, settled && waited && fadeRise]}>{children}</Box>
  );
}
