"use client";

import { useTranslations } from "next-intl";
import { useId, useLayoutEffect, useMemo, useRef } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { visuallyHidden } from "@mui/utils";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import { CV_SECTIONS } from "@/config/cvSections";
import { useComposedTemplate } from "@/hooks/useComposedTemplate";
import { DEFAULT_SECTION_VISIBILITY } from "@/types/style.types";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

/** The sections the user can move (the header, about_me, stays on top), each with the key of its name in the messages. */
const LABEL_KEYS = {
  summary: "summary",
  experience: "experience",
  education: "education",
  projects: "projects",
  skills: "skills",
  certifications: "certifications",
  awards: "awards",
  publications: "publications",
  volunteer_experience: "volunteerExperience",
  languages: "languages",
} as const;

const REQUIRED = new Set(CV_SECTIONS.filter((section) => section.required).map((section) => section.key));

export interface SectionRun {
  /** The column's name: "Sidebar", "Main", or "Column 1", "Column 2" when the template does not name them. `OutlineTab` writes it in the site language. */
  name: string;
  /** Its sections in the template's order. */
  keys: string[];
}

/**
 * In a composed template, in page order: a run's inline partial (skipped, its
 * section is listed in the run's call), a run's ordered_sections call, and a
 * section placed alone, which is a run of its own.
 */
const PLACED = /\{\{#\*inline "cv_section_[^"]*"\}\}[\s\S]*?\{\{\/inline\}\}|ordered_sections "([\w,]+)"|render_section "(\w+)"/g;

/** A tag that names a column: an aside or a sidebar class, or main. */
const COLUMN = /<(aside|main)\b[^>]*>|<\w+[^>]*\bclass="[^"]*\b(sidebar|main)\b[^"]*"[^>]*>/g;

/**
 * The runs of sections a composed template places, in page order: the
 * sections of one column, which the page reorders among themselves only
 * (the backend's template composition). Each is named after the last column
 * tag before it, or numbered when that does not tell the runs apart.
 */
export function templateRuns(html: string | undefined): SectionRun[] {
  const source = html ?? "";
  const found: { start: number; keys: string[] }[] = [];
  let start: number | null = null;
  for (const match of source.matchAll(PLACED)) {
    if (match[1] === undefined && match[2] === undefined) {
      start ??= match.index;
      continue;
    }
    found.push({ start: start ?? match.index, keys: match[1]?.split(",") ?? [match[2]] });
    start = null;
  }
  const seen = new Set<string>();
  const runs = (found.length > 0 ? found : [{ start: 0, keys: CV_SECTIONS.map((section) => section.key) }])
    .map((run) => ({
      ...run,
      keys: run.keys.filter((key) => key in LABEL_KEYS && !seen.has(key) && seen.add(key)),
    }))
    .filter((run) => run.keys.length > 0);
  const names = runs.map((run) => {
    let name: string | undefined;
    for (const tag of source.slice(0, run.start).matchAll(COLUMN)) {
      name = tag[1] === "aside" || tag[2] === "sidebar" ? "Sidebar" : "Main";
    }
    return name;
  });
  const named = names.every((name, index) => name !== undefined && names.indexOf(name) === index);
  return runs.map((run, index) => ({ name: (named && names[index]) || `Column ${index + 1}`, keys: run.keys }));
}

/** The order a run shows, as ordered_sections renders it: the CV's own order first, then the run's other sections in the template's order. */
export function effectiveSectionOrder(order: unknown, templateOrder: string[]): string[] {
  const own = Array.isArray(order) ? order : [];
  const listed = own.filter(
    (key, index): key is string => typeof key === "string" && templateOrder.includes(key) && own.indexOf(key) === index
  );
  return [...listed, ...templateOrder.filter((key) => !listed.includes(key))];
}

/** A column's name (`SectionRun.name`) in the site language. */
const columnLabel = (name: string, t: ReturnType<typeof useTranslations<"cv.outline">>): string => {
  if (name === "Sidebar") return t("column.sidebar");
  if (name === "Main") return t("column.main");
  return t("column.numbered", { number: Number(name.replace("Column ", "")) });
};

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

/** What the outline reads of a CV: a template's sample CV in the template workspace passes the same fields. */
export type OutlineSource = Pick<CvWithTemplate, "template_id" | "section_order" | "section_visibility" | "preview_content">;

export interface OutlineTabProps {
  cv: OutlineSource;
  /** Applies the new order or visibility to the CV (through the editing history, so it can be undone). */
  onChange: (updates: Pick<CvWithTemplate, "section_order" | "section_visibility">) => void;
}

/**
 * The CV's sections in the order the page shows them, each with its item
 * count, Move up and Move down, and an eye to show or hide it. A two-column
 * template keeps each section in its column: the rows are grouped by column,
 * each under its caption, and moving a section changes its place among the
 * sections of that column only.
 */
export default function OutlineTab({ cv, onChange }: OutlineTabProps) {
  const t = useTranslations("cv.outline");
  const theme = useTheme();
  const { composedTemplate } = useComposedTemplate(cv.template_id ?? null);
  const runs = useMemo(() => templateRuns(composedTemplate?.html), [composedTemplate?.html]);
  const groups = useMemo(
    () => runs.map((run) => ({ name: run.name, order: effectiveSectionOrder(cv.section_order, run.keys) })),
    [cv.section_order, runs]
  );
  const captionId = useId();
  const visibility = { ...DEFAULT_SECTION_VISIBILITY, ...cv.section_visibility };

  // Rows slide to their new place: each remembers where it was and animates from there.
  const rowsRef = useRef(new Map<string, HTMLLIElement>());
  const topsRef = useRef(new Map<string, number>());
  const orderKey = groups.map((group) => group.order.join(",")).join("|");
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

  /** Swaps a section with its neighbour in its own column, and writes every column's order. */
  const move = (groupIndex: number, index: number, by: number) => {
    const order = groups[groupIndex].order;
    const to = index + by;
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    [next[index], next[to]] = [next[to], next[index]];
    onChange({ section_order: groups.flatMap((group, i) => (i === groupIndex ? next : group.order)) });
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
        {t("sections")}
      </Typography>
      {groups.map((group, groupIndex) => {
        const { order } = group;
        const captioned = groups.length > 1;
        return (
          <Box key={group.name} sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
            {captioned && (
              <Typography id={`${captionId}-${groupIndex}`} variant="caption" component="p" sx={{ m: 0, color: "text.secondary" }}>
                {columnLabel(group.name, t)}
              </Typography>
            )}
            <Box
              component="ul"
              aria-label={captioned ? undefined : t("sections")}
              aria-labelledby={captioned ? `${captionId}-${groupIndex}` : undefined}
              sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 0.75, position: "relative" }}
            >
              {order.map((key, index) => {
                const label = t(`sectionNames.${LABEL_KEYS[key as keyof typeof LABEL_KEYS]}`);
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
                      <Typography variant="caption" sx={{ fontFamily: theme.tokens.font.mono, color: "text.secondary" }}>
                        {count}
                        <Box component="span" sx={visuallyHidden}>
                          {" "}
                          {t("itemUnit", { count })}
                        </Box>
                      </Typography>
                    )}
                    <Box sx={{ flex: 1 }} />
                    <IconButton
                      size="small"
                      aria-label={t("moveUp", { label })}
                      aria-disabled={first || undefined}
                      onClick={() => move(groupIndex, index, -1)}
                      sx={{ opacity: first ? 0.4 : 1, cursor: first ? "default" : "pointer" }}
                    >
                      <ArrowUpwardIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={t("moveDown", { label })}
                      aria-disabled={last || undefined}
                      onClick={() => move(groupIndex, index, 1)}
                      sx={{ opacity: last ? 0.4 : 1, cursor: last ? "default" : "pointer" }}
                    >
                      <ArrowDownwardIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={required ? t("alwaysShown", { label }) : t("show", { label })}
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
          </Box>
        );
      })}
    </>
  );
}
