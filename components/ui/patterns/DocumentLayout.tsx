"use client";

import { useEffect, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import NativeSelect from "@mui/material/NativeSelect";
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
  /** The document's sections; each needs the id its outline link points to, and `tabIndex={-1}` so following the link focuses it. */
  children: ReactNode;
}

/** The section in view: the last one whose top has scrolled past the top third of the screen. */
function useCurrentSection(ids: string[]) {
  const [current, setCurrent] = useState<string | undefined>(ids[0]);
  const key = ids.join(" ");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sections = key
      .split(" ")
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null);
    const observer = new IntersectionObserver(
      () => {
        const line = window.innerHeight / 3;
        const passed = sections.filter((section) => section.getBoundingClientRect().top <= line);
        setCurrent((passed.at(-1) ?? sections[0])?.id);
      },
      { rootMargin: "0px 0px -66% 0px" }
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [key]);

  return [current, setCurrent] as const;
}

/**
 * A long page read and edited in place (the profile): a sticky outline on the
 * left and one document column up to 820px. The outline marks the section in
 * view. Below 1000px of container width the outline becomes a select above
 * the document, which takes the full width.
 */
export default function DocumentLayout({ header, outline, children }: DocumentLayoutProps) {
  const [current, setCurrent] = useCurrentSection(outline.map((item) => item.id));

  const go = (id: string) => {
    setCurrent(id);
    const section = document.getElementById(id);
    section?.scrollIntoView?.({ block: "start" });
    section?.focus({ preventScroll: true });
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
                onClick={() => setCurrent(item.id)}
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
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.75, minWidth: 0, maxWidth: 820 }}>{children}</Box>
        </Box>
      </Box>
    </Page>
  );
}
