"use client";

import React, { useRef } from "react";
import { Box, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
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
}

/**
 * Template thumbnails as a radio group in a bordered box that shows one whole
 * row (3 thumbnails, 4 from `sm`) and scrolls to the rest: one tab stop (the
 * chosen template), arrow keys, Home and End move the choice, Space and Enter
 * choose the focused one. The chosen thumbnail is outlined in the primary
 * colour.
 */
export default function TemplatePicker({ templates, value, onChange, disabled = false, labelId }: TemplatePickerProps) {
  const radiosRef = useRef<Array<HTMLDivElement | null>>([]);
  const current = Math.max(0, templates.findIndex((template) => template.id === value));

  const choose = (index: number) => {
    const next = (index + templates.length) % templates.length;
    onChange(templates[next].id);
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
      End: templates.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      choose(moves[event.key]);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      onChange(templates[index].id);
    }
  };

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
        {templates.map((template, index) => {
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
              sx={(theme) => ({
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
              })}
            >
              <TemplateThumbnail template={template} selected={selected} showActions={false} size="small" />
              <Typography
                variant="body2"
                noWrap
                sx={{ mt: 0.75, lineHeight: "20px", textAlign: "center", fontWeight: selected ? 600 : 400 }}
              >
                {template.name}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
