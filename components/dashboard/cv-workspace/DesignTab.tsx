"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { mutate } from "swr";
import isEqual from "lodash/isEqual";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { InspectorGroup } from "@/components/ui/Inspector";
import SliderRow from "@/components/ui/SliderRow";
import SwatchPicker, { type Swatch } from "@/components/ui/SwatchPicker";
import SwitchRow from "@/components/ui/SwitchRow";
import TemplateThumbnail from "@/components/dashboard/templates/TemplateThumbnail";
import { useDebouncedStyleChange } from "@/components/dashboard/editor/styleUtils";
import { AVAILABLE_FONTS } from "@/config/fonts";
import { humanizeKey } from "@/utils/styleControlUtils";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { useTemplates } from "@/hooks/useTemplates";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import type { StyleVariables, Template } from "@/types/style.types";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

type Primitive = string | number | boolean;
type Group = "typography" | "colors" | "layout";

interface StyleLeaf {
  path: string;
  label: string;
  value: Primitive;
}

const GROUPS: { key: Group; title: string }[] = [
  { key: "typography", title: "Typography" },
  { key: "colors", title: "Colors" },
  { key: "layout", title: "Layout" },
];

interface DesignControl {
  /**
   * The variables the control writes, by path. Templates name them
   * differently: the control uses the first path the template has, or every
   * one it has when `all` is set (the four page margins).
   */
  paths: string[];
  all?: boolean;
}

interface SliderControl extends DesignControl {
  label: string;
  /** pt and mm are lengths written in that unit; no unit is a plain number (line height). */
  unit?: "pt" | "mm";
  min: number;
  max: number;
  step: number;
  decimals?: number;
}

/** Each control of the Design tab and the variables it writes. */
export const DESIGN_CONTROLS = {
  bodyFont: { paths: ["typography.font_family.body"] },
  headingFont: { paths: ["typography.font_family.headings", "typography.font_family.name"], all: true },
  bodySize: {
    label: "Body size",
    paths: ["typography.font_size.body", "typography.font_size.body_text"],
    unit: "pt",
    min: 8,
    max: 14,
    step: 0.5,
  },
  nameSize: {
    label: "Name size",
    paths: ["typography.font_size.page_title", "typography.font_size.name", "typography.font_size.h1"],
    unit: "pt",
    min: 16,
    max: 40,
    step: 1,
  },
  headingSize: {
    label: "Heading size",
    paths: ["typography.font_size.section_header", "typography.font_size.section_headers", "typography.font_size.h2"],
    unit: "pt",
    min: 8,
    max: 20,
    step: 0.5,
  },
  lineHeight: {
    label: "Line height",
    paths: ["typography.line_spacing.paragraph", "typography.line_height.body"],
    min: 1,
    max: 2,
    step: 0.05,
    decimals: 2,
  },
  accent: { paths: ["colors.theme.accent", "colors.theme.primary_accent", "colors.theme.primary", "colors.primary"] },
  headingColor: { paths: ["colors.text.headings", "colors.text_primary"] },
  bodyColor: { paths: ["colors.text.body", "colors.text_body"] },
  margins: {
    label: "Page margins",
    paths: ["layout.page.margin_top", "layout.page.margin_right", "layout.page.margin_bottom", "layout.page.margin_left"],
    all: true,
    unit: "mm",
    min: 0,
    max: 30,
    step: 1,
  },
  sectionSpacing: {
    label: "Space between sections",
    paths: [
      "layout.spacing.between_sections",
      "layout.spacing.section_spacing",
      "layout.spacing_sections",
      "layout.margins.section_bottom",
    ],
    unit: "pt",
    min: 0,
    max: 36,
    step: 1,
  },
  bulletIndent: {
    label: "Bullet indent",
    paths: [
      "layout.spacing.list_indent",
      "layout.spacing.list_indentation",
      "layout.padding.highlights_list_left",
      "layout.spacing.highlights_list_indent",
      "layout.padding.highlights_list",
    ],
    unit: "pt",
    min: 0,
    max: 36,
    step: 1,
  },
  entryBreaks: { paths: ["layout.page.allow_item_breaks"] },
} satisfies Record<string, DesignControl | SliderControl>;

const TYPOGRAPHY_SLIDERS: SliderControl[] = [
  DESIGN_CONTROLS.bodySize,
  DESIGN_CONTROLS.nameSize,
  DESIGN_CONTROLS.headingSize,
  DESIGN_CONTROLS.lineHeight,
];
const LAYOUT_SLIDERS: SliderControl[] = [
  DESIGN_CONTROLS.margins,
  DESIGN_CONTROLS.sectionSpacing,
  DESIGN_CONTROLS.bulletIndent,
];

/** Accents that read well on paper. */
export const ACCENTS: Swatch[] = [
  { value: "#5d6775", name: "Slate" },
  { value: "#1f3a5f", name: "Navy" },
  { value: "#0f6e6e", name: "Teal" },
  { value: "#9a5600", name: "Ochre" },
  { value: "#5b2a6e", name: "Plum" },
  { value: "#9b1c1c", name: "Crimson" },
];

const font = (label: string) => AVAILABLE_FONTS.find((item) => item.label === label)?.value ?? label;

/** Body and heading fonts that go together, all from the fonts every CV can load. */
export const FONT_PAIRS = [
  { id: "serif", label: "Source Serif, Inter headings", body: font("Source Serif Pro"), headings: font("Inter") },
  { id: "sans", label: "Inter throughout", body: font("Inter"), headings: font("Inter") },
  { id: "display", label: "Playfair headings, Lato text", body: font("Lato"), headings: font("Playfair Display") },
  { id: "classic", label: "Merriweather headings, Open Sans text", body: font("Open Sans"), headings: font("Merriweather") },
  { id: "plex", label: "IBM Plex Serif headings, IBM Plex Sans text", body: font("IBM Plex Sans"), headings: font("IBM Plex Serif") },
];

const getAt = (node: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((value, key) => (value as Record<string, unknown> | null)?.[key], node);

const isPrimitive = (value: unknown): value is Primitive =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";

/** The paths of a control this template has: the first one, or all of them. */
function resolvePaths(control: DesignControl, template: unknown): string[] {
  const present = control.paths.filter((path) => isPrimitive(getAt(template, path)));
  return control.all ? present : present.slice(0, 1);
}

const POINTS_PER: Record<string, number> = { pt: 1, px: 0.75, mm: 72 / 25.4, cm: 720 / 25.4, in: 72, em: 12, rem: 12 };

/** A CSS length in points (unitless numbers are pixels), or null when it is not a length. */
function toPoints(value: unknown): number | null {
  const match = String(value).trim().match(/^(-?\d*\.?\d+)\s*(pt|px|mm|cm|in|em|rem)?$/);
  return match ? Number(match[1]) * POINTS_PER[match[2] ?? "px"] : null;
}

/** Every primitive variable under `node`, with a label from its path ("Font size body"). */
function leaves(node: unknown, base: string): StyleLeaf[] {
  if (typeof node !== "object" || node === null) return [];
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) => {
    const path = `${base}.${key}`;
    if (typeof value === "object" && value !== null) return leaves(value, path);
    if (!isPrimitive(value)) return [];
    const label = humanizeKey(path.split(".").slice(1).join(" ").toLowerCase());
    return [{ path, label, value }];
  });
}

/** The small mono label above a part of the panel. */
function PartLabel({ children }: { children: ReactNode }) {
  return (
    <Typography
      variant="caption"
      component="h3"
      sx={(theme) => ({
        m: 0,
        fontFamily: theme.tokens.font.mono,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        color: "text.secondary",
      })}
    >
      {children}
    </Typography>
  );
}

/** A page in miniature, for a template whose preview image is not ready yet: a name and three sections in lines. */
function MiniPage() {
  const bar = (width: string, color: "ink" | "muted" | "line", height = 2) => (
    <Box component="i" sx={(theme) => ({ display: "block", width, height, borderRadius: "1px", bgcolor: theme.tokens.paper[color] })} />
  );
  return (
    <Box sx={{ height: "100%", px: 1, pt: 0.875, display: "flex", flexDirection: "column", gap: "3px" }}>
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", mb: "3px" }}>
        {bar("44%", "ink", 4)}
        {bar("28%", "muted")}
      </Box>
      {[0, 1, 2].map((section) => (
        <Box key={section} sx={{ display: "flex", flexDirection: "column", gap: "2px", mb: "2px" }}>
          {bar("26%", "ink")}
          {bar("90%", "line")}
          {bar("74%", "line")}
        </Box>
      ))}
    </Box>
  );
}

/** One row of All variables: its name and a small mono field, applied on Enter or when it loses focus. */
function VariableRow({ leaf, onChange }: { leaf: StyleLeaf; onChange: (value: Primitive) => void }) {
  const [text, setText] = useState(String(leaf.value));
  const [seen, setSeen] = useState(leaf.value);
  if (leaf.value !== seen) {
    // The value changed (this field's change arrived, or an undo): show it, keeping the focus.
    setSeen(leaf.value);
    setText(String(leaf.value));
  }
  const apply = (text: string) => {
    if (text === String(leaf.value)) return;
    if (typeof leaf.value === "boolean") onChange(text.trim() === "true");
    else if (typeof leaf.value === "number" && text.trim() !== "" && !Number.isNaN(Number(text))) onChange(Number(text));
    else onChange(text);
  };
  return (
    <Box
      component="label"
      sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 96px", gap: 1, alignItems: "center" }}
    >
      <Typography variant="caption" sx={{ color: "text.primary", overflowWrap: "anywhere" }}>
        {leaf.label}
      </Typography>
      <Box
        component="input"
        value={text}
        spellCheck={false}
        onChange={(event) => setText((event.target as HTMLInputElement).value)}
        onBlur={() => apply(text)}
        onKeyDown={(event) => {
          if (event.key === "Enter") apply(text);
        }}
        sx={(theme) => ({
          boxSizing: "border-box",
          width: "100%",
          minWidth: 0,
          height: 28,
          px: 0.75,
          borderRadius: `${theme.tokens.radius.sm}px`,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.default",
          color: "text.primary",
          font: "inherit",
          typography: "caption",
          fontFamily: theme.tokens.font.mono,
          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 0 },
        })}
      />
    </Box>
  );
}

/** Styling a CV: changes go to its overrides, with the template picker, Save as my template and Reset. */
interface CvDesignProps {
  cv: CvWithTemplate;
  /** Applies changes to this CV (style overrides, template). */
  onChange: (updates: Partial<CvWithTemplate>) => void;
  /** Saves the CV (after Save as my template switches it to the new template). */
  onSave: () => Promise<void>;
  styles?: never;
  onStylesChange?: never;
  note?: never;
}

/** Styling a set of styles directly (a template's own): the variables only. */
interface StylesDesignProps {
  styles: StyleVariables;
  /** Called with every variable after a change. */
  onStylesChange: (styles: StyleVariables) => void;
  /** The line on top: what the changes apply to. */
  note: string;
  cv?: never;
  onChange?: never;
  onSave?: never;
}

export type DesignTabProps = CvDesignProps | StylesDesignProps;

/**
 * The look of a CV or a template: the template picker (for a CV), the
 * common settings as sliders, swatches and switches, and every variable in a
 * searchable list. For a CV, edits apply to this CV only, whatever the
 * template, until the user saves them as a template of their own.
 */
export default function DesignTab(props: DesignTabProps) {
  const cvProps = props.cv ? props : null;
  const cv = cvProps?.cv ?? null;
  const [query, setQuery] = useState("");
  const fontsLabelId = useId();
  const [saving, setSaving] = useState(false);
  // A template's styles as the tab opened with them: what "Template default" and the heading switch go back to.
  const [openedStyles] = useState(props.styles);
  // The copy Save as my template made before a later step failed, and the template it copies.
  const madeCopy = useRef<{ sourceId: string; copy: Template } | null>(null);
  const { templates = [] } = useTemplates({}, cv !== null);
  const { duplicateTemplate, updateTemplate } = useApiClient();
  const { showSnackbar } = useSnackbar();

  const givenStyles = props.styles ?? null;
  const templateStyles = cv?.template?.style_variables;
  const overrides = cv?.style_overrides;
  const styles = useMemo(
    () => givenStyles ?? getEffectiveStyles(templateStyles, overrides),
    [givenStyles, templateStyles, overrides]
  );
  // The template's own variables: which ones exist, and what Reset and "Template default" go back to.
  const base = (cv ? templateStyles : openedStyles) ?? styles;
  const { debouncedPathUpdate } = useDebouncedStyleChange(
    (next: Partial<StyleVariables>) =>
      props.cv ? props.onChange({ style_overrides: next }) : props.onStylesChange(next as StyleVariables),
    50,
    styles
  );

  const write = (paths: string[], value: Primitive) => paths.forEach((path) => debouncedPathUpdate(path, value));
  const paths = (control: DesignControl) => resolvePaths(control, base);
  const valueOf = (control: DesignControl) => {
    const [path] = paths(control);
    return path ? getAt(styles, path) : undefined;
  };

  // The variables the template has, with their values now.
  const all = useMemo(
    () =>
      GROUPS.flatMap((group) => leaves(base[group.key], group.key)).map((leaf) => {
        const value = getAt(styles, leaf.path);
        return isPrimitive(value) ? { ...leaf, value } : leaf;
      }),
    [base, styles]
  );
  const countIn = (group: Group) => all.filter((leaf) => leaf.path.startsWith(`${group}.`)).length;
  const search = query.trim().toLowerCase();
  const filtered = search
    ? all.filter((leaf) => `${leaf.label} ${leaf.path}`.toLowerCase().includes(search))
    : all;

  const templateName = cv?.template?.name ?? templates.find((item) => item.id === cv?.template_id)?.name ?? "the template";

  // ---- The controls ----

  const slider = (control: SliderControl) => {
    const targets = paths(control);
    if (targets.length === 0) return null;
    const raw = valueOf(control);
    const number =
      control.unit === undefined
        ? Number.parseFloat(String(raw))
        : (toPoints(raw) ?? Number.NaN) / (control.unit === "mm" ? 72 / 25.4 : 1);
    // Sides that differ (all four margins) show as mixed; moving the slider sets them all to one value.
    const mixed = new Set(targets.map((path) => toPoints(getAt(styles, path)) ?? String(getAt(styles, path)))).size > 1;
    const value = Number.isFinite(number)
      ? Math.min(control.max, Math.max(control.min, Math.round(number / control.step) * control.step))
      : control.min;
    return (
      <SliderRow
        key={control.label}
        label={control.label}
        value={Number(value.toFixed(2))}
        min={control.min}
        max={control.max}
        step={control.step}
        unit={control.unit}
        decimals={control.decimals}
        mixed={mixed}
        onChange={(next) => {
          const plain = Number(next.toFixed(2));
          write(targets, control.unit ? `${next}${control.unit}` : typeof raw === "number" ? plain : String(plain));
        }}
      />
    );
  };

  const bodyFontPaths = paths(DESIGN_CONTROLS.bodyFont);
  const headingFontPaths = paths(DESIGN_CONTROLS.headingFont);
  const first = (node: unknown, targets: string[]) => (targets[0] ? getAt(node, targets[0]) : undefined);
  const fonts = { body: first(styles, bodyFontPaths), headings: first(styles, headingFontPaths) };
  const baseFonts = { body: first(base, bodyFontPaths), headings: first(base, headingFontPaths) };
  const pair = FONT_PAIRS.find((item) => item.body === fonts.body && item.headings === fonts.headings);
  const fontChoice = isEqual(fonts, baseFonts) ? "" : (pair?.id ?? "custom");
  const chooseFonts = (id: string) => {
    const chosen = FONT_PAIRS.find((item) => item.id === id);
    const body = chosen?.body ?? baseFonts.body;
    const headings = chosen?.headings ?? baseFonts.headings;
    if (isPrimitive(body)) write(bodyFontPaths, body);
    if (isPrimitive(headings)) write(headingFontPaths, headings);
  };

  const accentPaths = paths(DESIGN_CONTROLS.accent);
  const headingColorPaths = paths(DESIGN_CONTROLS.headingColor);
  const accent = valueOf(DESIGN_CONTROLS.accent);
  const headingColor = valueOf(DESIGN_CONTROLS.headingColor);
  const sameColor = (a: unknown, b: unknown) =>
    typeof a === "string" && typeof b === "string" && a.trim().toLowerCase() === b.trim().toLowerCase();
  const accentHeadings = sameColor(accent, headingColor);
  const chooseAccent = (color: string) => {
    write(accentPaths, color);
    if (accentHeadings) write(headingColorPaths, color);
  };
  const setAccentHeadings = (on: boolean) => {
    if (on) {
      if (isPrimitive(accent)) write(headingColorPaths, accent);
      return;
    }
    // Off: the template's own heading colour, or the text colour when the template already used the accent.
    const own = first(base, headingColorPaths);
    const text = valueOf(DESIGN_CONTROLS.bodyColor);
    const color = !sameColor(own, accent) ? own : isPrimitive(text) ? text : "#000000";
    if (isPrimitive(color)) write(headingColorPaths, color);
  };

  const entryBreakPaths = paths(DESIGN_CONTROLS.entryBreaks);

  // ---- The CV's template ----

  const switchTemplate = (templateId: string) => {
    const template = templates.find((item) => item.id === templateId);
    if (!template || templateId === cv?.template_id) return;
    cvProps?.onChange({ template_id: template.id, template, style_overrides: {} });
  };
  const checkedTemplate = templates.findIndex((item) => item.id === cv?.template_id);

  /** Arrow keys move the choice to the next or previous template, and the focus with it. */
  const handleTemplateKeys = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (Math.max(checkedTemplate, 0) + step + templates.length) % templates.length;
    switchTemplate(templates[next].id);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };

  const saveAsTemplate = async () => {
    const templateId = cvProps?.cv.template_id;
    if (!cvProps || !templateId) return;
    setSaving(true);
    try {
      // A retry reuses the copy already made (the CV may already use it) instead of making a second one.
      const made = madeCopy.current;
      const reuse = made && (made.sourceId === templateId || made.copy.id === templateId) ? made : null;
      let copy = reuse?.copy;
      if (!copy) {
        const response = await duplicateTemplate(templateId, { name: `${templateName} (mine)` });
        copy = ((response as { data?: Template })?.data ?? response) as Template;
      }
      madeCopy.current = { sourceId: reuse?.sourceId ?? templateId, copy };
      await updateTemplate(copy.id, { style_variables: styles });
      cvProps.onChange({ template_id: copy.id, template: { ...copy, style_variables: styles }, style_overrides: {} });
      await cvProps.onSave();
      madeCopy.current = null;
      mutate((key) => typeof key === "string" && key.includes("/api/v1/templates"), undefined, { revalidate: true });
      showSnackbar(`Saved as "${copy.name}". This CV now uses it.`, "success");
    } catch {
      showSnackbar("Could not save the template. Try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Box
        sx={(theme) => ({
          px: 1.5,
          py: 1.25,
          borderRadius: `${theme.tokens.radius.md}px`,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
          typography: "body2",
          color: "text.secondary",
          "& b": { color: "text.primary", fontWeight: 600 },
        })}
      >
        {cv ? (
          <>
            Styling <b>this CV</b>, based on <b>{templateName}</b>. Changes stay on this CV until you save them as a
            template.
          </>
        ) : (
          props.note
        )}
      </Box>

      {cv && templates.length > 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <PartLabel>Template</PartLabel>
          <Box
            role="radiogroup"
            aria-label="Template"
            onKeyDown={handleTemplateKeys}
            sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1 }}
          >
            {templates.map((template, index) => {
              const checked = template.id === cv.template_id;
              return (
                <Box
                  component="button"
                  type="button"
                  role="radio"
                  key={template.id}
                  aria-checked={checked}
                  tabIndex={checked || (checkedTemplate === -1 && index === 0) ? 0 : -1}
                  onClick={() => switchTemplate(template.id)}
                  sx={(theme) => ({
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    gap: 0.625,
                    minWidth: 0,
                    p: 0.75,
                    borderRadius: `${theme.tokens.radius.md}px`,
                    border: 1,
                    borderColor: checked ? "primary.main" : "divider",
                    boxShadow: checked ? `0 0 0 1px ${theme.palette.primary.main}` : "none",
                    bgcolor: "background.paper",
                    color: "text.primary",
                    cursor: "pointer",
                    font: "inherit",
                    typography: "caption",
                    textAlign: "center",
                    transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                    "&:hover": { borderColor: checked ? "primary.main" : "primary.line" },
                    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
                  })}
                >
                  <Box
                    aria-hidden
                    sx={(theme) => ({
                      height: 56,
                      borderRadius: "4px",
                      overflow: "hidden",
                      bgcolor: theme.tokens.paper.bg,
                      "& img": { objectPosition: "top" },
                      "& .MuiSvgIcon-root": { display: "none" },
                      "& .MuiTypography-root": { display: "none" },
                    })}
                  >
                    {template.thumbnailUrl || template.preview_image_url ? (
                      <TemplateThumbnail template={template} variant="image" />
                    ) : (
                      <MiniPage />
                    )}
                  </Box>
                  <Box
                    component="span"
                    sx={{
                      display: "-webkit-box",
                      WebkitBoxOrient: "vertical",
                      WebkitLineClamp: 2,
                      overflow: "hidden",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {template.name}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      <InspectorGroup title="Typography" count={countIn("typography")} defaultOpen>
        {(bodyFontPaths.length > 0 || headingFontPaths.length > 0) && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Typography id={fontsLabelId} variant="body2" component="span">
              Fonts
            </Typography>
            <TextField
              select
              size="small"
              value={fontChoice}
              onChange={(event) => chooseFonts(event.target.value)}
              slotProps={{ select: { displayEmpty: true, labelId: fontsLabelId } }}
            >
              <MenuItem value="">Template default</MenuItem>
              {FONT_PAIRS.map((item) => (
                <MenuItem key={item.id} value={item.id}>
                  {item.label}
                </MenuItem>
              ))}
              {fontChoice === "custom" && (
                <MenuItem value="custom" disabled>
                  Your own fonts
                </MenuItem>
              )}
            </TextField>
          </Box>
        )}
        {TYPOGRAPHY_SLIDERS.map(slider)}
      </InspectorGroup>

      <InspectorGroup title="Colors" count={countIn("colors")} defaultOpen>
        {accentPaths.length > 0 && (
          <SwatchPicker
            label="Accent"
            swatches={ACCENTS}
            value={typeof accent === "string" ? accent : null}
            onChange={chooseAccent}
          />
        )}
        {accentPaths.length > 0 && headingColorPaths.length > 0 && (
          <SwitchRow label="Use the accent for section headings" checked={accentHeadings} onChange={setAccentHeadings} />
        )}
        {accentPaths.length === 0 && (
          <Typography variant="caption" color="text.secondary">
            This template has no accent colour. Its colours are under All variables.
          </Typography>
        )}
      </InspectorGroup>

      <InspectorGroup title="Layout" count={countIn("layout")}>
        {LAYOUT_SLIDERS.map(slider)}
        {entryBreakPaths.length > 0 && (
          <SwitchRow
            label="Let entries break across pages"
            checked={valueOf(DESIGN_CONTROLS.entryBreaks) === true}
            onChange={(on) => write(entryBreakPaths, on)}
          />
        )}
      </InspectorGroup>

      <InspectorGroup title="All variables" count={all.length}>
        <TextField
          size="small"
          placeholder="Search variables"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          slotProps={{ htmlInput: { "aria-label": "Search variables" } }}
        />
        <Box sx={{ display: "grid", gap: 0.75 }}>
          {filtered.map((leaf) => (
            <VariableRow key={leaf.path} leaf={leaf} onChange={(value) => write([leaf.path], value)} />
          ))}
        </Box>
        {filtered.length === 0 && (
          <Typography variant="caption" color="text.secondary">
            No variable matches.
          </Typography>
        )}
      </InspectorGroup>

      {cvProps && (
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button size="small" variant="outlined" onClick={saveAsTemplate} disabled={saving || !cvProps.cv.template_id}>
            {saving ? "Saving..." : "Save as my template"}
          </Button>
          <Button size="small" variant="text" color="inherit" onClick={() => cvProps.onChange({ style_overrides: {} })}>
            Reset to {templateName}
          </Button>
        </Box>
      )}
    </>
  );
}
