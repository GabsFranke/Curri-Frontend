"use client";

import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { useTheme, type Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import InlineEditable from "@/components/ui/InlineEditable";
import { ChipList, ReadOnlyChips, type SaveResult } from "./EvidenceChips";
import InlineAdd from "./InlineAdd";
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
  /** Metadata keys a row can't be called (the evidence, and About Me's details). */
  reserved?: readonly string[];
  disabled?: boolean;
}

type Scalar = string | number | boolean;

const isScalar = (value: unknown): value is Scalar =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";
const isList = (value: unknown): value is Scalar[] => Array.isArray(value) && value.every(isScalar);
/** A value the table edits as chips: none yet, one, or a list. Anything else (an object, a list holding objects) is read-only, see {@link NestedFact}. */
const isEditable = (value: unknown) => value === null || isScalar(value) || isList(value);
/** What a yes/no reads as on its chip. The table passes the site language's words; the English ones are the default. */
export interface YesNoWords {
  yes: string;
  no: string;
}
const ENGLISH_WORDS: YesNoWords = { yes: "Yes", no: "No" };

/** A value as its chip: a yes/no reads as the words. */
const chipText = (value: Scalar, words: YesNoWords) => (typeof value === "boolean" ? (value ? words.yes : words.no) : String(value));
const chipsOf = (value: unknown, words: YesNoWords): string[] =>
  isList(value) ? value.map((item) => chipText(item, words)) : isScalar(value) && value !== "" ? [chipText(value, words)] : [];

/** Up to this many values stay open; more start as one line. */
const OPEN_UP_TO = 4;

/** One value of a nested fact: the keys leading to it (as labels) and its chips. */
type Leaf = { path: string[]; items: string[] };

/** Every value of a nested fact with its path, an object inside a list adding no step. */
const factLeaves = (value: unknown, words: YesNoWords, path: string[] = []): Leaf[] => {
  if (isEditable(value)) return [{ path, items: chipsOf(value, words) }];
  if (Array.isArray(value)) return value.flatMap((item) => factLeaves(item, words, path));
  return Object.entries((value ?? {}) as Record<string, unknown>).flatMap(([key, item]) =>
    factLeaves(item, words, [...path, factLabel(key)])
  );
};

/** A nested fact's values as read-only chips beside their paths ("Schemas · User content"). `name` is the row's accessible name. */
function NestedRows({ leaves, name }: { leaves: Leaf[]; name: string }) {
  const t = useTranslations("app.profile.facts");
  return (
    <Box
      component="dl"
      sx={{ m: 0, display: "grid", gridTemplateColumns: "min(150px, 40%) minmax(0, 1fr)", columnGap: 1.5, rowGap: 0.75, alignItems: "start" }}
    >
      {leaves.map((leaf, index) => {
        const path = leaf.path.join(" · ");
        return (
          <Fragment key={index}>
            <Typography component="dt" variant="caption" sx={{ color: "text.secondary", overflowWrap: "anywhere", pt: 0.25 }}>
              {path}
            </Typography>
            <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
              {leaf.items.length > 0 ? (
                <ReadOnlyChips items={leaf.items} label={path ? t("named", { text: path, owner: name }) : name} />
              ) : (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {t("empty")}
                </Typography>
              )}
            </Box>
          </Fragment>
        );
      })}
    </Box>
  );
}

/**
 * A value the table can't edit (an object, or a list holding objects) as
 * {@link NestedRows}. More than {@link OPEN_UP_TO} values start as one line
 * (the keys, or the count for a list) that opens with +/-; none at all reads
 * "Empty". `name` is the row's accessible name, also the toggle's.
 */
function NestedFact({ value, name }: { value: unknown; name: string }) {
  const t = useTranslations("app.profile.facts");
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const leaves = factLeaves(value, { yes: t("yes"), no: t("no") });
  if (leaves.length === 0) {
    return (
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {t("empty")}
      </Typography>
    );
  }
  const rows = <NestedRows leaves={leaves} name={name} />;
  if (leaves.length <= OPEN_UP_TO) return rows;
  const summary = Array.isArray(value) ? t("valueCount", { count: leaves.length }) : Object.keys(value as object).map(factLabel).join(", ");
  return (
    <>
      <ButtonBase
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={name}
        sx={{
          width: "100%",
          justifyContent: "space-between",
          gap: 1,
          minHeight: 22,
          textAlign: "left",
          typography: "body2",
          color: "text.secondary",
          borderRadius: `${theme.tokens.radius.sm}px`,
          "&:hover": { color: "text.primary" },
          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        }}
      >
        <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {summary}
        </Box>
        <Box component="span" aria-hidden sx={{ fontFamily: theme.tokens.font.mono }}>
          {open ? "−" : "+"}
        </Box>
      </ButtonBase>
      <Collapse in={open} timeout={theme.tokens.motion.base} unmountOnExit>
        <Box sx={{ pt: 1 }}>{rows}</Box>
      </Collapse>
    </>
  );
}

/** Facts have no limits of their own on the backend; these keep them as short as About Me's details were. */
const LIMITS = {
  rows: METADATA_LIMITS.details,
  values: METADATA_LIMITS.evidenceSkills,
  label: METADATA_LIMITS.detailKeyLength,
  value: METADATA_LIMITS.detailValueLength,
};

const sameWord = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Typed text as a value of the kind it replaces: a number stays a number when
 * the text is a plain decimal ("12", "-3.5"), and a yes/no stays one when the
 * text reads Yes, No, true or false.
 */
export function typedValue(text: string, previous: unknown, words: YesNoWords = ENGLISH_WORDS): Scalar {
  const trimmed = text.trim();
  if (typeof previous === "number" && /^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (typeof previous === "boolean" && (/^(yes|true)$/i.test(trimmed) || sameWord(trimmed, words.yes))) return true;
  if (typeof previous === "boolean" && (/^(no|false)$/i.test(trimmed) || sameWord(trimmed, words.no))) return false;
  return text;
}

/**
 * A row's value after its chips change (one edited, removed or added): an
 * untouched chip keeps its stored value, an edited one takes the type of the
 * value it replaces, and an added one the type of the last value (see
 * {@link typedValue}). A list stays a list; otherwise one chip is a single
 * value and a second turns it into a list, of numbers when every value is
 * one and of text otherwise. Undefined when no chip is left.
 */
export function factValue(texts: string[], previous: unknown, words: YesNoWords = ENGLISH_WORDS): unknown {
  const old: Scalar[] = isList(previous) ? previous : chipsOf(previous, words).length > 0 ? [previous as Scalar] : [];
  let from = 0;
  const next = texts.map((text, index) => {
    for (let at = from; at < old.length; at++) {
      if (chipText(old[at], words) === text) {
        from = at + 1;
        return old[at];
      }
    }
    return typedValue(text, old[Math.min(index, old.length - 1)], words);
  });
  if (next.length === 0) return undefined;
  if (Array.isArray(previous)) return next;
  if (next.length === 1) return next[0];
  return next.every((value) => typeof value === "number") ? next : next.map((value) => chipText(value, words));
}

/**
 * An entry's facts as one table: each row's label in plain words on the
 * left, edited in place, and its values as chips on the right, with "+ add"
 * for another. A row's x (on hover or focus) removes it, and "Add a row" asks
 * for the label, then the first value. A value of another shape (an object)
 * is read-only, its values shown as chips beside their labels in plain words (a
 * nested key's label is its path, "Schemas · User content"), a long one
 * starting as one line that opens, and kept as stored until its x removes it. A
 * yes/no shows as Yes or No. A reserved label is refused. Suggested labels the
 * entry lacks show as empty rows, saved once they get a value. On phones the
 * label sits above its chips. Focus moves to the next row after a remove and back to the add
 * button after an add, but not after a save that fails.
 */
export default function EntryFacts({
  facts,
  onChange,
  onInvalid,
  owner,
  canAdd,
  suggested = [],
  reserved = ["evidence"],
  disabled = false,
}: EntryFactsProps) {
  const t = useTranslations("app.profile.facts");
  const words: YesNoWords = { yes: t("yes"), no: t("no") };
  // The row being added: its label once typed (null while asking for it), and a rejected value to open again with.
  const [adding, setAdding] = useState<{ label: string | null; value?: string } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  // After a save that removes a row: the position whose remove button takes focus. After a suggested row gets its
  // first value: that row (by key), whose "+ add" takes focus.
  const focusAfter = useRef<{ index: number } | { key: string } | null>(null);
  const headingId = useId();
  const entries = Object.entries(facts).filter(([, value]) => value !== undefined);
  const named = (text: string) => t("named", { text, owner });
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

  /** A save that fails moves no focus: the target set for it is dropped. */
  const unlessFailed = (result: SaveResult) => {
    void Promise.resolve(result).then((ok) => {
      if (ok === false) focusAfter.current = null;
    });
    return result;
  };

  const removeRow = (key: string, index: number) => {
    focusAfter.current = { index };
    return unlessFailed(onChange(Object.fromEntries(entries.filter(([other]) => other !== key))));
  };

  const setChips = (key: string, index: number) => (texts: string[]) => {
    const value = factValue(texts, facts[key], words);
    // The last chip went: so does the row.
    return value === undefined ? removeRow(key, index) : onChange({ ...facts, [key]: value });
  };

  const refuseReserved = (label: string) => {
    const taken = reserved.find((key) => sameFactLabel(key, label));
    return taken ? onInvalid(t("reservedLabel", { label: factLabel(taken) })) : null;
  };

  const rename = (key: string, text: string) => {
    const label = text.trim();
    if (label === "") return onInvalid(t("needsLabel"));
    const refused = refuseReserved(label);
    if (refused) return refused;
    const other = entries.find(([otherKey]) => otherKey !== key && sameFactLabel(otherKey, label));
    if (other) return onInvalid(t("duplicateLabel", { label: factLabel(other[0]) }));
    // The label is stored as typed, in place, so the row keeps its position.
    return onChange(Object.fromEntries(entries.map(([otherKey, value]) => [otherKey === key ? label : otherKey, value])));
  };

  /** Adds a value under a label: to the row that has it (in any spelling), else as a new row. */
  const addValue = (label: string, text: string, focusRow = false) => {
    const refused = refuseReserved(label);
    if (refused) return refused;
    const existing = entries.find(([key]) => sameFactLabel(key, label));
    if (existing && !isEditable(existing[1])) return onInvalid(t("duplicateLabel", { label: factLabel(existing[0]) }));
    if (existing && chipsOf(existing[1], words).length >= LIMITS.values) {
      return onInvalid(t("tooManyValues", { label: factLabel(existing[0]), count: LIMITS.values }));
    }
    const key = existing?.[0] ?? label;
    if (focusRow) focusAfter.current = { key };
    return unlessFailed(onChange({ ...facts, [key]: factValue([...chipsOf(existing?.[1], words), text], existing?.[1], words) }));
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
    px: 1.5,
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
    alignItems: "flex-start",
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
      itemName={t("value")}
      owner={named(label)}
      addText={t("addValue")}
      addLabel={t("addTo", { name: named(label) })}
      newLabel={t("newValueFor", { name: named(label) })}
      newPlaceholder={t("value")}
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
          <Typography id={headingId} variant="caption" component="h4" sx={{ color: "text.secondary" }}>
            {t("title")}
          </Typography>
          <Box
            role="table"
            aria-labelledby={headingId}
            sx={(theme) => ({ border: 1, borderColor: "divider", borderRadius: `${theme.tokens.radius.md}px`, overflow: "hidden" })}
          >
            {entries.map(([key, value], index) => {
              const label = factLabel(key);
              const remove = (
                <IconButton
                  size="small"
                  className="fact-remove"
                  data-fact-remove
                  aria-label={t("removeFrom", { label, owner })}
                  onClick={() => void removeRow(key, index)}
                  sx={{ color: "text.secondary" }}
                >
                  <CloseIcon fontSize="inherit" />
                </IconButton>
              );
              if (!isEditable(value)) {
                return row(
                  key,
                  label,
                  <NestedFact value={value} name={named(label)} />,
                  remove
                );
              }
              return row(
                key,
                <InlineEditable
                  value={label}
                  onSave={(text) => rename(key, text)}
                  label={named(t("labelOf", { label }))}
                  placeholder={t("label")}
                  variant="body2"
                  maxLength={LIMITS.label}
                  disabled={disabled}
                />,
                chips(key, label, chipsOf(value, words), setChips(key, index)),
                remove
              );
            })}
            {offered.map((label) => row(`suggested:${label}`, label, chips(label, label, [], (texts) => addValue(label, texts[0] ?? "", true))))}
            {adding &&
              row(
                "adding",
                adding.label === null ? (
                  <InlineAdd
                    label={named(t("newRowLabel"))}
                    placeholder={t("label")}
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
                    label={named(t("firstValueOf", { label: factLabel(adding.label) }))}
                    placeholder={t("value")}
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
          aria-label={named(t("addRowToFacts"))}
          sx={{ alignSelf: "flex-start", color: "text.secondary" }}
        >
          {t("addRow")}
        </Button>
      )}
    </Box>
  );
}
