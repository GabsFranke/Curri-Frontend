"use client";

import React, { useRef } from "react";
import { Box, Typography } from "@mui/material";
import { alpha, type Theme } from "@mui/material/styles";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import TemplateThumbnail from "@/components/dashboard/templates/TemplateThumbnail";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import type { Template } from "@/types/style.types";

/** A template preview is known (signed URL or stored preview): the picker can show thumbnails. */
export const hasPreview = (template: Template) => Boolean(template.thumbnailUrl || template.preview_image_url);

/** Picker layout in px: padding inside the border, gap between thumbnails, name under each one. */
const PICKER_PADDING = 8;
const PICKER_GAP = 12;
const PICKER_CAPTION = 26;

/**
 * Height of one whole row of `columns` A4 thumbnails (210 x 297) with their
 * names, padding included, from the width of the bordered box (`cqw`): the
 * box shows whole rows and scrolls to the next ones.
 */
const pickerRowHeight = (columns: number) =>
  `calc((100cqw - ${2 * PICKER_PADDING + (columns - 1) * PICKER_GAP}px) / ${columns} * 297 / 210 + ${
    PICKER_CAPTION + 2 * PICKER_PADDING
  }px)`;

export interface TemplatePickerProps {
  templates: Template[];
  value: string;
  onChange: (templateId: string) => void;
  disabled?: boolean;
  labelId: string;
  /** Adds a first card with this label before the templates; `value === ""` then means it is chosen. */
  blankLabel?: string;
}

/**
 * Template thumbnails as a radio group in a bordered box that shows one whole
 * row (3 thumbnails, 4 from `sm`) and scrolls to the rest: one tab stop (the
 * chosen template), arrow keys, Home and End move the choice, Space and Enter
 * choose the focused one. The chosen thumbnail is outlined in the primary
 * colour. With `blankLabel`, an empty page card comes first and stands for
 * "no template" (`value === ""`).
 */
export default function TemplatePicker({
  templates,
  value,
  onChange,
  disabled = false,
  labelId,
  blankLabel,
}: TemplatePickerProps) {
  const radiosRef = useRef<Array<HTMLDivElement | null>>([]);
  const hasBlank = blankLabel !== undefined;
  // The ids in order: "" is the Blank card.
  const ids = hasBlank ? ["", ...templates.map((template) => template.id)] : templates.map((template) => template.id);
  const current = Math.max(0, ids.indexOf(value));

  const choose = (index: number) => {
    const next = (index + ids.length) % ids.length;
    onChange(ids[next]);
    radiosRef.current[next]?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, index: number) => {
    if (disabled) return;
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: ids.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      choose(moves[event.key]);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      onChange(ids[index]);
    }
  };

  // The Blank card, when there is one, takes index 0 and shifts the templates by one.
  const offset = hasBlank ? 1 : 0;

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

  return (
    <Box
      sx={(theme) => ({
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.sm}px`,
        overflow: "hidden",
        containerType: "inline-size",
      })}
    >
      <Box
        role="radiogroup"
        aria-labelledby={labelId}
        sx={[
          {
            display: "grid",
            gridTemplateColumns: { xs: "repeat(3, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" },
            gap: `${PICKER_GAP}px`,
            p: `${PICKER_PADDING}px`,
            maxHeight: { xs: pickerRowHeight(3), sm: pickerRowHeight(4) },
            overflowY: "auto",
            overscrollBehavior: "contain",
          },
          thinScrollbarSx,
          // Scroll shadows: an edge shades only while more rows are past it (the "local"
          // covers travel with the rows and hide each shadow at its end of the list).
          (theme) => {
            const paper = theme.palette.background.paper;
            const shade = alpha(theme.palette.text.primary, 0.25);
            return {
              background: [
                `linear-gradient(${paper}, ${alpha(paper, 0)}) top / 100% 16px no-repeat local`,
                `linear-gradient(${alpha(paper, 0)}, ${paper}) bottom / 100% 16px no-repeat local`,
                `radial-gradient(farthest-side at 50% 0, ${shade}, transparent) top / 100% 10px no-repeat scroll`,
                `radial-gradient(farthest-side at 50% 100%, ${shade}, transparent) bottom / 100% 10px no-repeat scroll`,
                paper,
              ].join(", "),
            };
          },
        ]}
      >
        {hasBlank && (
          <Box
            ref={(element: HTMLDivElement | null) => {
              radiosRef.current[0] = element;
            }}
            role="radio"
            aria-checked={current === 0}
            aria-label={blankLabel}
            aria-disabled={disabled || undefined}
            tabIndex={current === 0 && !disabled ? 0 : -1}
            onClick={() => {
              if (!disabled) onChange("");
            }}
            onKeyDown={(event) => handleKeyDown(event, 0)}
            sx={(theme) => radioSx(theme)}
          >
            {/* The same box as a small thumbnail card (TemplateThumbnail), with an empty page inside. */}
            <Box
              sx={(theme) => ({
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                aspectRatio: "210 / 297",
                borderRadius: `${theme.tokens.radius.lg}px`,
                border: current === 0 ? "2px solid" : "1px solid",
                borderColor: current === 0 ? "primary.main" : "divider",
                bgcolor: current === 0 ? theme.palette.primary.soft : "background.paper",
                color: "text.disabled",
                cursor: disabled ? "default" : "pointer",
                boxSizing: "border-box",
                transition: `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}, box-shadow ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}, border-color ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
                "&:hover": {
                  transform: "translateY(-2px)",
                  boxShadow: theme.tokens.shadow.md,
                  borderColor: current === 0 ? "primary.main" : theme.palette.primary.line,
                },
              })}
            >
              <InsertDriveFileOutlinedIcon aria-hidden fontSize="large" sx={{ opacity: 0.5 }} />
            </Box>
            <Typography variant="body2" noWrap sx={captionSx(current === 0)}>
              {blankLabel}
            </Typography>
          </Box>
        )}
        {templates.map((template, i) => {
          const index = i + offset;
          const selected = index === current;
          return (
            <Box
              key={template.id}
              ref={(element: HTMLDivElement | null) => {
                radiosRef.current[index] = element;
              }}
              role="radio"
              aria-checked={selected}
              aria-label={template.name}
              aria-disabled={disabled || undefined}
              tabIndex={selected && !disabled ? 0 : -1}
              onClick={() => {
                if (!disabled) onChange(template.id);
              }}
              onKeyDown={(event) => handleKeyDown(event, index)}
              sx={(theme) => radioSx(theme)}
            >
              <TemplateThumbnail template={template} selected={selected} size="small" />
              <Typography variant="body2" noWrap sx={captionSx(selected)}>
                {template.name}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
