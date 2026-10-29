"use client";

import { useMemo, useRef, useState } from "react";
import { mutate } from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { InspectorGroup } from "@/components/ui/Inspector";
import { DynamicStyleControl } from "@/components/dashboard/editor/controls";
import { useDebouncedStyleChange } from "@/components/dashboard/editor/styleUtils";
import { getControlType, humanizeKey } from "@/utils/styleControlUtils";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { useTemplates } from "@/hooks/useTemplates";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import type { StyleVariables, Template } from "@/types/style.types";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

type Primitive = string | number | boolean;

interface StyleLeaf {
  path: string;
  label: string;
  value: Primitive;
}

const GROUPS = [
  { key: "typography", title: "Typography" },
  { key: "colors", title: "Colors" },
  { key: "layout", title: "Layout" },
] as const;

/** The variables most people change, shown first in each group (when the template has them). */
const COMMON: Record<(typeof GROUPS)[number]["key"], RegExp> = {
  typography: /(font_family\.(body|headings)|font_size\.(body|page_title|name|section_header)|line_spacing\.paragraph)$/,
  colors: /^colors\.(theme|text)\./,
  layout: /(page\.margin_(top|bottom|left|right)|spacing\.between_sections|allow_item_breaks)$/,
};

/** Every primitive variable under `node`, with a label from its path ("Font size body"). */
function leaves(node: unknown, base: string): StyleLeaf[] {
  if (typeof node !== "object" || node === null) return [];
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) => {
    const path = `${base}.${key}`;
    if (typeof value === "object" && value !== null) return leaves(value, path);
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") return [];
    const label = humanizeKey(path.split(".").slice(1).join(" ").toLowerCase());
    return [{ path, label, value }];
  });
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
 * The look of a CV or a template: the common variables by group and every
 * variable in a searchable list. For a CV, also the template, and edits
 * apply to this CV only, whatever the template, until the user saves them as
 * a template of their own.
 */
export default function DesignTab(props: DesignTabProps) {
  const cvProps = props.cv ? props : null;
  const cv = cvProps?.cv ?? null;
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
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
  const { debouncedPathUpdate } = useDebouncedStyleChange(
    (next: Partial<StyleVariables>) =>
      props.cv ? props.onChange({ style_overrides: next }) : props.onStylesChange(next as StyleVariables),
    50,
    styles
  );

  const all = useMemo(() => GROUPS.flatMap((group) => leaves(styles[group.key], group.key)), [styles]);
  const templateName = cv?.template?.name ?? templates.find((item) => item.id === cv?.template_id)?.name ?? "the template";
  const filtered = query.trim()
    ? all.filter((leaf) => `${leaf.label} ${leaf.path}`.toLowerCase().includes(query.trim().toLowerCase()))
    : all;

  const control = (leaf: StyleLeaf) => (
    <DynamicStyleControl
      key={leaf.path}
      config={getControlType(leaf.label, leaf.value, leaf.path)}
      value={leaf.value}
      onChange={(value) => debouncedPathUpdate(leaf.path, value)}
    />
  );

  const switchTemplate = (templateId: string) => {
    const template = templates.find((item) => item.id === templateId);
    if (!template) return;
    cvProps?.onChange({ template_id: template.id, template, style_overrides: {} });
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
      <Typography variant="caption" color="text.secondary">
        {props.note !== undefined
          ? props.note
          : `Styling this CV, based on ${templateName}. Changes stay on this CV until you save them as a template.`}
      </Typography>

      {cv && (
        <TextField
          select
          size="small"
          label="Template"
          value={templates.some((item) => item.id === cv.template_id) ? cv.template_id : ""}
          onChange={(event) => switchTemplate(event.target.value)}
        >
          {templates.map((template) => (
            <MenuItem key={template.id} value={template.id}>
              {template.name}
            </MenuItem>
          ))}
        </TextField>
      )}

      {GROUPS.map((group) => {
        const inGroup = all.filter((leaf) => leaf.path.startsWith(`${group.key}.`));
        const common = inGroup.filter((leaf) => COMMON[group.key].test(leaf.path));
        return (
          <InspectorGroup key={group.key} title={group.title} count={inGroup.length} defaultOpen={group.key !== "layout"}>
            {(common.length > 0 ? common : inGroup.slice(0, 4)).map(control)}
          </InspectorGroup>
        );
      })}

      <InspectorGroup title="All variables" count={all.length}>
        <TextField
          size="small"
          placeholder="Search variables"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          slotProps={{ htmlInput: { "aria-label": "Search variables" } }}
        />
        {filtered.map(control)}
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
            Reset
          </Button>
        </Box>
      )}
    </>
  );
}
