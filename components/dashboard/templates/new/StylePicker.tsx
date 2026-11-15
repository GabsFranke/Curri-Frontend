"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Box, Chip, Typography } from "@mui/material";
import Toolbar from "@/components/ui/Toolbar";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import type { TemplateStyle } from "@/types/style.types";

/** How many of the styles, in the backend's recommendation order, show under Suggested. */
export const SUGGESTED_COUNT = 8;

export interface StylePickerProps {
  /** Every style a template can be tagged with. */
  styles: TemplateStyle[];
  /** The ids of the chosen styles. */
  selected: string[];
  onChange: (styleIds: string[]) => void;
  disabled?: boolean;
}

/**
 * The styles a new template should have: a search, the first few styles
 * (`sort_order` is the backend's recommendation order) under Suggested, every
 * style as a toggle chip below, and the chosen ones as removable chips. The
 * description of the style under the pointer or focus shows in a caption that
 * keeps the height of the longest description, so the page below never moves.
 */
export default function StylePicker({ styles, selected, onChange, disabled = false }: StylePickerProps) {
  const t = useTranslations("cv.stylePicker");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  const sorted = useMemo(() => [...styles].sort((a, b) => a.sort_order - b.sort_order), [styles]);
  const search = query.trim().toLowerCase();
  const suggested = search ? [] : sorted.slice(0, SUGGESTED_COUNT);
  // Every style shows once: below Suggested, the rest; while searching, every match.
  const shown = useMemo(
    () =>
      search
        ? sorted.filter(
            (style) => style.name.toLowerCase().includes(search) || style.description?.toLowerCase().includes(search)
          )
        : sorted.slice(SUGGESTED_COUNT),
    [sorted, search]
  );
  const chosen = useMemo(
    () => selected.map((styleId) => sorted.find((style) => style.id === styleId)).filter((style): style is TemplateStyle => style !== undefined),
    [selected, sorted]
  );
  const active = styles.find((style) => style.id === activeId);
  // The caption reserves the height of the longest description.
  const longestDescription = useMemo(
    () =>
      styles.reduce((longest, style) => {
        const description = style.description ?? "";
        return description.length > longest.length ? description : longest;
      }, ""),
    [styles]
  );

  const toggle = (styleId: string) => {
    onChange(selected.includes(styleId) ? selected.filter((chosenId) => chosenId !== styleId) : [...selected, styleId]);
  };

  const renderToggle = (style: TemplateStyle) => {
    const pressed = selected.includes(style.id);
    return (
      <Chip
        key={style.id}
        label={style.name}
        size="small"
        clickable
        disabled={disabled}
        aria-pressed={pressed}
        onClick={() => toggle(style.id)}
        onMouseEnter={() => setActiveId(style.id)}
        onMouseLeave={() => setActiveId(null)}
        onFocus={() => setActiveId(style.id)}
        onBlur={() => setActiveId(null)}
        variant="outlined"
        sx={(theme) => ({
          borderColor: pressed ? theme.palette.primary.line : "divider",
          bgcolor: pressed ? theme.palette.primary.soft : "transparent",
          color: pressed ? "text.primary" : "text.secondary",
        })}
      />
    );
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Toolbar
        search={{
          value: query,
          onChange: setQuery,
          onClear: () => setQuery(""),
          placeholder: t("searchPlaceholder"),
          label: t("searchPlaceholder"),
        }}
      />

      {chosen.length > 0 && (
        <Box role="group" aria-label={t("chosen")} sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
          {chosen.map((style) => (
            <Chip
              key={style.id}
              label={style.name}
              size="small"
              color="primary"
              disabled={disabled}
              onClick={() => toggle(style.id)}
              onDelete={() => toggle(style.id)}
              aria-label={t("removeLabel", { name: style.name })}
            />
          ))}
        </Box>
      )}

      {suggested.length > 0 && (
        <Box>
          <Typography
            variant="eyebrow"
            component="h3"
            sx={{
              color: "text.secondary",
              mb: 0.75
            }}>
            {t("suggested")}
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {suggested.map((style) => renderToggle(style))}
          </Box>
        </Box>
      )}

      {(shown.length > 0 || search) && (
        <Box>
          <Typography
            variant="eyebrow"
            component="h3"
            sx={{
              color: "text.secondary",
              mb: 0.75
            }}>
            {search ? t("results") : t("moreStyles")}
          </Typography>
          {shown.length === 0 ? (
            <Typography variant="body2" role="status" sx={{ color: "text.secondary" }}>
              {t("noMatch")}
            </Typography>
          ) : (
            <Box
              sx={[
                { display: "flex", flexWrap: "wrap", gap: 0.75, maxHeight: 220, overflowY: "auto", pr: 0.5 },
                thinScrollbarSx,
              ]}
            >
              {shown.map((style) => renderToggle(style))}
            </Box>
          )}
        </Box>
      )}

      {/* One cell holds the text and an invisible copy of the longest description, so the caption never changes height. */}
      <Box sx={{ display: "grid" }}>
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
            gridArea: "1 / 1"
          }}>
          {active ? (active.description || active.name) : t("hint")}
        </Typography>
        <Typography
          variant="caption"
          aria-hidden
          data-testid="style-description-sizer"
          sx={{ gridArea: "1 / 1", visibility: "hidden" }}
        >
          {longestDescription}
        </Typography>
      </Box>
    </Box>
  );
}
