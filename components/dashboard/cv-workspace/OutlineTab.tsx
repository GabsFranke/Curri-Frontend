"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import { CV_SECTIONS } from "@/config/cvSections";
import { useComposedTemplate } from "@/hooks/useComposedTemplate";
import { DEFAULT_SECTION_VISIBILITY } from "@/types/style.types";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

/** The outline's names for the sections the user can move (the header, about_me, stays on top). */
const LABELS: Record<string, string> = {
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  projects: "Projects",
  skills: "Skills",
  certifications: "Certifications",
  awards: "Awards",
  publications: "Publications",
  volunteer_experience: "Volunteering",
  languages: "Languages",
};

const REQUIRED = new Set(CV_SECTIONS.filter((section) => section.required).map((section) => section.key));

/** The sections a composed template places, in the order they appear in it. */
export function templateSectionOrder(html: string | undefined): string[] {
  const placed = [...(html ?? "").matchAll(/render_section "(\w+)"/g)].map((match) => match[1]);
  const keys = placed.length > 0 ? placed : CV_SECTIONS.map((section) => section.key);
  return keys.filter((key, index) => key in LABELS && keys.indexOf(key) === index);
}

/** The order the page shows: the CV's own order first, then the other sections in the template's order. */
export function effectiveSectionOrder(order: unknown, templateOrder: string[]): string[] {
  const own = Array.isArray(order) ? order : [];
  const listed = own.filter(
    (key, index): key is string => typeof key === "string" && templateOrder.includes(key) && own.indexOf(key) === index
  );
  return [...listed, ...templateOrder.filter((key) => !listed.includes(key))];
}

/** How many items a section holds, or null for a section that is one text (the summary). */
function itemCount(value: unknown): number | null {
  if (Array.isArray(value)) return value.length;
  const categories = (value as { categorized?: unknown } | null)?.categorized;
  if (Array.isArray(categories)) {
    return categories.reduce(
      (total: number, category) => total + ((category as { skill_list?: unknown[] })?.skill_list?.length ?? 0),
      0
    );
  }
  return null;
}

export interface OutlineTabProps {
  cv: CvWithTemplate;
  /** Applies the new order or visibility to the CV (through the editing history, so it can be undone). */
  onChange: (updates: Partial<CvWithTemplate>) => void;
}

/**
 * The CV's sections in the order the page shows them, each with its item
 * count, Move up and Move down, and an eye to show or hide it. A two-column
 * template keeps each section in its column: moving it changes its place
 * among the sections of that column.
 */
export default function OutlineTab({ cv, onChange }: OutlineTabProps) {
  const theme = useTheme();
  const { composedTemplate } = useComposedTemplate(cv.template_id ?? null);
  const templateOrder = useMemo(() => templateSectionOrder(composedTemplate?.html), [composedTemplate?.html]);
  const order = useMemo(() => effectiveSectionOrder(cv.section_order, templateOrder), [cv.section_order, templateOrder]);
  const visibility = { ...DEFAULT_SECTION_VISIBILITY, ...cv.section_visibility };

  // Rows slide to their new place: each remembers where it was and animates from there.
  const rowsRef = useRef(new Map<string, HTMLLIElement>());
  const topsRef = useRef(new Map<string, number>());
  const orderKey = order.join(",");
  useLayoutEffect(() => {
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rowsRef.current.forEach((row, key) => {
      const before = topsRef.current.get(key);
      const top = row.offsetTop;
      topsRef.current.set(key, top);
      if (reduce || before === undefined || before === top || typeof row.animate !== "function") return;
      row.animate([{ transform: `translateY(${before - top}px)` }, { transform: "none" }], {
        duration: theme.tokens.motion.base,
        easing: theme.tokens.motion.easing,
      });
    });
  }, [orderKey, theme]);

  const move = (index: number, by: number) => {
    const to = index + by;
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    [next[index], next[to]] = [next[to], next[index]];
    onChange({ section_order: next });
  };

  return (
    <>
      <Typography
        variant="caption"
        component="h3"
        sx={{
          fontFamily: theme.tokens.font.mono,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: "text.secondary",
          m: 0,
        }}
      >
        Sections
      </Typography>
      <Box
        component="ul"
        aria-label="Sections"
        sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 0.75, position: "relative" }}
      >
        {order.map((key, index) => {
          const label = LABELS[key];
          const shown = visibility[key] === true;
          const required = REQUIRED.has(key);
          const count = itemCount(cv.preview_content?.[key]);
          const first = index === 0;
          const last = index === order.length - 1;
          return (
            <Box
              component="li"
              key={key}
              ref={(row: HTMLLIElement | null) => {
                if (row) rowsRef.current.set(key, row);
                else rowsRef.current.delete(key);
              }}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                py: 0.5,
                pl: 1.25,
                pr: 0.5,
                borderRadius: `${theme.tokens.radius.md}px`,
                border: 1,
                borderColor: "divider",
                bgcolor: "background.paper",
                opacity: shown ? 1 : 0.55,
                transition: `opacity ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
                "@media (prefers-reduced-motion: reduce)": { transition: "none" },
              }}
            >
              <Typography variant="body2" noWrap sx={{ minWidth: 0 }}>
                {label}
              </Typography>
              {count !== null && (
                <Typography
                  variant="caption"
                  aria-label={`${count} ${count === 1 ? "item" : "items"}`}
                  sx={{ fontFamily: theme.tokens.font.mono, color: "text.secondary" }}
                >
                  {count}
                </Typography>
              )}
              <Box sx={{ flex: 1 }} />
              <IconButton
                size="small"
                aria-label={`Move ${label} up`}
                aria-disabled={first || undefined}
                onClick={() => move(index, -1)}
                sx={{ opacity: first ? 0.4 : 1, cursor: first ? "default" : "pointer" }}
              >
                <ArrowUpwardIcon fontSize="small" />
              </IconButton>
              <IconButton
                size="small"
                aria-label={`Move ${label} down`}
                aria-disabled={last || undefined}
                onClick={() => move(index, 1)}
                sx={{ opacity: last ? 0.4 : 1, cursor: last ? "default" : "pointer" }}
              >
                <ArrowDownwardIcon fontSize="small" />
              </IconButton>
              <IconButton
                size="small"
                aria-label={required ? `${label} is always shown` : `Show ${label}`}
                aria-pressed={shown}
                disabled={required}
                onClick={() => onChange({ section_visibility: { ...visibility, [key]: !shown } })}
                sx={{
                  color: shown ? "primary.text" : "text.secondary",
                  bgcolor: shown ? "primary.soft" : "transparent",
                  "&:hover": { bgcolor: shown ? "primary.soft" : "background.alternate" },
                  // A section that is always on shows the eye as on, without the hover.
                  "&.Mui-disabled": { color: "primary.text", bgcolor: "primary.soft" },
                }}
              >
                {shown ? <VisibilityOutlinedIcon fontSize="small" /> : <VisibilityOffOutlinedIcon fontSize="small" />}
              </IconButton>
            </Box>
          );
        })}
      </Box>
    </>
  );
}
