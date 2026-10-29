"use client";

import { useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import type { Theme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import InlineEditable from "@/components/ui/InlineEditable";
import InlineAdd from "./InlineAdd";
import { METADATA_LIMITS } from "./profileMetadata";

export interface EvidenceValue {
  skills: string[];
  metric?: string;
}

export interface EvidenceChipsProps {
  value: EvidenceValue;
  /** The whole evidence of the highlight after a change; a blank skill or metric is left out. */
  onChange: (value: EvidenceValue) => void;
  /** The highlight, for the chips' accessible names. */
  highlightLabel: string;
  disabled?: boolean;
}

const chipSx = (tone: "skill" | "metric") => (theme: Theme) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 0.25,
  minHeight: 22,
  maxWidth: "100%",
  pl: 0.75,
  pr: 0.25,
  borderRadius: "999px",
  border: 1,
  typography: "caption",
  ...(tone === "metric"
    ? { borderColor: theme.palette.primary.line, bgcolor: theme.palette.primary.soft, color: theme.palette.primary.text }
    : { borderColor: "divider", bgcolor: "background.alternate", color: "text.primary" }),
});

const addSx = (theme: Theme) => ({
  minHeight: 22,
  px: 1,
  borderRadius: "999px",
  border: `1px dashed ${theme.palette.divider}`,
  typography: "caption",
  color: "text.secondary",
  "&:hover": { color: "text.primary", borderColor: theme.palette.text.secondary },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
});

function Chip({
  tone,
  children,
  removeLabel,
  onRemove,
  disabled,
}: {
  tone: "skill" | "metric";
  children: ReactNode;
  removeLabel: string;
  onRemove: () => void;
  disabled?: boolean;
}) {
  return (
    <Box component="li" sx={chipSx(tone)}>
      <Box sx={{ minWidth: 0 }}>{children}</Box>
      {!disabled && (
        <IconButton size="small" aria-label={removeLabel} onClick={onRemove} sx={{ p: 0.25, color: "inherit" }}>
          <CloseIcon fontSize="inherit" />
        </IconButton>
      )}
    </Box>
  );
}

/**
 * The evidence under one highlight: the number it proves (a metric chip in
 * the accent) and the skills it shows, each edited in place, removed with
 * its x, and added with "+ metric" and "+ skill".
 */
export default function EvidenceChips({ value, onChange, highlightLabel, disabled = false }: EvidenceChipsProps) {
  const [adding, setAdding] = useState<"skill" | "metric" | null>(null);
  const { skills, metric } = value;

  const setSkills = (next: string[]) => onChange({ skills: next.filter((skill) => skill.trim() !== ""), metric });
  const setMetric = (next: string) => onChange({ skills, metric: next.trim() || undefined });

  if (disabled && skills.length === 0 && !metric) return null;

  return (
    <Box
      component="ul"
      aria-label={`Evidence for ${highlightLabel}`}
      sx={{ listStyle: "none", m: 0, p: 0, mt: 0.625, display: "flex", flexWrap: "wrap", gap: 0.625, alignItems: "center" }}
    >
      {metric && (
        <Chip tone="metric" removeLabel={`Remove ${metric}`} onRemove={() => setMetric("")} disabled={disabled}>
          <InlineEditable
            value={metric}
            onSave={setMetric}
            label={`Metric for ${highlightLabel}`}
            variant="caption"
            disabled={disabled}
          />
        </Chip>
      )}
      {skills.map((skill, index) => (
        <Chip
          key={`${skill}-${index}`}
          tone="skill"
          removeLabel={`Remove ${skill}`}
          onRemove={() => setSkills(skills.filter((_, other) => other !== index))}
          disabled={disabled}
        >
          <InlineEditable
            value={skill}
            onSave={(next) => setSkills(skills.map((other, position) => (position === index ? next : other)))}
            label={`Skill for ${highlightLabel}`}
            variant="caption"
            disabled={disabled}
          />
        </Chip>
      ))}
      {!disabled && adding && (
        <Box component="li" sx={(theme) => ({ ...chipSx(adding)(theme), pr: 1, minWidth: 120 })}>
          <InlineAdd
            label={adding === "skill" ? `New skill for ${highlightLabel}` : `Metric for ${highlightLabel}`}
            placeholder={adding === "skill" ? "Skill" : "Metric"}
            variant="caption"
            maxLength={adding === "skill" ? METADATA_LIMITS.skillLength : METADATA_LIMITS.metricLength}
            onAdd={(text) => {
              setAdding(null);
              if (adding === "skill") setSkills([...skills, text]);
              else setMetric(text);
            }}
            onCancel={() => setAdding(null)}
          />
        </Box>
      )}
      {!disabled && !adding && (
        <>
          {!metric && (
            <Box component="li">
              <ButtonBase sx={addSx} onClick={() => setAdding("metric")} aria-label={`Add a metric to ${highlightLabel}`}>
                + metric
              </ButtonBase>
            </Box>
          )}
          <Box component="li">
            <ButtonBase sx={addSx} onClick={() => setAdding("skill")} aria-label={`Add a skill to ${highlightLabel}`}>
              + skill
            </ButtonBase>
          </Box>
        </>
      )}
    </Box>
  );
}
