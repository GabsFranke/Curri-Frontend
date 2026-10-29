"use client";

import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import { ChipList, type SaveResult } from "./EvidenceChips";
import KeyValueList, { type KeyValueRow } from "./KeyValueList";
import { metadataText } from "./profileEntryFields";

export interface EntryFactsProps {
  /** The entry's facts: its metadata keys but the ones edited elsewhere (evidence, About Me's details). */
  facts: Record<string, unknown>;
  /** Every fact after a change. */
  onChange: (facts: Record<string, unknown>) => SaveResult;
  /** The entry, for the controls' accessible names. */
  owner: string;
  /** The section keeps facts, so a new one can be added. */
  canAdd: boolean;
  disabled?: boolean;
}

type Scalar = string | number | boolean;

const isScalar = (value: unknown): value is Scalar =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";
const isList = (value: unknown): value is Scalar[] => Array.isArray(value) && value.every(isScalar);

/** Typed text as a value of the kind it replaces: a number stays a number and a yes/no stays one when the text reads as one. */
export function typedValue(text: string, previous: unknown): Scalar {
  if (typeof previous === "number" && text.trim() !== "" && Number.isFinite(Number(text))) return Number(text);
  if (typeof previous === "boolean" && (text === "true" || text === "false")) return text === "true";
  return text;
}

/**
 * An entry's other facts, edited in place: a list (technologies, languages
 * ...) as chips with its own remove, a single value (team size ...) as a key
 * and value row, and "Add a fact" for a new one. A value of any other shape
 * shows as text and is kept as stored.
 */
export default function EntryFacts({ facts, onChange, owner, canAdd, disabled = false }: EntryFactsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  // After a list is removed: the position whose list takes focus.
  const focusAt = useRef<number | null>(null);
  const entries = Object.entries(facts);
  const lists = entries.filter((entry): entry is [string, Scalar[]] => isList(entry[1]));
  const scalars = entries.filter((entry): entry is [string, Scalar] => isScalar(entry[1]));
  const others = entries.filter(([, value]) => !isList(value) && !isScalar(value) && metadataText(value) !== "");

  useEffect(() => {
    if (focusAt.current === null) return;
    const buttons = rootRef.current?.querySelectorAll<HTMLElement>("[data-fact-remove]") ?? [];
    const target = buttons[Math.min(focusAt.current, buttons.length - 1)] ?? rootRef.current?.querySelector<HTMLElement>("button");
    focusAt.current = null;
    target?.focus();
  }, [facts]);

  if (entries.length === 0 && !canAdd) return null;

  const saveRows = (rows: KeyValueRow[]) => {
    const next: Record<string, unknown> = Object.fromEntries(entries.filter(([, value]) => !isScalar(value)));
    for (const row of rows) {
      const key = row.key.trim();
      const text = row.value.trim();
      if (key && text) next[key] = typedValue(text, facts[key]);
    }
    return onChange(next);
  };

  return (
    <Box ref={rootRef} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {entries.length > 0 && (
        <Typography variant="caption" color="text.secondary" component="h4">
          Facts
        </Typography>
      )}
      {lists.map(([key, items], index) => (
        <Box key={key} sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" component="span" sx={{ flex: "none", maxWidth: "40%", overflowWrap: "anywhere" }}>
            {key}
          </Typography>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <ChipList
              items={items.map(String)}
              onChange={(next) => onChange({ ...facts, [key]: next })}
              label={`${key} in ${owner}`}
              itemName={key}
              owner={owner}
              addText={`+ ${key}`}
              addLabel={`Add to ${key} in ${owner}`}
              newLabel={`New ${key} in ${owner}`}
              newPlaceholder={key}
              disabled={disabled}
            />
          </Box>
          {!disabled && (
            <IconButton
              size="small"
              data-fact-remove
              aria-label={`Remove ${key} from ${owner}`}
              onClick={() => {
                focusAt.current = index;
                void onChange(Object.fromEntries(entries.filter(([other]) => other !== key)));
              }}
              sx={{ color: "text.secondary" }}
            >
              <CloseIcon fontSize="inherit" />
            </IconButton>
          )}
        </Box>
      ))}
      {others.map(([key, value]) => (
        <Typography key={key} variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          {key}: {metadataText(value)}
        </Typography>
      ))}
      <KeyValueList
        rows={scalars.map(([key, value]) => ({ key, value: String(value) }))}
        onChange={saveRows}
        rowName="Fact"
        owner={owner}
        keyPlaceholder="Fact"
        valuePlaceholder="Value"
        addLabel={canAdd ? "Add a fact" : undefined}
        disabled={disabled}
      />
    </Box>
  );
}
