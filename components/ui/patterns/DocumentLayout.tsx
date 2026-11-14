"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import { keyframes } from "@mui/material/styles";
import Page from "./Page";
import { useTranslations } from "next-intl";

export interface DocumentOutlineItem {
  /** The id of the section the link scrolls to. */
  id: string;
  label: string;
  count?: number;
  /** How many of Curri's suggestions wait in the section: shown as a dot and the number beside the label. */
  pending?: number;
}

export interface DocumentLayoutProps {
  /** A PageHeader above the outline and the document. */
  header?: ReactNode;
  outline: DocumentOutlineItem[];
  /**
   * The document's sections; each needs the id its outline link points to, and `tabIndex={-1}` so following the link
   * focuses it. The element marked `data-section-heading` inside a section (its heading row, or the top of a section
   * shown without one) lights up when the section is followed from the outline.
   */
  children: ReactNode;
}

/** The outline's column, the gap to the document (theme spacing units) and the document's widest, in px. */
const OUTLINE_WIDTH = 210;
const COLUMN_GAP = 3.5;
const DOCUMENT_WIDTH = 820;

/** A scroll has ended once no scroll event comes for this long (or none starts), for browsers without `scrollend`. */
const QUIET_MS = 150;
/** How long a scroll to a followed section may take, at most, before it counts as ended. */
const SETTLE_MS = 3000;
/** How long the followed section's heading row stays lit, from the end of the scroll. */
const FLASH_MS = 1200;

const FLASH_SHADOW =
  "-10px 0 0 0 var(--document-flash-fill), 10px 0 0 0 var(--document-flash-fill), -12px 0 0 0 var(--document-flash-bar)";

/** The followed section's heading row: the accent tint with a bar on its left, fading to the row's own look. */
const flash = keyframes`
  from, 45% {
    background-color: var(--document-flash-fill);
    box-shadow: ${FLASH_SHADOW};
  }
`;

const prefersReducedMotion = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Calls `done` once the page's scroll ends: on `scrollend`, once no scroll
 * event has come for a moment (or none started), or after SETTLE_MS at most.
 * Returns a function that cancels it. `scroll` and `scrollend` do not bubble:
 * caught on their way down, they come from whichever element scrolls the page.
 */
function afterScroll(done: () => void): () => void {
  const finish = () => {
    cancel();
    done();
  };
  let quiet = window.setTimeout(finish, QUIET_MS);
  const onScroll = () => {
    window.clearTimeout(quiet);
    quiet = window.setTimeout(finish, QUIET_MS);
  };
  const cap = window.setTimeout(finish, SETTLE_MS);
  const cancel = () => {
    window.clearTimeout(quiet);
    window.clearTimeout(cap);
    document.removeEventListener("scroll", onScroll, true);
    document.removeEventListener("scrollend", finish, true);
  };
  document.addEventListener("scroll", onScroll, true);
  document.addEventListener("scrollend", finish, true);
  return cancel;
}

/**
 * The section in view: the last one whose top has scrolled past the top third
 * of the screen. `hold` marks a section current until the scroll to it ends
 * (see {@link afterScroll}), so the sections passed on the way do not flicker by.
 */
function useCurrentSection(ids: string[]) {
  const [current, setCurrent] = useState<string | undefined>(ids[0]);
  const heldRef = useRef(false);
  const releaseRef = useRef<(() => void) | null>(null);
  const key = ids.join(" ");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sections = key
      .split(" ")
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null);
    const observer = new IntersectionObserver(
      () => {
        if (heldRef.current) return;
        const line = window.innerHeight / 3;
        const passed = sections.filter((section) => section.getBoundingClientRect().top <= line);
        setCurrent((passed.at(-1) ?? sections[0])?.id);
      },
      { rootMargin: "0px 0px -66% 0px" }
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [key]);

  useEffect(() => () => releaseRef.current?.(), []);

  const hold = useCallback((id: string) => {
    releaseRef.current?.();
    setCurrent(id);
    heldRef.current = true;
    const cancel = afterScroll(() => {
      heldRef.current = false;
      releaseRef.current = null;
    });
    releaseRef.current = () => {
      cancel();
      heldRef.current = false;
      releaseRef.current = null;
    };
  }, []);

  return [current, hold] as const;
}

/**
 * A long page read and edited in place (the profile): a sticky outline on the
 * left and one document column up to 820px. The outline marks the section in
 * view, and a section with suggestions pending (`pending`) with a dot and their
 * count. Following a link (or choosing in the select) scrolls smoothly to the
 * section and focuses it, the link stays marked while the page scrolls there,
 * and the section's heading row lights briefly once the scroll ends. Below 1000px of container width the
 * outline becomes a select above the document, which takes the full width.
 * The header is as wide as the outline, the gap and the document together
 * (as the document alone below 1000px), so its right edge is the document's.
 */
export default function DocumentLayout({ header, outline, children }: DocumentLayoutProps) {
  const t = useTranslations("common");
  const suggestions = (pending: number) => t("ui.document.suggestions", { count: pending });
  const [current, hold] = useCurrentSection(outline.map((item) => item.id));
  const flashRef = useRef<{ section: HTMLElement; timer: number } | null>(null);
  // Cancels the wait for the scroll's end that starts the light.
  const pendingRef = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      pendingRef.current?.();
      if (flashRef.current) window.clearTimeout(flashRef.current.timer);
    },
    []
  );

  const lightUp = (section: HTMLElement) => {
    section.setAttribute("data-flash", "");
    flashRef.current = {
      section,
      timer: window.setTimeout(() => {
        section.removeAttribute("data-flash");
        flashRef.current = null;
      }, FLASH_MS),
    };
  };

  const go = (id: string) => {
    const section = document.getElementById(id);
    if (!section) return;
    hold(id);
    section.scrollIntoView?.({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    section.focus({ preventScroll: true });
    window.history.replaceState(window.history.state, "", `#${id}`);
    // Following again before the light fades puts it out; the new one lights once its scroll ends, so a long scroll
    // does not use it up on the way (the reflow restarts the animation on the same section).
    pendingRef.current?.();
    const previous = flashRef.current;
    if (previous) {
      window.clearTimeout(previous.timer);
      previous.section.removeAttribute("data-flash");
      flashRef.current = null;
    }
    pendingRef.current = afterScroll(() => {
      pendingRef.current = null;
      void section.offsetWidth;
      lightUp(section);
    });
  };

  const follow = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    // A new tab or window opens the link as it is.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(id);
  };

  return (
    <Page>
      <Box sx={{ containerType: "inline-size" }}>
        {/* One wrapper around the header and the grid, as wide as the outline, the gap and the document, so the header's
            right edge is the document's. It is not the container itself: a container cannot query its own width. */}
        <Box
          sx={(theme) => ({
            display: "flex",
            flexDirection: "column",
            gap: 2.5,
            maxWidth: `calc(${OUTLINE_WIDTH}px + ${theme.spacing(COLUMN_GAP)} + ${DOCUMENT_WIDTH}px)`,
            [theme.containerQueries.down(1000)]: { maxWidth: DOCUMENT_WIDTH },
          })}
        >
          {header}
          <Box
            sx={(theme) => ({
              display: "grid",
              gridTemplateColumns: `${OUTLINE_WIDTH}px minmax(0, 1fr)`,
              gap: COLUMN_GAP,
              alignItems: "start",
              [theme.containerQueries.down(1000)]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 2 },
            })}
          >
            <Box
              component="nav"
              aria-label={t("ui.document.outline")}
              sx={(theme) => ({
                position: "sticky",
                top: 0,
                display: "flex",
                flexDirection: "column",
                gap: 0.25,
                pt: 0.5,
                [theme.containerQueries.down(1000)]: { display: "none" },
              })}
            >
              {outline.map((item) => (
                <Box
                  component="a"
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={item.id === current ? "location" : undefined}
                  onClick={(event: MouseEvent<HTMLAnchorElement>) => follow(event, item.id)}
                  sx={(theme) => ({
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 1,
                    px: 1.25,
                    py: 0.875,
                    borderRadius: `${theme.tokens.radius.sm + 2}px`,
                    textDecoration: "none",
                    typography: "body2",
                    color: "text.secondary",
                    "&:hover": { bgcolor: "background.alternate", color: "text.primary" },
                    "&[aria-current]": { bgcolor: "background.alternate", color: "text.primary" },
                    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                  })}
                >
                  {item.label}
                  {item.pending !== undefined && item.pending > 0 && (
                    <Box
                      component="span"
                      role="img"
                      aria-label={suggestions(item.pending)}
                      sx={(theme) => ({
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 0.5,
                        // Beside the label, whatever follows (the entry count) stays at the right.
                        mr: "auto",
                        typography: "caption",
                        fontFamily: theme.tokens.font.mono,
                        color: theme.palette.primary.text,
                      })}
                    >
                      <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "primary.main" }} />
                      {item.pending}
                    </Box>
                  )}
                  {item.count !== undefined && (
                    <Box component="span" sx={(theme) => ({ typography: "caption", fontFamily: theme.tokens.font.mono })}>
                      {item.count}
                    </Box>
                  )}
                </Box>
              ))}
            </Box>
            <Box
              sx={(theme) => ({
                display: "none",
                [theme.containerQueries.down(1000)]: { display: "block" },
              })}
            >
              {/* Native, so a phone opens its own picker. */}
              <TextField
                select
                fullWidth
                size="small"
                value={current ?? ""}
                onChange={(event) => go(event.target.value)}
                slotProps={{ select: { native: true }, htmlInput: { "aria-label": t("ui.document.outline") } }}
                sx={{ "& .MuiNativeSelect-select": { typography: "body2" } }}
              >
                {outline.map((item) => (
                  <option key={item.id} value={item.id}>
                    {`${item.label}${item.count !== undefined ? ` (${item.count})` : ""}${item.pending ? ` · ${suggestions(item.pending)}` : ""}`}
                  </option>
                ))}
              </TextField>
            </Box>
            <Box
              sx={(theme) => ({
                display: "flex",
                flexDirection: "column",
                gap: 2.75,
                minWidth: 0,
                maxWidth: DOCUMENT_WIDTH,
                "--document-flash-fill": theme.palette.primary.soft,
                "--document-flash-bar": theme.palette.primary.main,
                // A section focused by the outline shows it by its lit heading, not a ring around the whole section.
                "& > [tabindex='-1']:focus": { outline: "none" },
                "& [data-flash] [data-section-heading]": {
                  animation: `${flash} ${FLASH_MS}ms ${theme.tokens.motion.easing}`,
                  // Without motion the heading row is lit for the same time, with no fade.
                  "@media (prefers-reduced-motion: reduce)": {
                    animation: "none",
                    backgroundColor: "var(--document-flash-fill)",
                    boxShadow: FLASH_SHADOW,
                  },
                },
              })}
            >
              {children}
            </Box>
          </Box>
        </Box>
      </Box>
    </Page>
  );
}
