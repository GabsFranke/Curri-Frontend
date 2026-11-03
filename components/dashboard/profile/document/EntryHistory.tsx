"use client";

import { useEffect, useId, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { format, isValid, parseISO } from "date-fns";
import type { CreatorType, ItemVersion, SectionSchema } from "@/types/profile-schema.types";
import { changedLines } from "./profileEntryFields";
import { Lines } from "./EntrySuggestions";

export interface EntryHistoryProps {
  schema: SectionSchema;
  /** The entry's name, for the region's accessible name. */
  label: string;
  versions: ItemVersion<unknown>[];
  /** The version shown now (the active one). */
  currentVersionId?: string;
  onRestore: (versionId: string) => void;
  onClose: () => void;
  /** While a restore runs, the Restore buttons wait. */
  busy?: boolean;
  /** When set, Restore is off and this says why (a pending suggestion takes the next version number). */
  restoreDisabledReason?: string;
}

const CREATOR: Record<CreatorType, string> = { USER: "You", AGENT: "Curri", IMPORT: "Imported" };

const when = (value: string) => {
  const date = parseISO(value);
  return isValid(date) ? format(date, "MMM d, yyyy") : value;
};

// Read by screen readers, which do not announce del and ins on their own.
const visuallyHidden = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

/** What one version changed from the one before it, as struck out and inserted lines. */
function VersionChanges({ schema, before, after, id }: { schema: SectionSchema; before?: unknown; after: unknown; id: string }) {
  const changes = changedLines(schema, before as Record<string, unknown> | undefined, after as Record<string, unknown>);
  return (
    <Box
      id={id}
      sx={(theme) => ({
        position: "relative",
        pb: 1,
        typography: "body2",
        "& del": { color: theme.palette.error.text, textDecoration: "line-through" },
        "& ins": {
          textDecoration: "none",
          bgcolor: theme.palette.primary.soft,
          boxShadow: `inset 0 -1px 0 ${theme.palette.primary.line}`,
          borderRadius: `${theme.tokens.radius.sm}px`,
        },
      })}
    >
      {changes.before.length === 0 && changes.after.length === 0 ? (
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          No changes
        </Typography>
      ) : (
        <>
          {changes.before.length > 0 && (
            <del>
              <Box component="span" sx={visuallyHidden}>
                Before:{" "}
              </Box>
              <Lines lines={changes.before} breakAfter={changes.after.length > 0} />
            </del>
          )}{" "}
          {changes.after.length > 0 && (
            <ins>
              <Box component="span" sx={visuallyHidden}>
                After:{" "}
              </Box>
              <Lines lines={changes.after} />
            </ins>
          )}
        </>
      )}
    </Box>
  );
}

/**
 * An entry's versions, newest first, inline under the entry: who made each
 * and when, what it changed from the version before it (on request), which
 * one is current, and Restore on earlier ones (restoring makes a new current
 * version from the old one). It takes focus when it opens.
 */
export default function EntryHistory({
  schema,
  label,
  versions,
  currentVersionId,
  onRestore,
  onClose,
  busy = false,
  restoreDisabledReason,
}: EntryHistoryProps) {
  const sorted = [...versions].sort((a, b) => b.version - a.version);
  const [open, setOpen] = useState<string[]>([]);
  const regionRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const changesId = useId();

  useEffect(() => {
    regionRef.current?.focus();
  }, []);

  return (
    <Box
      ref={regionRef}
      component="section"
      tabIndex={-1}
      aria-labelledby={titleId}
      sx={(theme) => ({
        // Holds the screen reader text placed inside it.
        position: "relative",
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.md}px`,
        bgcolor: "background.default",
        px: 1.5,
        py: 1,
        "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
      })}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
        <Typography
          id={titleId}
          variant="caption"
          component="h4"
          sx={{
            color: "text.secondary",
            flex: 1
          }}>
          History
          <Box component="span" sx={visuallyHidden}>
            {" "}
            of {label}
          </Box>
        </Typography>
        <Button size="small" variant="text" color="inherit" onClick={onClose} sx={{ color: "text.secondary" }}>
          Hide
        </Button>
      </Box>
      {restoreDisabledReason && (
        <Typography
          variant="caption"
          component="p"
          sx={{
            color: "text.secondary",
            mb: 0.5
          }}>
          {restoreDisabledReason}
        </Typography>
      )}
      {sorted.length === 0 ? (
        <Typography
          variant="body2"
          sx={{
            color: "text.secondary",
            py: 0.5
          }}>
          No earlier versions.
        </Typography>
      ) : (
        <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {sorted.map((version, index) => {
            const current = version.id === currentVersionId;
            const canRestore = !current && version.status === "SUPERSEDED";
            const expanded = open.includes(version.id);
            const rowChangesId = `${changesId}-${version.id}`;
            return (
              <Box
                component="li"
                key={version.id}
                sx={{ borderTop: 1, borderColor: "divider", typography: "body2", "&:first-of-type": { borderTop: 0 } }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minHeight: 36 }}>
                  <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, color: "text.secondary", minWidth: 28 })}>
                    v{version.version}
                  </Box>
                  <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                    {CREATOR[version.created_by] ?? version.created_by} · {when(version.created_at)}
                  </Box>
                  {current && (
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                      Current
                    </Typography>
                  )}
                  {version.status === "DRAFT" && (
                    <Typography variant="caption" sx={{ color: "primary.text" }}>
                      Suggested
                    </Typography>
                  )}
                  <Button
                    size="small"
                    variant="text"
                    color="inherit"
                    aria-expanded={expanded}
                    aria-controls={expanded ? rowChangesId : undefined}
                    aria-label={`Changes in version ${version.version}`}
                    onClick={() => setOpen((ids) => (expanded ? ids.filter((id) => id !== version.id) : [...ids, version.id]))}
                    sx={{ color: "text.secondary" }}
                  >
                    Changes
                  </Button>
                  {canRestore && (
                    <Button
                      size="small"
                      variant="text"
                      color="inherit"
                      disabled={busy || Boolean(restoreDisabledReason)}
                      aria-label={`Restore version ${version.version}`}
                      onClick={() => onRestore(version.id)}
                    >
                      Restore
                    </Button>
                  )}
                </Box>
                {expanded && <VersionChanges schema={schema} before={sorted[index + 1]?.data} after={version.data} id={rowChangesId} />}
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
