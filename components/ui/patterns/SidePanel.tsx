"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import Box from "@mui/material/Box";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { NAV_HEIGHT } from "@/components/public/constants";
import EdgeToggle from "@/components/ui/EdgeToggle";
import { REDUCED_MOTION, REDUCED_MOTION_QUERY } from "@/lib/motion";

/** Width of a page's side panel on the left: a workspace's inspector, the Jobs filters. */
export const SIDE_PANEL_WIDTH = 400;

/** Room right of the floating panel for its shadow. */
const SHADOW_ROOM = 24;

export interface SidePanelProps {
  /** The page: it narrows beside the docked panel. */
  children: ReactNode;
  /** The panel's content; a function gets whether the panel is docked (it floats over the page otherwise). */
  panel: ReactNode | ((state: { docked: boolean }) => ReactNode);
  open: boolean;
  /** The edge toggle, Escape (with `closeOnEscape`) and the panel's own close buttons ask for this. */
  onOpenChange: (open: boolean) => void;
  /** Id of the panel, which its opener controls (`aria-controls`). */
  id: string;
  /** The panel's accessible name, or the id of its title. */
  label?: string;
  labelledBy?: string;
  /** What the edge toggle names: "Hide filters" and "Show filters" for `filters`. */
  name: string;
  /** `complementary` for a workspace's inspector. */
  role?: "region" | "complementary";
  /** The panel docks while its container is at least this wide, and floats over the page's left side below it. */
  dockedMinWidth: number;
  /** False where the page has no side panel at all (a phone): just the page. */
  enabled?: boolean;
  /** False hides the edge toggle (the panel does not apply to the page's current view). */
  toggle?: boolean;
  /**
   * The container has a height of its own and the panel fills it (a workspace). Without it the panel is
   * sticky at the top of the box that scrolls the page, as tall as that box.
   */
  fill?: boolean;
  /**
   * While floating, the panel starts this many px below the top of the page, so it covers what is under that
   * line (a workspace's canvas) and not what is above it (the canvas toolbar). Docked, it is full height.
   */
  floatingTop?: number;
  /** Escape inside the panel closes it. */
  closeOnEscape?: boolean;
  /** The panel finished closing (its content is gone). */
  onExited?: () => void;
}

/** The container's width, measured before the first paint; null until then and on the server. */
function useWidth(ref: RefObject<HTMLElement | null>): number | null {
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

interface StickyFrame {
  top: number;
  height?: number;
}

/**
 * Where the sticky panel sits: at the top of the box that scrolls it, as
 * tall as that box. The dashboard scrolls its page in a box; the public
 * board scrolls the window, under the public navbar.
 */
function measureStickyFrame(element: HTMLElement): StickyFrame {
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    const { overflowY } = window.getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") {
      return { top: 0, height: node.clientHeight > 0 ? node.clientHeight : undefined };
    }
  }
  const top = NAV_HEIGHT + 1;
  const height = window.innerHeight - top;
  return { top, height: height > 0 ? height : undefined };
}

/** The open or hidden choice of a panel, kept in localStorage per viewer: "1" open, "0" hidden. */
function readChoice(key: string): boolean | null {
  try {
    const value = window.localStorage.getItem(key);
    return value === "1" ? true : value === "0" ? false : null;
  } catch {
    return null;
  }
}

function writeChoice(key: string, open: boolean) {
  try {
    window.localStorage.setItem(key, open ? "1" : "0");
  } catch {
    // Storage blocked: the choice holds for this visit only.
  }
}

/** Open state that the viewer's last choice sets under `storageKey` (`defaultOpen` until they choose). */
export function useRememberedOpen(storageKey: string, defaultOpen = true): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState<boolean>(() => readChoice(storageKey) ?? defaultOpen);
  const choose = useCallback(
    (next: boolean) => {
      setOpen(next);
      writeChoice(storageKey, next);
    },
    [storageKey]
  );
  return [open, choose];
}

/**
 * The side panel of every page that has one (a workspace's inspector, the
 * Jobs filters): a `SIDE_PANEL_WIDTH` column on the left of the page, with a
 * round edge toggle (`EdgeToggle`) that hides and shows it.
 *
 * - Docked, when the container is at least `dockedMinWidth` wide: a column
 *   beside the page, which narrows to make room.
 * - Floating, when it is narrower: over the page's left side, with a
 *   shadow. It never drops below the page.
 * - Hidden: the toggle stays at the page's left edge, pointing right, to
 *   bring it back.
 *
 * Opening and closing slide (the docked panel also widens its column), and
 * reduced motion turns that off. The panel comes before the page in the DOM,
 * so Tab reaches it without going through the page. Focus inside a closing
 * panel goes back to the control that opened it, or to the toggle.
 */
export default function SidePanel({
  children,
  panel,
  open,
  onOpenChange,
  id,
  label,
  labelledBy,
  name,
  role = "region",
  dockedMinWidth,
  enabled = true,
  toggle = true,
  fill = false,
  floatingTop = 0,
  closeOnEscape = false,
  onExited,
}: SidePanelProps) {
  const theme = useTheme();
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const rowRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const width = useWidth(rowRef);
  const docked = width !== null && width >= dockedMinWidth;
  const side = enabled && open;
  const exitMs = reducedMotion ? 0 : theme.tokens.motion.slow;

  /** The panel is still closing. */
  const [present, setPresent] = useState(side);
  /**
   * The panel is mounted (open, or still closing). It mounts in the same
   * render as the open state, so its opener never points at a missing id.
   */
  const mounted = side || present;
  /** The panel is at its open position (one frame after it mounts, so the opening slides). */
  const [shown, setShown] = useState(side);
  /** The first layout is done: from here on, changes of width and position move. */
  const [settled, setSettled] = useState(false);
  const [frame, setFrame] = useState<StickyFrame>({ top: 0 });
  /** Where the edge toggle sits in the frame: the middle of the window, as the nav's toggle does. */
  const [toggleTop, setToggleTop] = useState<number | null>(null);
  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;
  /** The control that opened the panel, found while it points at the open panel (it stops once the panel closes). */
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => setSettled(true), []);

  useEffect(() => {
    if (side) {
      setPresent(true);
      openerRef.current = document.querySelector<HTMLElement>(`[aria-controls="${id}"]:not([data-edge-toggle])`);
      return;
    }
    setShown(false);
    if (!present) return;
    // Focus inside the closing panel goes back to the control that opened it, or to the toggle.
    if (panelRef.current?.contains(document.activeElement)) {
      (openerRef.current ?? rowRef.current?.querySelector<HTMLElement>("[data-edge-toggle]"))?.focus();
    }
    const timer = setTimeout(() => {
      setPresent(false);
      onExitedRef.current?.();
    }, exitMs);
    return () => clearTimeout(timer);
    // Only the open state starts or ends a transition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side]);

  useLayoutEffect(() => {
    if (!side || shown) return;
    // Lays the panel out at its closed position before it moves to the open one.
    panelRef.current?.getBoundingClientRect();
    setShown(true);
  }, [side, shown]);

  // The sticky frame follows the box that scrolls the page, which the window's size changes.
  useLayoutEffect(() => {
    if (fill || !enabled) return;
    const remeasure = () => {
      if (frameRef.current) setFrame(measureStickyFrame(frameRef.current));
    };
    remeasure();
    window.addEventListener("resize", remeasure);
    return () => window.removeEventListener("resize", remeasure);
  }, [fill, enabled]);

  // Every edge toggle is at the same height on screen: the window's middle, not the middle of the frame.
  useLayoutEffect(() => {
    const element = frameRef.current;
    if (!element || !enabled) return;
    const place = () => setToggleTop(window.innerHeight / 2 - element.getBoundingClientRect().top);
    place();
    window.addEventListener("resize", place);
    if (typeof ResizeObserver === "undefined") return () => window.removeEventListener("resize", place);
    const observer = new ResizeObserver(place);
    observer.observe(element);
    return () => {
      window.removeEventListener("resize", place);
      observer.disconnect();
    };
  }, [enabled]);

  const slot = docked ? SIDE_PANEL_WIDTH : SIDE_PANEL_WIDTH + SHADOW_ROOM;
  const motion = (properties: string[]) =>
    settled
      ? properties.map((property) => `${property} ${theme.tokens.motion.slow}ms ${theme.tokens.motion.easing}`).join(", ")
      : "none";

  return (
    <Box
      ref={rowRef}
      sx={{
        display: "flex",
        alignItems: fill ? "stretch" : "flex-start",
        minWidth: 0,
        ...(fill && { height: "100%", minHeight: 0 }),
      }}
    >
      {enabled && (
        // The slot: docked, it widens and the page narrows; floating, it lies over the page's left side. It comes
        // before the page in the DOM, so Tab reaches the panel without going through all of the page.
        <Box
          sx={{
            flex: "none",
            alignSelf: "stretch",
            display: "flex",
            pointerEvents: "none",
            position: "relative",
            zIndex: docked ? 1 : theme.zIndex.appBar - 1,
            width: mounted && (!docked || shown) ? slot : 0,
            mr: mounted && !docked ? `-${slot}px` : 0,
            transition: motion(["width"]),
            [REDUCED_MOTION]: { transition: "none" },
          }}
        >
          <Box
            ref={frameRef}
            sx={{
              flex: 1,
              minWidth: 0,
              ...(fill
                ? { alignSelf: "stretch" }
                : { position: "sticky", top: frame.top, height: frame.height, alignSelf: "flex-start" }),
            }}
          >
            {mounted && (
              // The slot clips the panel's slide, not the toggle on its edge.
              <Box
                sx={{ position: "absolute", inset: 0, top: docked ? 0 : floatingTop, overflowX: "clip" }}
              >
                <Box
                  ref={panelRef}
                  id={id}
                  role={role}
                  aria-label={label}
                  aria-labelledby={labelledBy}
                  onKeyDown={
                    closeOnEscape
                      ? (event: KeyboardEvent) => {
                          // An open list inside (a picker's options) closes first.
                          if (event.key === "Escape" && !event.defaultPrevented) onOpenChange(false);
                        }
                      : undefined
                  }
                  sx={{
                    pointerEvents: "auto",
                    width: SIDE_PANEL_WIDTH,
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    minHeight: 0,
                    bgcolor: "background.paper",
                    borderRight: 1,
                    borderColor: "divider",
                    boxShadow: docked ? "none" : theme.tokens.shadow.lg,
                    // It slides in from the left edge (clipped by the slot), pushing the docked page along.
                    transform: shown ? "none" : `translateX(calc(-100% - ${slot - SIDE_PANEL_WIDTH}px))`,
                    transition: motion(["transform"]),
                    [REDUCED_MOTION]: { transition: "none" },
                  }}
                >
                  {typeof panel === "function" ? panel({ docked }) : panel}
                </Box>
              </Box>
            )}
            {toggle && (
              <EdgeToggle
                label={`${side ? "Hide" : "Show"} ${name}`}
                points={side ? "left" : "right"}
                expanded={side}
                controls={mounted ? id : undefined}
                onClick={() => onOpenChange(!side)}
                // On the panel's right edge; hidden, inside the page's left edge, clear of the nav's own toggle.
                sx={[
                  side
                    ? { right: docked ? 0 : SHADOW_ROOM, transform: "translate(50%, -50%)" }
                    : { left: theme.spacing(2.5), transform: "translateY(-50%)" },
                  toggleTop !== null && { top: toggleTop },
                ]}
              />
            )}
          </Box>
        </Box>
      )}

      <Box
        sx={{
          flex: "1 1 auto",
          minWidth: 0,
          ...(fill && { display: "flex", flexDirection: "column", minHeight: 0 }),
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
