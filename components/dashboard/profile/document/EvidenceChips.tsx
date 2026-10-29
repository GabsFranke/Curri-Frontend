"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import type { Theme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import InlineEditable from "@/components/ui/InlineEditable";
import InlineAdd from "./InlineAdd";
import { METADATA_LIMITS } from "./profileMetadata";

/** A save's outcome: false when it failed, so the editor that made it keeps the text. */
export type SaveResult = void | Promise<boolean>;

const failed = (result: SaveResult) => Promise.resolve(result).then((ok) => ok === false);

const chipSx = (tone: "skill" | "metric") => (theme: Theme) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 0.25,
  minHeight: 22,
  maxWidth: "100%",
  pl: 0.75,
  pr: 0.25,
  borderRadius: `${theme.tokens.radius.pill}px`,
  border: 1,
  typography: "caption",
  ...(tone === "metric"
    ? { borderColor: theme.palette.primary.line, bgcolor: theme.palette.primary.soft, color: theme.palette.primary.text }
    : { borderColor: "divider", bgcolor: "background.alternate", color: "text.primary" }),
});

const addSx = (theme: Theme) => ({
  minHeight: 22,
  px: 1,
  borderRadius: `${theme.tokens.radius.pill}px`,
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

export interface ChipListProps {
  items: string[];
  /** Every item after a change; a blank one is left out. */
  onChange: (items: string[]) => SaveResult;
  /** The list's accessible name, e.g. "Evidence for Highlight 1". */
  label: string;
  /** What one item is, for the chips' accessible names: "Skill" makes "Skill 2 for Highlight 1". */
  itemName: string;
  /** What the chips belong to, for accessible names: "Highlight 1", or "Remove React from Highlight 1". */
  owner: string;
  /** The add button's text and accessible name, e.g. "+ skill" and "Add a skill to Highlight 1". */
  addText: string;
  addLabel: string;
  /** The new chip's field: its accessible name and placeholder. */
  newLabel: string;
  newPlaceholder: string;
  maxItems?: number;
  maxLength?: number;
  disabled?: boolean;
  /** Chips before the items (the metric). */
  lead?: ReactNode;
  /** Add buttons before this list's own (+ metric). */
  actions?: ReactNode;
  /** A class on the add button's item, so a parent can show it only on hover or focus. */
  addClassName?: string;
}

/**
 * Words as chips (a highlight's skills, the values of a fact), each edited in
 * place, removed with its x, and added at the end. Focus moves to the next
 * chip after a remove and back to the add button after an add.
 */
export function ChipList({
  items,
  onChange,
  label,
  itemName,
  owner,
  addText,
  addLabel,
  newLabel,
  newPlaceholder,
  maxItems,
  maxLength,
  disabled = false,
  lead,
  actions,
  addClassName,
}: ChipListProps) {
  // The new chip's field: closed (null), or open with its text (a rejected add opens again with it).
  const [adding, setAdding] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  // After a remove: the position whose chip takes focus (or the add button when none is left).
  const focusAt = useRef<number | null>(null);

  useEffect(() => {
    if (focusAt.current === null) return;
    const chips = listRef.current?.querySelectorAll<HTMLElement>("[data-chip-remove]") ?? [];
    const target = chips[Math.min(focusAt.current, chips.length - 1)] ?? addRef.current;
    focusAt.current = null;
    target?.focus();
  }, [items]);

  const set = (next: string[]) => onChange(next.filter((item) => item.trim() !== ""));
  const full = maxItems !== undefined && items.length >= maxItems;

  return (
    <Box
      component="ul"
      ref={listRef}
      aria-label={label}
      sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexWrap: "wrap", gap: 0.625, alignItems: "center" }}
    >
      {lead}
      {items.map((item, index) => (
        <Box component="li" key={`${item}-${index}`} sx={chipSx("skill")}>
          <Box sx={{ minWidth: 0 }}>
            <InlineEditable
              value={item}
              onSave={(next) => set(items.map((other, position) => (position === index ? next : other)))}
              label={`${itemName} ${index + 1} for ${owner}`}
              variant="caption"
              maxLength={maxLength}
              disabled={disabled}
            />
          </Box>
          {!disabled && (
            <IconButton
              size="small"
              data-chip-remove
              aria-label={`Remove ${item} from ${owner}`}
              onClick={() => {
                focusAt.current = index;
                void set(items.filter((_, other) => other !== index));
              }}
              sx={{ p: 0.25, color: "inherit" }}
            >
              <CloseIcon fontSize="inherit" />
            </IconButton>
          )}
        </Box>
      ))}
      {adding !== null && (
        <Box component="li" sx={(theme) => ({ ...chipSx("skill")(theme), pr: 1, minWidth: 120 })}>
          <InlineAdd
            label={newLabel}
            placeholder={newPlaceholder}
            variant="caption"
            maxLength={maxLength}
            initialValue={adding}
            returnFocusRef={addRef}
            disabled={disabled}
            onAdd={(text) => {
              setAdding(null);
              void failed(set([...items, text])).then((no) => no && setAdding(text));
            }}
            onCancel={() => setAdding(null)}
          />
        </Box>
      )}
      {!disabled && adding === null && (
        <>
          {actions}
          {!full && (
            <Box component="li" className={addClassName} sx={{ display: "flex" }}>
              <ButtonBase ref={addRef} data-chip-add sx={addSx} onClick={() => setAdding("")} aria-label={addLabel}>
                {addText}
              </ButtonBase>
            </Box>
          )}
        </>
      )}
    </Box>
  );
}

export interface EvidenceValue {
  skills: string[];
  metric?: string;
}

export interface EvidenceChipsProps {
  value: EvidenceValue;
  /** The whole evidence of the highlight after a change; a blank skill or metric is left out. */
  onChange: (value: EvidenceValue) => SaveResult;
  /** The highlight, for the chips' accessible names. */
  highlightLabel: string;
  disabled?: boolean;
}

/**
 * The evidence under one highlight: the number it proves (a metric chip in
 * the accent) and the skills it shows, each edited in place, removed with
 * its x, and added with "+ metric" and "+ skill", up to the backend's limits.
 * The add buttons carry `evidence-add`, and the row `evidence-empty` while it
 * shows nothing else, so the highlight can show them only on hover or focus;
 * the empty row folds away smoothly (its grid row closes).
 */
export default function EvidenceChips({ value, onChange, highlightLabel, disabled = false }: EvidenceChipsProps) {
  const [addingMetric, setAddingMetric] = useState<string | null>(null);
  const metricRef = useRef<HTMLButtonElement>(null);
  // Set when the metric is removed with its x: focus goes to "+ metric" once it shows.
  const focusMetricAdd = useRef(false);
  const { skills, metric } = value;

  useEffect(() => {
    if (!focusMetricAdd.current || metric) return;
    focusMetricAdd.current = false;
    metricRef.current?.focus();
  }, [metric]);

  const setMetric = (next: string) => onChange({ skills, metric: next.trim() || undefined });

  if (disabled && skills.length === 0 && !metric && addingMetric === null) return null;

  const lead = metric ? (
    <Chip
      tone="metric"
      removeLabel={`Remove ${metric} from ${highlightLabel}`}
      onRemove={() => {
        focusMetricAdd.current = true;
        void setMetric("");
      }}
      disabled={disabled}
    >
      <InlineEditable
        value={metric}
        onSave={setMetric}
        label={`Metric for ${highlightLabel}`}
        variant="caption"
        maxLength={METADATA_LIMITS.metricLength}
        disabled={disabled}
      />
    </Chip>
  ) : addingMetric !== null ? (
    <Box component="li" sx={(theme) => ({ ...chipSx("metric")(theme), pr: 1, minWidth: 120 })}>
      <InlineAdd
        label={`Metric for ${highlightLabel}`}
        placeholder="Metric"
        variant="caption"
        maxLength={METADATA_LIMITS.metricLength}
        initialValue={addingMetric}
        returnFocusRef={metricRef}
        disabled={disabled}
        onAdd={(text) => {
          setAddingMetric(null);
          void failed(setMetric(text)).then((no) => no && setAddingMetric(text));
        }}
        onCancel={() => setAddingMetric(null)}
      />
    </Box>
  ) : null;

  const empty = skills.length === 0 && !metric && addingMetric === null;

  return (
    <Box
      className={empty ? "evidence-empty" : undefined}
      sx={(theme) => ({
        display: "grid",
        gridTemplateRows: "1fr",
        transition: `grid-template-rows ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "& > div": { minHeight: 0 },
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      })}
    >
      <Box>
        <Box sx={{ pt: 0.625 }}>
          <ChipList
            items={skills}
            onChange={(next) => onChange({ skills: next, metric })}
            label={`Evidence for ${highlightLabel}`}
            itemName="Skill"
            owner={highlightLabel}
            addText="+ skill"
            addLabel={`Add a skill to ${highlightLabel}`}
            newLabel={`New skill for ${highlightLabel}`}
            newPlaceholder="Skill"
            maxItems={METADATA_LIMITS.evidenceSkills}
            maxLength={METADATA_LIMITS.skillLength}
            disabled={disabled}
            lead={lead}
            addClassName="evidence-add"
            actions={
              !metric &&
              addingMetric === null && (
                <Box component="li" className="evidence-add" sx={{ display: "flex" }}>
                  <ButtonBase ref={metricRef} sx={addSx} onClick={() => setAddingMetric("")} aria-label={`Add a metric to ${highlightLabel}`}>
                    + metric
                  </ButtonBase>
                </Box>
              )
            }
          />
        </Box>
      </Box>
    </Box>
  );
}
