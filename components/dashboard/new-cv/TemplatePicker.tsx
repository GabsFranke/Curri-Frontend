"use client";

import { useTranslations } from "next-intl";
import React from "react";
import { Box, Skeleton, Typography } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import TemplateThumbnail, { type TemplateTileInfo } from "@/components/dashboard/templates/TemplateThumbnail";
import TemplatePickerBox, { type PickerTile } from "@/components/dashboard/templates/gallery/TemplatePickerBox";
import type { useTemplatePicker } from "@/components/dashboard/templates/gallery/useTemplatePicker";

/** A template preview is known (signed URL or stored preview): the picker can show thumbnails. */
export const hasPreview = (template: TemplateTileInfo) => Boolean(template.thumbnailUrl || template.preview_image_url);

/** Picker layout in px: padding inside the border, gap between thumbnails, name under each one. */
const PICKER_PADDING = 8;
const PICKER_GAP = 12;
const PICKER_CAPTION = 26;
/** The next page loads when the list ends within about a row of the box. */
const PICKER_ROW_MARGIN = 280;

/** Height of one A4 thumbnail (210 x 297) of `columns` in the width of the bordered box (`cqw`). */
const thumbnailHeight = (columns: number) =>
  `((100cqw - ${2 * PICKER_PADDING + (columns - 1) * PICKER_GAP}px) / ${columns} * 297 / 210)`;

/**
 * Height of the box: one whole row of `columns` thumbnails with their names,
 * padding included, and half of the next, so the half row shows it scrolls.
 */
const pickerBoxHeight = (columns: number) =>
  `calc(${thumbnailHeight(columns)} * 1.5 + ${PICKER_CAPTION * 1.5 + PICKER_GAP / 2 + 2 * PICKER_PADDING}px)`;

export interface TemplatePickerProps {
  /** The lists and search `useTemplatePicker` returns. */
  picker: ReturnType<typeof useTemplatePicker>;
  value: string;
  onChange: (templateId: string) => void;
  disabled?: boolean;
  labelId: string;
  /** Adds a first card with this label before the templates; `value === ""` then means it is chosen. */
  blankLabel?: string;
}

/**
 * Template thumbnails under a search field, as a radio group in a bordered box
 * that shows one row (3 thumbnails, 4 from `sm`) and a half, and scrolls to the
 * rest: "Your most used" first, then "More templates", loaded as the box scrolls
 * (`TemplatePickerBox`). One tab stop (the chosen template), arrow keys, Home
 * and End move the choice, Space and Enter choose the focused one. The chosen
 * thumbnail is outlined in the primary colour. With `blankLabel`, an empty page
 * card comes first and stands for "no template" (`value === ""`).
 */
export default function TemplatePicker({ picker, value, onChange, disabled = false, labelId, blankLabel }: TemplatePickerProps) {
  const t = useTranslations("cv.templatePicker");
  const radioSx = (theme: Theme) => ({
    minWidth: 0,
    borderRadius: `${theme.tokens.radius.sm}px`,
    opacity: disabled ? 0.6 : 1,
    // A4 thumbnails instead of the component's fixed height.
    "& .MuiCard-root": {
      height: "auto",
      aspectRatio: "210 / 297",
      cursor: disabled ? "default" : "pointer",
    },
    "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
  });

  const captionSx = (selected: boolean) => ({
    mt: 0.75,
    lineHeight: "20px",
    textAlign: "center",
    fontWeight: selected ? 600 : 400,
  });

  const renderTile = ({ id, template, selected, radio, cvCount }: PickerTile) => {
    // Space and Enter choose the focused tile (the arrow keys are the box's).
    const choose = (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled || (event.key !== " " && event.key !== "Enter")) return;
      event.preventDefault();
      onChange(id);
    };
    if (!template) {
      return (
        <Box {...radio} aria-label={blankLabel} onKeyDown={choose} sx={radioSx}>
          {/* The same box as a small thumbnail card (TemplateThumbnail), with an empty page inside. */}
          <Box
            sx={(theme) => ({
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              aspectRatio: "210 / 297",
              borderRadius: `${theme.tokens.radius.lg}px`,
              border: selected ? "2px solid" : "1px solid",
              borderColor: selected ? "primary.main" : "divider",
              bgcolor: selected ? theme.palette.primary.soft : "background.paper",
              color: "text.disabled",
              cursor: disabled ? "default" : "pointer",
              boxSizing: "border-box",
              transition: `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}, box-shadow ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}, border-color ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
              "&:hover": {
                transform: "translateY(-2px)",
                boxShadow: theme.tokens.shadow.md,
                borderColor: selected ? "primary.main" : theme.palette.primary.line,
              },
            })}
          >
            <InsertDriveFileOutlinedIcon aria-hidden fontSize="large" sx={{ opacity: 0.5 }} />
          </Box>
          <Typography variant="body2" noWrap sx={captionSx(selected)}>
            {blankLabel}
          </Typography>
        </Box>
      );
    }
    return (
      <Box {...radio} aria-label={template.name} onKeyDown={choose} sx={radioSx}>
        <TemplateThumbnail template={template} selected={selected} size="small" />
        <Typography variant="body2" noWrap sx={captionSx(selected)}>
          {template.name}
        </Typography>
        {cvCount !== undefined && (
          <Typography variant="caption" noWrap sx={{ display: "block", textAlign: "center", color: "text.secondary" }}>
            {t("cvCount", { count: cvCount })}
          </Typography>
        )}
      </Box>
    );
  };

  return (
    <TemplatePickerBox
      picker={picker}
      value={value}
      onChange={onChange}
      disabled={disabled}
      labelId={labelId}
      blank={blankLabel !== undefined}
      renderTile={renderTile}
      renderSkeleton={() => (
        <Box aria-hidden>
          <Skeleton variant="rounded" sx={{ aspectRatio: "210 / 297", height: "auto", width: "100%" }} />
          <Skeleton variant="text" sx={{ mt: 0.75 }} />
        </Box>
      )}
      loadMargin={PICKER_ROW_MARGIN}
      gridSx={{
        gridTemplateColumns: { xs: "repeat(3, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" },
        alignContent: "start",
        gap: `${PICKER_GAP}px`,
        p: `${PICKER_PADDING}px`,
        maxHeight: { xs: pickerBoxHeight(3), sm: pickerBoxHeight(4) },
      }}
    />
  );
}
