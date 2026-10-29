"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { format, isValid, parseISO } from "date-fns";
import type { CreatorType, ItemVersion } from "@/types/profile-schema.types";

export interface EntryHistoryProps {
  versions: ItemVersion<unknown>[];
  /** The version shown now (the active one). */
  currentVersionId?: string;
  onRestore: (versionId: string) => void;
  onClose: () => void;
  /** While a restore runs, the Restore buttons wait. */
  busy?: boolean;
}

const CREATOR: Record<CreatorType, string> = { USER: "You", AGENT: "Curri", IMPORT: "Imported" };

const when = (value: string) => {
  const date = parseISO(value);
  return isValid(date) ? format(date, "MMM d, yyyy") : value;
};

/**
 * An entry's versions, newest first, inline under the entry: who made each
 * and when, which one is current, and Restore on earlier ones (restoring
 * makes a new current version from the old one).
 */
export default function EntryHistory({ versions, currentVersionId, onRestore, onClose, busy = false }: EntryHistoryProps) {
  const sorted = [...versions].sort((a, b) => b.version - a.version);

  return (
    <Box
      component="section"
      aria-label="History"
      sx={(theme) => ({
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.md}px`,
        bgcolor: "background.default",
        px: 1.5,
        py: 1,
      })}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
        <Typography variant="caption" color="text.secondary" component="h4" sx={{ flex: 1 }}>
          History
        </Typography>
        <Button size="small" variant="text" color="inherit" onClick={onClose} sx={{ color: "text.secondary" }}>
          Hide
        </Button>
      </Box>
      {sorted.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 0.5 }}>
          No earlier versions.
        </Typography>
      ) : (
        <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {sorted.map((version) => {
            const current = version.id === currentVersionId;
            const canRestore = !current && version.status === "SUPERSEDED";
            return (
              <Box
                component="li"
                key={version.id}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  minHeight: 36,
                  borderTop: 1,
                  borderColor: "divider",
                  typography: "body2",
                  "&:first-of-type": { borderTop: 0 },
                }}
              >
                <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, color: "text.secondary", minWidth: 28 })}>
                  v{version.version}
                </Box>
                <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                  {CREATOR[version.created_by] ?? version.created_by} · {when(version.created_at)}
                </Box>
                {current && (
                  <Typography variant="caption" color="text.secondary">
                    Current
                  </Typography>
                )}
                {version.status === "DRAFT" && (
                  <Typography variant="caption" color="primary.text">
                    Suggested
                  </Typography>
                )}
                {canRestore && (
                  <Button size="small" variant="text" color="inherit" disabled={busy} onClick={() => onRestore(version.id)}>
                    Restore
                  </Button>
                )}
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
