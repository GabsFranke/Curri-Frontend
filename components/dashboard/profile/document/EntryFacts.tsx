"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import InlineEditable from "@/components/ui/InlineEditable";
import { ChipList, type SaveResult } from "./EvidenceChips";
import InlineAdd from "./InlineAdd";
import { metadataText } from "./profileEntryFields";
import { METADATA_LIMITS, factLabel, sameFactLabel } from "./profileMetadata";

export interface EntryFactsProps {
  /** The entry's facts: every metadata key but the evidence, About Me's details read as plain keys. */
  facts: Record<string, unknown>;
  /** Every fact after a change. */
  onChange: (facts: Record<string, unknown>) => SaveResult;
  /** Says why a change was not saved (a blank label, or one another row has); resolves false, so the field keeps the text. */
  onInvalid: (message: string) => SaveResult;
  /** The entry, for the controls' accessible names. */
  owner: string;
  /** The section keeps facts, so a row can be added. */
  canAdd: boolean;
  /** Labels offered as empty rows while no row has them (About Me's work authorization, notice period ...). */
  suggested?: readonly string[];
  disabled?: boolean;
}

type Scalar = string | number | boolean;

const isScalar = (value: unknown): value is Scalar =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";
const isList = (value: unknown): value is Scalar[] => Array.isArray(value) && value.every(isScalar);
/** A value the table edits as chips: none yet, one, or a list. Anything else (an object) shows read-only. */
const isEditable = (value: unknown) => value === null || isScalar(value) || isList(value);
const chipsOf = (value: unknown): string[] => (isList(value) ? value.map(String) : isScalar(value) && value !== "" ? [String(value)] : []);

/** Facts have no limits of their own on the backend; these keep them as short as About Me's details were. */
const LIMITS = {
  rows: METADATA_LIMITS.details,
  values: METADATA_LIMITS.evidenceSkills,
  label: METADATA_LIMITS.detailKeyLength,
  value: METADATA_LIMITS.detailValueLength,
};

/** Typed text as a value of the kind it replaces: a number stays a number and a yes/no stays one when the text reads as one. */
export function typedValue(text: string, previous: unknown): Scalar {
  if (typeof previous === "number" && text.trim() !== "" && Number.isFinite(Number(text))) return Number(text);
  if (typeof previous === "boolean" && (text === "true" || text === "false")) return text === "true";
  return text;
}

/**
 * A row's value after its chips change (one edited, removed or added): an
 * untouched chip keeps its stored value, an edited one takes the type of the
 * value it replaces (see {@link typedValue}). A list stays a list; otherwise
 * one chip is a single value and a second turns it into a list of text.
 * Undefined when no chip is left.
 */
export function factValue(texts: string[], previous: unknown): unknown {
  const old: Scalar[] = isList(previous) ? previous : chipsOf(previous).length > 0 ? [previous as Scalar] : [];
  let from = 0;
  const next = texts.map((text, index) => {
    for (let at = from; at < old.length; at++) {
      if (String(old[at]) === text) {
        from = at + 1;
        return old[at];
      }
    }
    return index < old.length ? typedValue(text, old[index]) : text;
  });
  if (next.length === 0) return undefined;
  if (Array.isArray(previous)) return next;
  return next.length === 1 ? next[0] : next.map(String);
}

/**
 * An entry's facts as one table: each row's label in plain words on the
 * left, edited in place, and its values as chips on the right, with "+ add"
 * for another. A row's x (on hover or focus) removes it, and "Add a row" asks
 * for the label, then the first value. A value of another shape (an object)
 * is a read-only row, kept as stored. Suggested labels the entry lacks show
 * as empty rows, saved once they get a value. On phones the label sits above
 * its chips. Focus moves to the next row after a remove and back to the add
 * button after an add.
 */
export default function EntryFacts({ facts, onChange, onInvalid, owner, canAdd, suggested = [], disabled = false }: EntryFactsProps) {
  // The row being added: its label once typed (null while asking for it), and a rejected value to open again with.
  const [adding, setAdding] = useState<{ label: string | null; value?: string } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  // After a save that removes a row: the position whose remove button takes focus. After a suggested row gets its
  // first value: that row (by key), whose "+ add" takes focus.
  const focusAfter = useRef<{ index: number } | { key: string } | null>(null);
  const headingId = useId();
  const entries = Object.entries(facts).filter(([, value]) => value !== undefined);
  const named = (text: string) => `${text} in ${owner}`;
  const removable = !disabled;

  useEffect(() => {
    const target = focusAfter.current;
    const root = rootRef.current;
    if (target === null || !root) return;
    focusAfter.current = null;
    if ("key" in target) {
      const row = Array.from(root.querySelectorAll<HTMLElement>("[data-fact-row]")).find((element) => element.dataset.factRow === target.key);
      row?.querySelector<HTMLElement>("[data-chip-add]")?.focus();
      return;
    }
    const buttons = root.querySelectorAll<HTMLElement>("[data-fact-remove]");
    (buttons[Math.min(target.index, buttons.length - 1)] ?? addRef.current ?? root)?.focus();
  }, [facts]);

  const full = entries.length >= LIMITS.rows;
  const offered = disabled || full ? [] : suggested.filter((label) => !entries.some(([key]) => sameFactLabel(key, label)));
  const canAddRow = canAdd && !disabled && !full;
  if (entries.length === 0 && offered.length === 0 && !canAddRow) return null;

  const without = (key: string) => Object.fromEntries(entries.filter(([other]) => other !== key));

  const setChips = (key: string, index: number) => (texts: string[]) => {
    const value = factValue(texts, facts[key]);
    if (value !== undefined) return onChange({ ...facts, [key]: value });
    // The last chip went: so does the row.
    focusAfter.current = { index };
    return onChange(without(key));
  };

  const rename = (key: string, text: string) => {
    const label = text.trim();
    if (label === "") return onInvalid("A row needs a label.");
    const other = entries.find(([otherKey]) => otherKey !== key && sameFactLabel(otherKey, label));
    if (other) return onInvalid(`There is already a row called ${factLabel(other[0])}.`);
    // The label is stored as typed, in place, so the row keeps its position.
    return onChange(Object.fromEntries(entries.map(([otherKey, value]) => [otherKey === key ? label : otherKey, value])));
  };

  /** Adds a value under a label: to the row that has it (in any spelling), else as a new row. */
  const addValue = (label: string, text: string, focusRow = false) => {
    const existing = entries.find(([key]) => sameFactLabel(key, label));
    if (existing && !isEditable(existing[1])) return onInvalid(`There is already a row called ${factLabel(existing[0])}.`);
    if (existing && chipsOf(existing[1]).length >= LIMITS.values) return onInvalid(`${factLabel(existing[0])} already has ${LIMITS.values} values.`);
    const key = existing?.[0] ?? label;
    if (focusRow) focusAfter.current = { key };
    return onChange({ ...facts, [key]: factValue([...chipsOf(existing?.[1]), text], existing?.[1]) });
  };

  const finishAdd = (label: string, text: string) => {
    setAdding(null);
    void Promise.resolve(addValue(label, text)).then((ok) => ok === false && setAdding({ label, value: text }));
  };

  const rowSx = (theme: Theme) => ({
    display: "grid",
    gridTemplateColumns: `min(200px, 35%) minmax(0, 1fr)${removable ? " 36px" : ""}`,
    "& + &": { borderTop: 1, borderColor: "divider" },
    "& .fact-remove": { opacity: 0, transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}` },
    "&:hover .fact-remove, &:focus-within .fact-remove": { opacity: 1 },
    "@media (hover: none)": { "& .fact-remove": { opacity: 1 } },
    [theme.containerQueries.down(600)]: { gridTemplateColumns: removable ? "minmax(0, 1fr) 36px" : "minmax(0, 1fr)" },
  });
  const labelSx = (theme: Theme) => ({
    px: 1.75,
    py: 1.25,
    minWidth: 0,
    typography: "body2",
    color: "text.secondary",
    bgcolor: "background.default",
    overflowWrap: "anywhere" as const,
    [theme.containerQueries.down(600)]: { gridColumn: 1, gridRow: 1, pb: 0, bgcolor: "transparent" },
  });
  const valuesSx = (theme: Theme) => ({
    px: 1.5,
    py: 1.125,
    minWidth: 0,
    [theme.containerQueries.down(600)]: { gridColumn: "1 / -1", gridRow: 2, pt: 0.75 },
  });
  const removeSx = (theme: Theme) => ({
    display: "flex",
    justifyContent: "center",
    pt: 0.75,
    [theme.containerQueries.down(600)]: { gridColumn: 2, gridRow: 1, pt: 0.5 },
  });

  const row = (key: string, label: ReactNode, values: ReactNode, remove?: ReactNode) => (
    <Box key={key} role="row" data-fact-row={key} sx={rowSx}>
      <Box role="rowheader" sx={labelSx}>
        {label}
      </Box>
      <Box role="cell" sx={valuesSx}>
        {values}
      </Box>
      {removable && (
        <Box role="cell" sx={removeSx}>
          {remove}
        </Box>
      )}
    </Box>
  );

  const chips = (key: string, label: string, items: string[], onSet: (texts: string[]) => SaveResult) => (
    <ChipList
      items={items}
      onChange={onSet}
      label={named(label)}
      itemName="Value"
      owner={named(label)}
      addText="+ add"
      addLabel={`Add to ${named(label)}`}
      newLabel={`New value for ${named(label)}`}
      newPlaceholder="Value"
      maxItems={LIMITS.values}
      maxLength={LIMITS.value}
      disabled={disabled}
    />
  );

  return (
    <Box
      ref={rootRef}
      // With no rows, a list entry shows "Add a row" only while it is pointed at or edited (see ProfileEntry).
      className={entries.length === 0 && offered.length === 0 && !adding ? "entry-empty" : undefined}
      sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}
    >
      {(entries.length > 0 || offered.length > 0 || adding) && (
        <>
          <Typography id={headingId} variant="caption" color="text.secondary" component="h4">
            Facts
          </Typography>
          <Box
            role="table"
            aria-labelledby={headingId}
            sx={(theme) => ({ border: 1, borderColor: "divider", borderRadius: `${theme.tokens.radius.md}px`, overflow: "hidden" })}
          >
            {entries.map(([key, value], index) => {
              const label = factLabel(key);
              if (!isEditable(value)) {
                return row(
                  key,
                  label,
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere", py: 0.125 }}>
                    {metadataText(value)}
                  </Typography>
                );
              }
              return row(
                key,
                <InlineEditable
                  value={label}
                  onSave={(text) => rename(key, text)}
                  label={named(`${label} label`)}
                  placeholder="Label"
                  variant="body2"
                  maxLength={LIMITS.label}
                  disabled={disabled}
                />,
                chips(key, label, chipsOf(value), setChips(key, index)),
                <IconButton
                  size="small"
                  className="fact-remove"
                  data-fact-remove
                  aria-label={`Remove ${label} from ${owner}`}
                  onClick={() => {
                    focusAfter.current = { index };
                    void onChange(without(key));
                  }}
                  sx={{ color: "text.secondary" }}
                >
                  <CloseIcon fontSize="inherit" />
                </IconButton>
              );
            })}
            {offered.map((label) => row(`suggested:${label}`, label, chips(label, label, [], (texts) => addValue(label, texts[0] ?? "", true))))}
            {adding &&
              row(
                "adding",
                adding.label === null ? (
                  <InlineAdd
                    label={named("New row label")}
                    placeholder="Label"
                    maxLength={LIMITS.label}
                    returnFocusRef={addRef}
                    disabled={disabled}
                    onAdd={(label) => setAdding({ label })}
                    onCancel={() => setAdding(null)}
                  />
                ) : (
                  factLabel(adding.label)
                ),
                adding.label !== null && (
                  <InlineAdd
                    label={named(`First value of ${factLabel(adding.label)}`)}
                    placeholder="Value"
                    maxLength={LIMITS.value}
                    initialValue={adding.value}
                    returnFocusRef={addRef}
                    disabled={disabled}
                    onAdd={(text) => finishAdd(adding.label as string, text)}
                    onCancel={() => setAdding(null)}
                  />
                )
              )}
          </Box>
        </>
      )}
      {canAddRow && !adding && (
        <Button
          ref={addRef}
          size="small"
          variant="text"
          color="inherit"
          startIcon={<AddIcon />}
          onClick={() => setAdding({ label: null })}
          aria-label={named("Add a row to the facts")}
          sx={{ alignSelf: "flex-start", color: "text.secondary" }}
        >
          Add a row
        </Button>
      )}
    </Box>
  );
}
