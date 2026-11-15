"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import isEqual from "lodash/isEqual";
import { mutate } from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import Skeleton from "@mui/material/Skeleton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import SearchIcon from "@mui/icons-material/Search";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import Tooltip from "@mui/material/Tooltip";
import { ErrorAlert } from "@/components/ui/ErrorComponents";
import { InspectorGroup } from "@/components/ui/Inspector";
import InlineConfirm from "@/components/ui/InlineConfirm";
import SelectRow from "@/components/ui/SelectRow";
import SliderRow from "@/components/ui/SliderRow";
import SwitchRow from "@/components/ui/SwitchRow";
import type { ColorPreset } from "@/components/ui/ColorPicker";
import type { Swatch } from "@/components/ui/SwatchPicker";
import CvPhotoGroup from "./CvPhotoGroup";
import TemplateThumbnail from "@/components/dashboard/templates/TemplateThumbnail";
import BrowseTemplatesDialog from "@/components/dashboard/templates/gallery/BrowseTemplatesDialog";
import TemplatePickerBox, { type PickerTile } from "@/components/dashboard/templates/gallery/TemplatePickerBox";
import { useTemplatePicker, type TemplateChoice } from "@/components/dashboard/templates/gallery/useTemplatePicker";
import { warningNoteSx } from "@/components/dashboard/templates/TemplateCheckNote";
import { fieldLabel } from "@/components/dashboard/templates/fieldLabel";
import { DynamicStyleControl } from "@/components/dashboard/editor/controls";
import { useDebouncedStyleChange } from "@/components/dashboard/editor/styleUtils";
import type { CommonTranslator } from "@/lib/englishCommon";
import { getControlType, humanizeKey, parseUnitValue, type StyleControlConfig } from "@/utils/styleControlUtils";
import { parseColor, toHex } from "@/utils/color";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { AVAILABLE_FONTS } from "@/config/fonts";
import { templateKey } from "@/hooks/useTemplateData";
import { revalidateTemplateLists } from "@/hooks/useTemplates";
import { swrFetcher } from "@/lib/swrFetchers";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import type { StyleVariables, Template } from "@/types/style.types";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

type Primitive = string | number | boolean;

/** One variable of the template, with its control. */
interface Field {
  path: string;
  label: string;
  /** What the search looks in: the group, the section, the label and the path. */
  terms: string;
  config: StyleControlConfig;
  /** The template's own value: slider ranges come from it, so they stay put while the value moves. */
  base: Primitive;
}

/** The variables under one key of a group ("Font size"), or the group's own ones (no title). */
interface Section {
  key: string;
  title: string | null;
  fields: Field[];
}

/** A top-level group of the variable tree ("Typography"). */
interface Group {
  key: string;
  title: string;
  sections: Section[];
}

/** The translator of the `cv.design` messages. */
type DesignT = ReturnType<typeof useTranslations<"cv.design">>;

/** The groups the Design tab shows first, in this order; any others follow, in the template's order. */
const GROUP_ORDER = ["typography", "colors", "layout"];
/** The groups the messages name (`design.groups`). */
const GROUP_TITLES = new Set(["typography", "colors", "layout", "scene"]);
/** The sections each group shows first, in this order; any others follow, then the group's own variables as Other. */
const SECTION_ORDER: Record<string, string[]> = {
  typography: ["font_family", "font_size", "font_weight", "line_height", "line_spacing", "letter_spacing"],
  colors: ["theme", "text", "background"],
  layout: ["page", "spacing", "margins", "padding", "sizing"],
};
/** Clearer names than the variable's own, by path: the key of the name in `design.variableNames`. */
const VARIABLE_NAMES = {
  "layout.page.allow_item_breaks": "allowItemBreaks",
  "layout.page.allow_section_breaks": "allowSectionBreaks",
} as const;
const DEFAULT_OPEN: Record<string, boolean> = { typography: true, colors: true };

/** The accent and the heading colour, as templates name them: the "Use the accent for section headings" switch. */
const ACCENT_PATHS = ["colors.theme.accent", "colors.theme.primary_accent", "colors.theme.primary", "colors.primary"];
const HEADING_COLOR_PATHS = ["colors.text.headings", "colors.text_primary"];
const BODY_COLOR_PATHS = ["colors.text.body", "colors.text_body"];
/** The four page margins: the "All margins" slider. */
const MARGIN_PATHS = ["top", "right", "bottom", "left"].map((side) => `layout.page.margin_${side}`);

/** The fonts that set the body and the headings (and the name, when the template has it). */
const BODY_FONT_PATHS = ["typography.font_family.body"];
const HEADING_FONT_PATHS = ["typography.font_family.headings", "typography.font_family.name"];

const font = (label: string) => AVAILABLE_FONTS.find((item) => item.label === label)?.value ?? label;

/** Body and heading fonts that go together, all from the fonts every CV can load; `id` is also the key of its name in `design.fontPairs`. */
export const FONT_PAIRS = [
  { id: "serif", body: font("Source Serif Pro"), headings: font("Inter") },
  { id: "sans", body: font("Inter"), headings: font("Inter") },
  { id: "display", body: font("Lato"), headings: font("Playfair Display") },
  { id: "classic", body: font("Open Sans"), headings: font("Merriweather") },
  { id: "plex", body: font("IBM Plex Sans"), headings: font("IBM Plex Serif") },
] as const;

/** Accents that read well on paper, offered by every colour's picker; `key` is the key of the name in `design.accentNames`. */
export const ACCENTS = [
  { value: "#5d6775", key: "slate" },
  { value: "#1f3a5f", key: "navy" },
  { value: "#0f6e6e", key: "teal" },
  { value: "#9a5600", key: "ochre" },
  { value: "#5b2a6e", key: "plum" },
  { value: "#9b1c1c", key: "crimson" },
] as const;

const getAt = (node: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((value, key) => (value as Record<string, unknown> | null)?.[key], node);

const isPrimitive = (value: unknown): value is Primitive =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A variable's key as a label in sentence case: "section_headers" is "Section headers", "h1" is "Heading 1". */
function readable(key: string): string {
  const text = humanizeKey(key.replace(/^h([1-6])$/i, "heading $1")).toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Every primitive under `node`, with its path and the keys below `node` that lead to it. */
function leavesOf(node: Record<string, unknown>, base: string, keys: string[] = []): { path: string; keys: string[]; value: Primitive }[] {
  return Object.entries(node).flatMap(([key, value]) => {
    const path = `${base}.${key}`;
    if (isObject(value)) return leavesOf(value, path, [...keys, key]);
    return isPrimitive(value) ? [{ path, keys: [...keys, key], value }] : [];
  });
}

/** Keys in the given order first, then the rest in their own order. */
const ordered = (keys: string[], first: string[]) => [
  ...first.filter((key) => keys.includes(key)),
  ...keys.filter((key) => !first.includes(key)),
];

/**
 * The template's variables as the Style Editor grouped them: a group for each
 * top-level key, a section for each key under it, in a sensible order, with
 * readable labels. `rangeSource` holds the template's own values.
 */
function buildGroups(tree: Record<string, unknown>, rangeSource: unknown, t: DesignT, tCommon: CommonTranslator): Group[] {
  /** A section's name: the message when the messages name it, else made from its key. */
  const sectionName = (key: string) => {
    const message = `sections.${key.replace(/_([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())}` as Parameters<DesignT>[0];
    return t.has(message) ? t(message) : readable(key);
  };
  const otherTitle = t("groups.other");
  const field = (path: string, label: string, value: Primitive, groupTitle: string, sectionTitle: string | null): Field => {
    const own = getAt(rangeSource, path);
    const base = isPrimitive(own) ? own : value;
    const key = path.split(".").at(-1) ?? path;
    const name = path in VARIABLE_NAMES ? t(`variableNames.${VARIABLE_NAMES[path as keyof typeof VARIABLE_NAMES]}`) : label;
    return {
      path,
      label: name,
      terms: `${groupTitle} ${sectionTitle ?? ""} ${name} ${path.replace(/[._]/g, " ")}`.toLowerCase(),
      config: getControlType(key, base, path, tCommon),
      base,
    };
  };

  const groups: Group[] = [];
  const loose: Field[] = [];
  for (const groupKey of ordered(Object.keys(tree), GROUP_ORDER)) {
    const node = tree[groupKey];
    if (!isObject(node)) {
      if (isPrimitive(node)) loose.push(field(groupKey, readable(groupKey), node, otherTitle, null));
      continue;
    }
    const title = GROUP_TITLES.has(groupKey) ? t(`groups.${groupKey as "typography" | "colors" | "layout" | "scene"}`) : readable(groupKey);
    const named = ordered(
      Object.keys(node).filter((key) => isObject(node[key])),
      SECTION_ORDER[groupKey] ?? []
    );
    const sections: Section[] = named.map((key) => {
      const sectionTitle = sectionName(key);
      return {
        key,
        title: sectionTitle,
        fields: leavesOf(node[key] as Record<string, unknown>, `${groupKey}.${key}`).map((leaf) =>
          field(leaf.path, readable(leaf.keys.join(" ")), leaf.value, title, sectionTitle)
        ),
      };
    });
    const own = Object.entries(node).filter(([, value]) => isPrimitive(value)) as [string, Primitive][];
    if (own.length > 0) {
      const ownTitle = sections.length > 0 ? otherTitle : null;
      sections.push({
        key: "",
        title: ownTitle,
        fields: own.map(([key, value]) => field(`${groupKey}.${key}`, readable(key), value, title, ownTitle)),
      });
    }
    const kept = sections.filter((section) => section.fields.length > 0);
    if (kept.length > 0) groups.push({ key: groupKey, title, sections: kept });
  }
  if (loose.length > 0) groups.push({ key: "", title: otherTitle, sections: [{ key: "", title: null, fields: loose }] });
  return groups;
}

/** A page in miniature, for a template whose preview image is not ready yet: a name and five sections in lines. */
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
      {[0, 1, 2, 3, 4].map((section) => (
        <Box key={section} sx={{ display: "flex", flexDirection: "column", gap: "2px", mb: "2px" }}>
          {bar("26%", "ink")}
          {bar("90%", "line")}
          {bar("74%", "line")}
        </Box>
      ))}
    </Box>
  );
}

/** The next page loads when the list ends within about a row of the box. */
const TEMPLATE_ROW_MARGIN = 240;

/** Template picker layout in px: padding in the grid, gap between tiles, the tile's padding and border, the gap and the name under its page. */
const PICKER_PADDING = 8;
const PICKER_GAP = 8;
const TILE_FRAME = 14;
const TILE_GAP = 5;
/** Room for the name and, on a most used tile, its "N CVs" line; and for the "Your most used" heading with its gap. */
const TILE_CAPTION = 40;
const PICKER_HEADING = 24;

/** Height of one tile's A4 page (210 x 297) in the width of the bordered box (`cqw`), two tiles to a row. */
const pageHeight = `((100cqw - ${2 * PICKER_PADDING + PICKER_GAP}px) / 2 - ${TILE_FRAME}px) * 297 / 210`;
/** Height of one whole row of tiles. */
const tileRowHeight = `(${pageHeight} + ${TILE_FRAME + TILE_GAP + TILE_CAPTION}px)`;
/**
 * Height of the box: the heading, one whole row of tiles and the top third of
 * the next, so the cut row shows it scrolls. It follows the box's width, so it
 * holds in a docked panel and on a phone.
 */
const TEMPLATE_BOX_MAX_HEIGHT = `calc(${tileRowHeight} * 4 / 3 + ${2 * PICKER_PADDING + PICKER_GAP + PICKER_HEADING}px)`;

/**
 * The small marks in the top left corner of a template's tile: a warning when the
 * template leaves out CV fields (first), a camera when it has a photo spot. They
 * sit beside the thumbnail, not inside it, whose icons are hidden; the tile's
 * accessible name says the same.
 */
function TemplateMarks({ hasPhotoSpot, missing }: { hasPhotoSpot: boolean; missing: number }) {
  const t = useTranslations("cv.design");
  if (!hasPhotoSpot && missing === 0) return null;
  const mark = (theme: Theme) => ({
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 18,
    height: 18,
    borderRadius: `${theme.tokens.radius.sm}px`,
  });
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        position: "absolute",
        top: theme.spacing(1),
        left: theme.spacing(1),
        display: "flex",
        gap: 0.5,
      })}
    >
      {missing > 0 && (
        <Tooltip title={t("leavesOut", { count: missing })}>
          <Box
            component="span"
            sx={(theme) => ({
              ...mark(theme),
              bgcolor: theme.palette.warning.soft,
              border: 1,
              borderColor: theme.palette.warning.line,
              color: theme.palette.warning.text,
              typography: "caption",
              fontWeight: 700,
              lineHeight: 1,
            })}
          >
            !
          </Box>
        </Tooltip>
      )}
      {hasPhotoSpot && (
        <Tooltip title={t("hasPhotoSpot")}>
          <Box
            component="span"
            sx={(theme) => ({
              ...mark(theme),
              bgcolor: "background.alternate",
              color: "text.secondary",
              "& svg": { fontSize: theme.typography.pxToRem(12) },
            })}
          >
            <PhotoCameraOutlinedIcon fontSize="inherit" />
          </Box>
        </Tooltip>
      )}
    </Box>
  );
}

/** One section of a group: its title over its controls, with a hairline above when another section precedes it. */
function SectionBlock({ id, title, children }: { id: string; title: string | null; children: ReactNode }) {
  return (
    <Box
      role={title ? "group" : undefined}
      aria-labelledby={title ? id : undefined}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        "& + &": { pt: 1.75, borderTop: 1, borderColor: "divider" },
      }}
    >
      {title && (
        <Typography
          id={id}
          variant="eyebrow"
          component="h4"
          sx={{
            color: "text.secondary",
            m: 0
          }}>
          {title}
        </Typography>
      )}
      {children}
    </Box>
  );
}

/** What goes with a change: whether it makes its own history entry. */
export interface ChangeOptions {
  history: boolean;
}

/** Styling a CV: changes go to its overrides, with the template picker, Save as my template and Reset. */
interface CvDesignProps {
  cv: CvWithTemplate;
  /**
   * Applies changes to this CV (style overrides, template). `history: false`
   * marks a change that continues a drag whose first step already made the
   * history entry.
   */
  onChange: (updates: Partial<CvWithTemplate>, options?: ChangeOptions) => void;
  /** Saves the CV (after Save as my template switches it to the new template). */
  onSave: () => Promise<void>;
  /** Moves on each time something outside asks for the Photo group (the photo pill's Adjust): it opens and scrolls into view. */
  photoRequest?: number;
  /** Called after the photo or its framing changed: the CV may have moved back to draft on the server. */
  onPhotoChanged?: () => Promise<unknown> | void;
  styles?: never;
  refreshKey?: never;
  onStylesChange?: never;
  note?: never;
  notice?: never;
}

/** Styling a set of styles directly (a template's own): the variables only. */
interface StylesDesignProps {
  styles: StyleVariables;
  /** Changes when the template is replaced by a new version of its own (Curri changed it), not by an edit or a catch-up with the server: the template's own values are then taken again. */
  refreshKey?: number;
  /** Called with every variable after a change (`options` as for a CV's `onChange`). */
  onStylesChange: (styles: StyleVariables, options?: ChangeOptions) => void;
  /** The line on top: what the changes apply to. */
  note: string;
  /** Goes above everything else in the tab: what the server found in the template (`TemplateCheckNote`). */
  notice?: ReactNode;
  cv?: never;
  onChange?: never;
  onSave?: never;
  photoRequest?: never;
  onPhotoChanged?: never;
}

export type DesignTabProps = CvDesignProps | StylesDesignProps;

/**
 * The look of a CV or a template: the template picker (for a CV), then every
 * variable of the template in its groups (Typography, Colors, Spacing and
 * layout, then any others), each with its own control, and a search across
 * them. For a CV, edits apply to this CV only, whatever the template, until
 * the user saves them as a template of their own.
 */
export default function DesignTab(props: DesignTabProps) {
  const t = useTranslations("cv.design");
  const tCommon = useTranslations("common");
  const tPicker = useTranslations("cv.templatePicker");
  const tFields = useTranslations("cv.fieldLabels");
  const extraTerms = { accent: t("searchTerms.accent"), margins: t("searchTerms.margins"), pairing: t("searchTerms.pairing") };
  const cvProps = props.cv ? props : null;
  const cv = cvProps?.cv ?? null;
  const idBase = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>(DEFAULT_OPEN);
  // The groups open before a search opened the ones it matches: where clearing the search goes back to.
  const openBeforeSearch = useRef<Record<string, boolean> | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const photoRef = useRef<HTMLDivElement>(null);
  const [seenPhotoRequest, setSeenPhotoRequest] = useState(0);
  const photoRequest = cvProps?.photoRequest ?? 0;
  // Adjusted while rendering, like the styles below: the request opens the group once.
  if (photoRequest !== seenPhotoRequest) {
    setSeenPhotoRequest(photoRequest);
    if (photoRequest > 0) setPhotoOpen(true);
  }
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const resetRef = useRef<HTMLButtonElement>(null);
  // A template's styles as the tab opened with them: slider ranges and the heading switch go back to them.
  const [opened, setOpened] = useState({ styles: props.styles, key: props.refreshKey });
  // Adjusted while rendering, not in an effect, so the tab keeps its open groups and search and renders once.
  if (opened.key !== props.refreshKey) setOpened({ styles: props.styles, key: props.refreshKey });
  const openedStyles = opened.styles;
  // The copy Save as my template made before a later step failed, and the template it copies.
  const madeCopy = useRef<{ sourceId: string; copy: Template } | null>(null);
  // This CV's template first, then the most used and the rest a page at a time; the search finds any.
  const picker = useTemplatePicker(cv?.template_id ?? null, cv !== null);
  const templates = picker.templates;
  const [browsing, setBrowsing] = useState(false);
  const latestSwitch = useRef<string | null>(null);
  const { duplicateTemplate, updateTemplate } = useApiClient();
  const { showSnackbar } = useSnackbar();

  const givenStyles = props.styles ?? null;
  const templateStyles = cv?.template?.style_variables;
  const overrides = cv?.style_overrides;
  const styles = useMemo(
    () => givenStyles ?? getEffectiveStyles(templateStyles, overrides),
    [givenStyles, templateStyles, overrides]
  );
  // The template's own values: what slider ranges, presets and the heading switch go by.
  const base = (cv ? templateStyles : openedStyles) ?? styles;
  // The variables shown: the template's own (a CV's effective styles also hold defaults the template does not use).
  const tree = (cv ? templateStyles : styles) ?? styles;
  // One history entry per gesture (a drag, a typed value, a choice): the key of the one in progress, null
  // between gestures. Its first change makes the entry; the rest continue it. Pressing or releasing a key
  // or the pointer anywhere ends it, so a change still waiting on the short delay after the release joins it.
  const gestureKey = useRef<string | null>(null);
  const startsEntry = useRef(false);
  useEffect(() => {
    const end = () => {
      gestureKey.current = null;
    };
    const events = ["pointerup", "pointercancel", "keyup"] as const;
    events.forEach((name) => document.addEventListener(name, end, true));
    return () => events.forEach((name) => document.removeEventListener(name, end, true));
  }, []);
  const { debouncedPathUpdate } = useDebouncedStyleChange(
    (next: Partial<StyleVariables>) => {
      const options = { history: startsEntry.current };
      startsEntry.current = false;
      if (props.cv) props.onChange({ style_overrides: next }, options);
      else props.onStylesChange(next as StyleVariables, options);
    },
    50,
    styles
  );
  const write = (path: string, value: Primitive, key = path) => {
    if (gestureKey.current !== key) {
      gestureKey.current = key;
      startsEntry.current = true;
    }
    debouncedPathUpdate(path, value);
  };

  const groups = useMemo(() => buildGroups(tree as unknown as Record<string, unknown>, base, t, tCommon), [tree, base, t, tCommon]);

  // ---- The extras: the accent for headings, all four margins ----

  const present = (paths: string[]) => paths.find((path) => isPrimitive(getAt(tree, path)));
  const accentPath = present(ACCENT_PATHS);
  const headingPath = present(HEADING_COLOR_PATHS);
  const sameColor = (a: unknown, b: unknown) =>
    typeof a === "string" && typeof b === "string" && a.trim().toLowerCase() === b.trim().toLowerCase();
  const accent = accentPath ? getAt(styles, accentPath) : undefined;
  const accentHeadings = !!headingPath && sameColor(accent, getAt(styles, headingPath));
  const setAccentHeadings = (on: boolean) => {
    if (!headingPath) return;
    if (on) {
      if (isPrimitive(accent)) write(headingPath, accent);
      return;
    }
    // Off: the template's own heading colour, or the text colour when the template already used the accent.
    const own = getAt(base, headingPath);
    const bodyPath = present(BODY_COLOR_PATHS);
    const text = bodyPath ? getAt(styles, bodyPath) : undefined;
    const color = !sameColor(own, accent) ? own : isPrimitive(text) ? text : "#000000";
    if (isPrimitive(color)) write(headingPath, color);
  };

  const margins = MARGIN_PATHS.map((path) =>
    isPrimitive(getAt(tree, path)) ? parseUnitValue(String(getAt(styles, path)).trim()) : null
  );
  const marginConfig = useMemo(() => {
    const top = getAt(base, MARGIN_PATHS[0]);
    return isPrimitive(top) ? getControlType("margin_top", top, MARGIN_PATHS[0], tCommon) : null;
  }, [base, tCommon]);
  const allMargins = margins.every((margin) => margin !== null) && marginConfig?.type === "SLIDER_UNIT";

  const bodyFontPaths = BODY_FONT_PATHS.filter((path) => isPrimitive(getAt(tree, path)));
  const headingFontPaths = HEADING_FONT_PATHS.filter((path) => isPrimitive(getAt(tree, path)));
  const hasPairing = bodyFontPaths.length > 0 || headingFontPaths.length > 0;
  const fontsOf = (node: unknown) => ({ body: getAt(node, bodyFontPaths[0] ?? ""), headings: getAt(node, headingFontPaths[0] ?? "") });
  const fonts = fontsOf(styles);
  const baseFonts = fontsOf(base);
  const pairChoice = isEqual(fonts, baseFonts)
    ? ""
    : (FONT_PAIRS.find((pair) => pair.body === fonts.body && pair.headings === fonts.headings)?.id ?? "custom");
  /** A pairing sets the body font and the heading font (the name's too); "" goes back to the template's own. */
  const choosePairing = (id: string) => {
    if (id === "custom") return;
    const chosen = FONT_PAIRS.find((pair) => pair.id === id);
    const body = chosen?.body ?? baseFonts.body;
    const headings = chosen?.headings ?? baseFonts.headings;
    if (isPrimitive(body)) bodyFontPaths.forEach((path) => write(path, body, "fonts"));
    if (isPrimitive(headings)) headingFontPaths.forEach((path) => write(path, headings, "fonts"));
  };

  const change = (path: string, value: Primitive) => {
    write(path, value);
    // While the headings use the accent, a new accent goes to both.
    if (path === accentPath && accentHeadings && headingPath) write(headingPath, value, path);
  };

  // ---- Presets for every colour: the accents, then the template's own colours ----

  const presets = useMemo<ColorPreset[]>(() => {
    const accents: Swatch[] = ACCENTS.map((accent) => ({ value: accent.value, name: t(`accentNames.${accent.key}`) }));
    const seen = new Set<string>(ACCENTS.map((swatch) => swatch.value));
    const own: Swatch[] = [];
    for (const group of groups) {
      for (const section of group.sections) {
        for (const item of section.fields) {
          const color = item.config.type === "COLOR" ? parseColor(String(item.base)) : null;
          if (!color || color.a < 1) continue;
          const hex = toHex(color);
          if (seen.has(hex)) continue;
          seen.add(hex);
          own.push({ value: hex, name: section.title ? `${section.title} ${item.label.toLowerCase()}` : item.label });
        }
      }
    }
    return [
      { label: t("presets.accents"), swatches: accents },
      { label: t("presets.thisTemplate"), swatches: own },
    ];
  }, [groups, t]);

  // ---- Search ----

  const search = query.trim().toLowerCase();
  /** A group's sections with the fields and extras `term` matches, leaving out sections with none. */
  const sectionsFor = (group: Group, term: string) => {
    const matches = (terms: string) => !term || terms.includes(term);
    return group.sections
      .map((section) => ({
        section,
        fields: section.fields.filter((item) => matches(item.terms)),
        // The font pairing tops the typography's first section, the accent switch the colours' first,
        // and All margins the page section.
        fontPairing: group.key === "typography" && section === group.sections[0] && hasPairing && matches(extraTerms.pairing),
        accentSwitch:
          group.key === "colors" && section === group.sections[0] && !!accentPath && !!headingPath && matches(extraTerms.accent),
        allMargins: group.key === "layout" && section.key === "page" && allMargins && matches(extraTerms.margins),
      }))
      .filter((shown) => shown.fields.length > 0 || shown.fontPairing || shown.accentSwitch || shown.allMargins);
  };
  const shownSections = (group: Group) => sectionsFor(group, search);

  const handleSearch = (text: string) => {
    setQuery(text);
    const term = text.trim().toLowerCase();
    if (!term) {
      if (openBeforeSearch.current) setOpen(openBeforeSearch.current);
      openBeforeSearch.current = null;
      return;
    }
    openBeforeSearch.current ??= open;
    // Open the groups with a match (an extra's too), close the others.
    setOpen(Object.fromEntries(groups.map((group) => [group.key, sectionsFor(group, term).length > 0])));
  };

  const templateName = cv?.template?.name ?? templates.find((item) => item.id === cv?.template_id)?.name ?? t("templateFallback");

  // ---- The CV's template ----

  // The list carries no styles, so the CV gets the whole template, fetched by its id.
  // `latestSwitch` is the choice still loading, or null: clicking the checked tile cancels a choice on its way.
  const switchTemplate = async (templateId: string) => {
    if (templateId === cv?.template_id) {
      latestSwitch.current = null;
      return;
    }
    latestSwitch.current = templateId;
    try {
      const template = (await swrFetcher(templateKey(templateId))) as Template;
      void mutate(templateKey(templateId), template, { revalidate: false });
      // A later choice made while this one loaded wins.
      if (latestSwitch.current !== templateId) return;
      latestSwitch.current = null;
      cvProps?.onChange({ template_id: template.id, template, style_overrides: {} });
    } catch {
      if (latestSwitch.current !== templateId) return;
      latestSwitch.current = null;
      showSnackbar(t("switchFailed"), "error");
    }
  };
  const checkedTemplate = templates.findIndex((item) => item.id === cv?.template_id);
  // The chosen template may be on no loaded page: it is fetched by its id, and the CV holds it once switched.
  const checked: Partial<TemplateChoice> | undefined = templates[checkedTemplate] ?? (cv?.template as Partial<Template> | undefined);
  const hasPhotoSpot = !!checked?.has_photo_spot;
  useEffect(() => {
    const group = photoRef.current;
    if (photoRequest === 0 || !group) return;
    // The group grows as it opens and its photo loads, so it comes into view each time it does.
    const bringIntoView = () => group.scrollIntoView?.({ block: "start" });
    bringIntoView();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(bringIntoView);
    observer.observe(group);
    const stop = setTimeout(() => observer.disconnect(), 1500);
    return () => {
      clearTimeout(stop);
      observer.disconnect();
    };
  }, [photoRequest, hasPhotoSpot]);
  // The CV fields the checked template does not show.
  const leftOut = checked?.check?.missing_fields ?? [];
  /** The tile's accessible name: the template's, then what its marks and its count of CVs say. */
  const tileName = (template: TemplateChoice, cvCount: number | undefined) => {
    const missing = template.check?.missing_fields.length ?? 0;
    const notes = [
      template.has_photo_spot && t("hasPhotoSpot"),
      missing > 0 && t("leavesOut", { count: missing }),
      cvCount !== undefined && tPicker("cvCount", { count: cvCount }),
    ].filter(Boolean);
    return notes.length > 0 ? [template.name, ...notes].join(", ") : undefined;
  };

  /** One tile of the picker: the whole page at A4 ratio, the name, and for a most used template how many CVs use it. */
  const renderTemplateTile = ({ template, selected: checked, radio, cvCount }: PickerTile) => {
    if (!template) return null;
    return (
      <Box
        component="button"
        type="button"
        {...radio}
        aria-label={tileName(template, cvCount)}
        sx={(theme) => ({
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          gap: 0.625,
          minWidth: 0,
          position: "relative",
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
            aspectRatio: "210 / 297",
            borderRadius: "4px",
            overflow: "hidden",
            bgcolor: theme.tokens.paper.bg,
            "& img": { objectPosition: "top" },
            "& .MuiSvgIcon-root": { display: "none" },
            "& .MuiTypography-root": { display: "none" },
          })}
        >
          {template.thumbnailUrl || template.preview_image_url ? <TemplateThumbnail template={template} variant="image" /> : <MiniPage />}
        </Box>
        <TemplateMarks hasPhotoSpot={!!template.has_photo_spot} missing={template.check?.missing_fields.length ?? 0} />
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
        {cvCount !== undefined && (
          <Box component="span" sx={{ color: "text.secondary" }}>
            {tPicker("cvCount", { count: cvCount })}
          </Box>
        )}
      </Box>
    );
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
        const response = await duplicateTemplate(templateId, { name: t("copySuffix", { name: templateName }) });
        copy = ((response as { data?: Template })?.data ?? response) as Template;
      }
      madeCopy.current = { sourceId: reuse?.sourceId ?? templateId, copy };
      await updateTemplate(copy.id, { style_variables: styles });
      cvProps.onChange({ template_id: copy.id, template: { ...copy, style_variables: styles }, style_overrides: {} });
      try {
        await cvProps.onSave();
      } catch {
        // The template is saved: a CV save that failed shows in the checks below, not as a failed template.
      }
      // A save that did not happen (the CV changed elsewhere, or edits are still waiting) leaves the CV on its old template.
      const saved = useDocumentEditingStore.getState().getDocumentState(cvProps.cv.id);
      if (saved?.conflict || saved?.isDirty) {
        showSnackbar(
          saved.conflict ? t("saveConflict") : t("saveCvFailed"),
          "error"
        );
        return;
      }
      madeCopy.current = null;
      void revalidateTemplateLists();
      showSnackbar(t("savedAs", { name: copy.name }), "success");
    } catch {
      showSnackbar(t("saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const resetToTemplate = () => {
    cvProps?.onChange({ style_overrides: {} });
    setConfirmReset(false);
  };

  // ---- The groups ----

  const renderSection = (group: Group, shown: ReturnType<typeof shownSections>[number]) => {
    const { section, fields } = shown;
    const id = `${idBase}-${group.key}-${section.key || "own"}`;
    const marginValues = margins.filter((margin) => margin !== null);
    return (
      <SectionBlock key={id} id={id} title={section.title}>
        {shown.fontPairing && (
          <SelectRow
            label={t("fontPairing")}
            value={pairChoice}
            options={[
              { value: "", label: t("templateDefault") },
              ...FONT_PAIRS.map((pair) => ({ value: pair.id, label: t(`fontPairs.${pair.id}`) })),
              ...(pairChoice === "custom" ? [{ value: "custom", label: t("ownFonts") }] : []),
            ]}
            onChange={choosePairing}
          />
        )}
        {shown.accentSwitch && (
          <SwitchRow label={t("accentHeadings")} checked={accentHeadings} onChange={setAccentHeadings} />
        )}
        {shown.allMargins && marginConfig && (
          <SliderRow
            label={t("allMargins")}
            value={marginValues[0].value}
            min={Math.min(marginConfig.min ?? 0, ...marginValues.map((margin) => margin.value))}
            max={Math.max(marginConfig.max ?? 30, ...marginValues.map((margin) => margin.value))}
            step={marginConfig.step ?? 1}
            unit={marginValues[0].unit}
            mixed={new Set(marginValues.map((margin) => `${margin.value}${margin.unit}`)).size > 1}
            onChange={(next) => MARGIN_PATHS.forEach((path) => write(path, `${next}${marginValues[0].unit}`, "margins"))}
          />
        )}
        {fields.map((item) => {
          const value = getAt(styles, item.path);
          if (!isPrimitive(value)) return null;
          // A value of another unit than the template's (an agent changed it) gets a range of its own.
          const config =
            item.config.type === "SLIDER_UNIT" && parseUnitValue(String(value).trim())?.unit !== item.config.unit
              ? getControlType(item.path.split(".").at(-1) ?? item.path, value, item.path, tCommon)
              : item.config;
          return (
            <DynamicStyleControl
              key={item.path}
              label={item.label}
              value={value}
              config={config}
              baseValue={item.base}
              presets={presets}
              onChange={(next) => change(item.path, next)}
            />
          );
        })}
      </SectionBlock>
    );
  };

  const shownGroups = groups.map((group) => ({ group, sections: shownSections(group) })).filter(({ sections }) => sections.length > 0);

  return (
    <>
      {props.notice}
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
          t.rich("styling", { name: templateName, b: (chunks) => <b>{chunks}</b> })
        ) : (
          props.note
        )}
      </Box>

      {cv && picker.error && <ErrorAlert message={t("templatesFailed")} onRetry={() => picker.mutate()} />}

      {cv && !picker.isLoading && !picker.error && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography
            variant="eyebrow"
            component="h3"
            sx={{
              color: "text.secondary",
              m: 0
            }}>
            {t("template")}
          </Typography>
          <TemplatePickerBox
            picker={picker}
            value={cv.template_id ?? ""}
            onChange={(templateId) => void switchTemplate(templateId)}
            label={t("template")}
            renderTile={renderTemplateTile}
            renderSkeleton={() => (
              <Box aria-hidden>
                <Skeleton variant="rounded" sx={{ aspectRatio: "210 / 297", height: "auto", width: "100%" }} />
                <Skeleton variant="text" sx={{ mt: 0.625 }} />
              </Box>
            )}
            loadMargin={TEMPLATE_ROW_MARGIN}
            gridSx={{
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              alignContent: "start",
              gap: `${PICKER_GAP}px`,
              p: `${PICKER_PADDING}px`,
              maxHeight: TEMPLATE_BOX_MAX_HEIGHT,
            }}
          />
          <Button size="small" variant="text" color="inherit" sx={{ alignSelf: "flex-start" }} onClick={() => setBrowsing(true)}>
            {t("browseAll")}
          </Button>
          <BrowseTemplatesDialog open={browsing} onClose={() => setBrowsing(false)} onChoose={(template) => void switchTemplate(template.id)} />
          {leftOut.length > 0 && (
            <Box role="note" sx={warningNoteSx}>
              <Typography variant="subtitle2" sx={{ color: "warning.text" }}>
                {t("templateLeavesOut", { count: leftOut.length })}
              </Typography>
              <Typography variant="body2">{leftOut.map((path) => fieldLabel(path, tFields)).join(", ")}</Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("leftOutNote")}
              </Typography>
            </Box>
          )}
        </Box>
      )}

      {cvProps && hasPhotoSpot && (
        <Box ref={photoRef}>
          <CvPhotoGroup cvId={cvProps.cv.id} open={photoOpen} onToggle={setPhotoOpen} onChanged={cvProps.onPhotoChanged} />
        </Box>
      )}

      <TextField
        size="small"
        type="search"
        placeholder={t("searchPlaceholder")}
        value={query}
        onChange={(event) => handleSearch(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && query) {
            event.stopPropagation();
            handleSearch("");
          }
        }}
        slotProps={{
          htmlInput: { "aria-label": t("searchPlaceholder") },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
        sx={(theme) => ({ "& .MuiInputBase-root": { borderRadius: `${theme.tokens.radius.md}px` } })}
      />

      {shownGroups.map(({ group, sections }) => (
        <InspectorGroup
          key={group.key || "other"}
          title={group.title}
          count={sections.reduce(
            (total, shown) => total + shown.fields.length + +shown.fontPairing + +shown.accentSwitch + +shown.allMargins,
            0
          )}
          open={!!open[group.key]}
          onToggle={(next) => setOpen((previous) => ({ ...previous, [group.key]: next }))}
        >
          {sections.map((shown) => renderSection(group, shown))}
        </InspectorGroup>
      ))}

      {search && shownGroups.length === 0 && (
        <Typography variant="body2" role="status" sx={{ color: "text.secondary" }}>
          {t("noMatch", { query: query.trim() })}
        </Typography>
      )}

      {cvProps && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button size="small" variant="outlined" onClick={saveAsTemplate} disabled={saving || !cvProps.cv.template_id}>
              {saving ? t("saving") : t("saveAs")}
            </Button>
            <Button
              ref={resetRef}
              size="small"
              variant="text"
              color="inherit"
              aria-expanded={confirmReset}
              onClick={() => setConfirmReset(true)}
            >
              {t("resetTo", { name: templateName })}
            </Button>
          </Box>
          {confirmReset && (
            <InlineConfirm
              label={t("resetQuestion", { name: templateName })}
              onClose={() => setConfirmReset(false)}
              returnFocusRef={resetRef}
              actions={
                <>
                  <Button size="small" variant="outlined" onClick={resetToTemplate}>
                    {t("reset")}
                  </Button>
                  <Button size="small" variant="text" color="inherit" onClick={() => setConfirmReset(false)}>
                    {t("keepChanges")}
                  </Button>
                </>
              }
            >
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("resetNote", { name: templateName })}
              </Typography>
            </InlineConfirm>
          )}
        </Box>
      )}
    </>
  );
}
