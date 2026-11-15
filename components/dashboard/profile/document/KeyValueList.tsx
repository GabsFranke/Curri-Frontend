"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import InlineEditable from "@/components/ui/InlineEditable";
import InlineAdd from "./InlineAdd";
import type { SaveResult } from "./EvidenceChips";

export interface KeyValueRow {
  key: string;
  value: string;
}

export interface KeyValueListProps {
  rows: KeyValueRow[];
  /** Every row after a change. A row cleared to blank is passed as it is; the caller drops it. */
  onChange: (rows: KeyValueRow[]) => SaveResult;
  /** What one row is, for accessible names: "Link". */
  rowName: string;
  /** What the rows belong to, added to the accessible names when several lists show: "Fact 1 name in Bloom Health". */
  owner?: string;
  keyPlaceholder: string;
  valuePlaceholder: string;
  /** The add button's text; without it the list takes no new rows. */
  addLabel?: string;
  keyMaxLength?: number;
  valueMaxLength?: number;
  /** The most rows it takes (the backend's limit); the add button goes at that many. */
  maxRows?: number;
  disabled?: boolean;
}

/** A cell of the grid; every row but the first has a line above it. */
const cellSx = (theme: Theme, ruled: boolean) => ({
  px: 1.5,
  py: 1,
  minWidth: 0,
  borderTop: ruled ? 1 : 0,
  borderColor: "divider",
  [theme.containerQueries.down(600)]: { py: 0.75 },
});

/**
 * Key and value rows (the About links),
 * each side edited in place, with a remove button per row. "Add" asks for
 * the key, then the value; a row is only passed on once it has both. Focus
 * moves to the next row after a remove and back to the add button after an add.
 */
export default function KeyValueList({
  rows,
  onChange,
  rowName,
  owner,
  keyPlaceholder,
  valuePlaceholder,
  addLabel,
  keyMaxLength,
  valueMaxLength,
  maxRows,
  disabled = false,
}: KeyValueListProps) {
  const t = useTranslations("app.profile.keyValue");
  const locale = useLocale();
  // The row being added: its key once typed (null while asking for it), and the text a rejected add opens again with.
  const [adding, setAdding] = useState<{ key: string | null; value?: string } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  // After a remove: the position whose row takes focus (or the add button when none is left).
  const focusAt = useRef<number | null>(null);
  const name = (text: string) => (owner ? t("owned", { text, owner }) : text);

  useEffect(() => {
    if (focusAt.current === null) return;
    const buttons = gridRef.current?.querySelectorAll<HTMLElement>("[data-row-remove]") ?? [];
    const target = buttons[Math.min(focusAt.current, buttons.length - 1)] ?? addRef.current;
    focusAt.current = null;
    target?.focus();
  }, [rows]);

  const update = (index: number, change: Partial<KeyValueRow>) =>
    onChange(rows.map((row, position) => (position === index ? { ...row, ...change } : row)));

  const add = (row: KeyValueRow) => {
    setAdding(null);
    void Promise.resolve(onChange([...rows, row])).then((ok) => ok === false && setAdding(row));
  };

  const canAdd = addLabel !== undefined && (maxRows === undefined || rows.length < maxRows);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {(rows.length > 0 || adding) && (
        <Box
          ref={gridRef}
          sx={(theme) => ({
            display: "grid",
            gridTemplateColumns: "minmax(0, 200px) minmax(0, 1fr) auto",
            border: 1,
            borderColor: "divider",
            borderRadius: `${theme.tokens.radius.md}px`,
            overflow: "hidden",
            typography: "body2",
            [theme.containerQueries.down(600)]: { gridTemplateColumns: "minmax(0, 1fr) auto" },
          })}
        >
          {rows.map((row, index) => (
            <Box key={index} sx={{ display: "contents" }}>
              <Box
                sx={(theme) => ({
                  ...cellSx(theme, index > 0),
                  color: "text.secondary",
                  bgcolor: "background.default",
                  [theme.containerQueries.down(600)]: { gridColumn: "1 / -1", pb: 0, bgcolor: "transparent" },
                })}
              >
                <InlineEditable
                  value={row.key}
                  onSave={(key) => update(index, { key })}
                  label={name(t("rowName", { row: rowName, number: index + 1 }))}
                  placeholder={keyPlaceholder}
                  variant="body2"
                  maxLength={keyMaxLength}
                  disabled={disabled}
                />
              </Box>
              <Box sx={(theme) => ({ ...cellSx(theme, index > 0), [theme.containerQueries.down(600)]: { borderTop: 0, pt: 0.25 } })}>
                <InlineEditable
                  value={row.value}
                  onSave={(value) => update(index, { value })}
                  label={name(t("rowValue", { row: rowName, number: index + 1 }))}
                  placeholder={valuePlaceholder}
                  variant="body2"
                  maxLength={valueMaxLength}
                  disabled={disabled}
                />
              </Box>
              <Box sx={(theme) => ({ ...cellSx(theme, index > 0), px: 0.5, [theme.containerQueries.down(600)]: { borderTop: 0, pt: 0.25 } })}>
                {!disabled && (
                  <Tooltip title={t("remove")}>
                    <IconButton
                      size="small"
                      data-row-remove
                      aria-label={name(t("removeRow", { name: row.key || t("rowNumber", { row: rowName, number: index + 1 }) }))}
                      onClick={() => {
                        focusAt.current = index;
                        void onChange(rows.filter((_, other) => other !== index));
                      }}
                      sx={{ color: "text.secondary" }}
                    >
                      <CloseIcon fontSize="inherit" />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
            </Box>
          ))}
          {adding && (
            <Box sx={{ display: "contents" }}>
              <Box
                sx={(theme) => ({
                  ...cellSx(theme, rows.length > 0),
                  bgcolor: "background.default",
                  [theme.containerQueries.down(600)]: { gridColumn: "1 / -1", pb: 0, bgcolor: "transparent" },
                })}
              >
                {adding.key === null ? (
                  <InlineAdd
                    label={name(t("newName", { row: rowName.toLocaleLowerCase(locale) }))}
                    placeholder={keyPlaceholder}
                    maxLength={keyMaxLength}
                    returnFocusRef={addRef}
                    disabled={disabled}
                    onAdd={(key) => setAdding({ key })}
                    onCancel={() => setAdding(null)}
                  />
                ) : (
                  <Box component="span" sx={{ color: "text.secondary" }}>
                    {adding.key}
                  </Box>
                )}
              </Box>
              <Box sx={(theme) => ({ ...cellSx(theme, rows.length > 0), [theme.containerQueries.down(600)]: { borderTop: 0, pt: 0.25 } })}>
                {adding.key !== null && (
                  <InlineAdd
                    label={name(t("newValue", { row: rowName.toLocaleLowerCase(locale) }))}
                    placeholder={valuePlaceholder}
                    maxLength={valueMaxLength}
                    initialValue={adding.value}
                    returnFocusRef={addRef}
                    disabled={disabled}
                    onAdd={(value) => add({ key: adding.key as string, value })}
                    onCancel={() => setAdding(null)}
                  />
                )}
              </Box>
              <Box sx={(theme) => ({ ...cellSx(theme, rows.length > 0), [theme.containerQueries.down(600)]: { borderTop: 0 } })} />
            </Box>
          )}
        </Box>
      )}
      {!disabled && !adding && canAdd && (
        <Button
          ref={addRef}
          size="small"
          variant="text"
          color="inherit"
          startIcon={<AddIcon />}
          onClick={() => setAdding({ key: null })}
          aria-label={owner ? name(addLabel) : undefined}
          sx={{ alignSelf: "flex-start", color: "text.secondary" }}
        >
          {addLabel}
        </Button>
      )}
    </Box>
  );
}
