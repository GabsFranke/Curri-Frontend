"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import NativeSelect from "@mui/material/NativeSelect";
import { keyframes } from "@mui/material/styles";
import Page from "./Page";

export interface DocumentOutlineItem {
  /** The id of the section the link scrolls to. */
  id: string;
  label: string;
  count?: number;
}

export interface DocumentLayoutProps {
  /** A PageHeader above the outline and the document. */
  header?: ReactNode;
  outline: DocumentOutlineItem[];
  /**
   * The document's sections; each needs the id its outline link points to, and `tabIndex={-1}` so following the link
   * focuses it. The element marked `data-section-heading` inside a section (its heading row) lights up when the section
   * is followed from the outline.
   */
  children: ReactNode;
}

/** How long a section followed from the outline stays marked current while the page scrolls to it, at most. */
const HOLD_MS = 1000;
/** How long the followed section's heading row stays lit. */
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
 * The section in view: the last one whose top has scrolled past the top third
 * of the screen. `hold` marks a section current until the scroll to it ends
 * (or a second passes), so the sections passed on the way do not flicker by.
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
    // `scrollend` does not bubble: caught on its way down, it comes from whichever element scrolls the page.
    const release = () => {
      heldRef.current = false;
      window.clearTimeout(timer);
      document.removeEventListener("scrollend", release, true);
      releaseRef.current = null;
    };
    const timer = window.setTimeout(release, HOLD_MS);
    document.addEventListener("scrollend", release, true);
    releaseRef.current = release;
  }, []);

  return [current, hold] as const;
}

/**
 * A long page read and edited in place (the profile): a sticky outline on the
 * left and one document column up to 820px. The outline marks the section in
 * view. Following a link (or choosing in the select) scrolls smoothly to the
 * section, focuses it and briefly lights its heading row, and the link stays
 * marked while the page scrolls there. Below 1000px of container width the
 * outline becomes a select above the document, which takes the full width.
 */
export default function DocumentLayout({ header, outline, children }: DocumentLayoutProps) {
  const [current, hold] = useCurrentSection(outline.map((item) => item.id));
  const flashRef = useRef<{ section: HTMLElement; timer: number } | null>(null);

  useEffect(
    () => () => {
      if (flashRef.current) window.clearTimeout(flashRef.current.timer);
    },
    []
  );

  const go = (id: string) => {
    const section = document.getElementById(id);
    if (!section) return;
    hold(id);
    section.scrollIntoView?.({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    section.focus({ preventScroll: true });
    window.history.replaceState(window.history.state, "", `#${id}`);
    // Following again before the light fades starts it over (the reflow restarts the animation).
    const previous = flashRef.current;
    if (previous) {
      window.clearTimeout(previous.timer);
      previous.section.removeAttribute("data-flash");
      void section.offsetWidth;
    }
    section.setAttribute("data-flash", "");
    flashRef.current = {
      section,
      timer: window.setTimeout(() => {
        section.removeAttribute("data-flash");
        flashRef.current = null;
      }, FLASH_MS),
    };
  };

  const follow = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    // A new tab or window opens the link as it is.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(id);
  };

  return (
    <Page>
      {header}
      <Box sx={{ containerType: "inline-size" }}>
        <Box
          sx={(theme) => ({
            display: "grid",
            gridTemplateColumns: "210px minmax(0, 1fr)",
            gap: 3.5,
            alignItems: "start",
            [theme.containerQueries.down(1000)]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 2 },
          })}
        >
          <Box
            component="nav"
            aria-label="Outline"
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
            <NativeSelect
              value={current ?? ""}
              onChange={(event) => go(event.target.value)}
              inputProps={{ "aria-label": "Outline" }}
              sx={{ typography: "body2", minWidth: 200, maxWidth: "100%" }}
            >
              {outline.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.count !== undefined ? `${item.label} (${item.count})` : item.label}
                </option>
              ))}
            </NativeSelect>
          </Box>
          <Box
            sx={(theme) => ({
              display: "flex",
              flexDirection: "column",
              gap: 2.75,
              minWidth: 0,
              maxWidth: 820,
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
    </Page>
  );
}
