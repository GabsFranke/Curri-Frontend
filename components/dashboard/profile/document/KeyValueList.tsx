"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import InlineEditable from "@/components/ui/InlineEditable";
import InlineAdd from "./InlineAdd";

export interface KeyValueRow {
  key: string;
  value: string;
}

export interface KeyValueListProps {
  rows: KeyValueRow[];
  /** Every row after a change. A row cleared to blank is passed as it is; the caller drops it. */
  onChange: (rows: KeyValueRow[]) => void;
  /** What one row is, for accessible names: "Detail", "Link". */
  rowName: string;
  keyPlaceholder: string;
  valuePlaceholder: string;
  addLabel: string;
  keyMaxLength?: number;
  valueMaxLength?: number;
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
 * Key and value rows (the Details list, the About links), each side edited
 * in place, with a remove button per row. "Add" asks for the key, then the
 * value; a row is only passed on once it has both.
 */
export default function KeyValueList({
  rows,
  onChange,
  rowName,
  keyPlaceholder,
  valuePlaceholder,
  addLabel,
  keyMaxLength,
  valueMaxLength,
  disabled = false,
}: KeyValueListProps) {
  // The key of the row being added, once typed; null while asking for the key.
  const [adding, setAdding] = useState<{ key: string | null } | null>(null);

  const update = (index: number, change: Partial<KeyValueRow>) =>
    onChange(rows.map((row, position) => (position === index ? { ...row, ...change } : row)));

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {(rows.length > 0 || adding) && (
        <Box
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
                  [theme.containerQueries.down(600)]: { gridColumn: "1 / -1", pb: 0 },
                })}
              >
                <InlineEditable
                  value={row.key}
                  onSave={(key) => update(index, { key })}
                  label={`${rowName} ${index + 1} name`}
                  placeholder={keyPlaceholder}
                  variant="body2"
                  disabled={disabled}
                />
              </Box>
              <Box sx={(theme) => ({ ...cellSx(theme, index > 0), [theme.containerQueries.down(600)]: { borderTop: 0, pt: 0.25 } })}>
                <InlineEditable
                  value={row.value}
                  onSave={(value) => update(index, { value })}
                  label={`${rowName} ${index + 1} value`}
                  placeholder={valuePlaceholder}
                  variant="body2"
                  disabled={disabled}
                />
              </Box>
              <Box sx={(theme) => ({ ...cellSx(theme, index > 0), px: 0.5, [theme.containerQueries.down(600)]: { borderTop: 0, pt: 0.25 } })}>
                {!disabled && (
                  <Tooltip title="Remove">
                    <IconButton
                      size="small"
                      aria-label={`Remove ${row.key || `${rowName} ${index + 1}`}`}
                      onClick={() => onChange(rows.filter((_, other) => other !== index))}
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
              <Box sx={(theme) => ({ ...cellSx(theme, rows.length > 0), [theme.containerQueries.down(600)]: { gridColumn: "1 / -1", pb: 0 } })}>
                {adding.key === null ? (
                  <InlineAdd
                    label={`New ${rowName.toLowerCase()} name`}
                    placeholder={keyPlaceholder}
                    maxLength={keyMaxLength}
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
                    label={`New ${rowName.toLowerCase()} value`}
                    placeholder={valuePlaceholder}
                    maxLength={valueMaxLength}
                    onAdd={(value) => {
                      const key = adding.key as string;
                      setAdding(null);
                      onChange([...rows, { key, value }]);
                    }}
                    onCancel={() => setAdding(null)}
                  />
                )}
              </Box>
              <Box sx={(theme) => ({ ...cellSx(theme, rows.length > 0), [theme.containerQueries.down(600)]: { borderTop: 0 } })} />
            </Box>
          )}
        </Box>
      )}
      {!disabled && !adding && (
        <Button
          size="small"
          variant="text"
          color="inherit"
          startIcon={<AddIcon />}
          onClick={() => setAdding({ key: null })}
          sx={{ alignSelf: "flex-start", color: "text.secondary" }}
        >
          {addLabel}
        </Button>
      )}
    </Box>
  );
}
