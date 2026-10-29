"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import InlineError from "./InlineError";
import KeyValueList, { type KeyValueRow } from "./KeyValueList";
import { METADATA_LIMITS, cleanDetails, readDetails, readMetadata, withMetadata } from "./profileMetadata";
import { useProfileSection, type ProfileData } from "./useProfileSection";

export interface ProfileDetailsProps {
  /** About Me's backend section type, where the details are kept. */
  sectionType: string;
  id: string;
  onCount?: (count: number) => void;
}

/**
 * The Details list: short facts about the person (work authorization,
 * notice period ...), kept as key and value rows in About Me's metadata and
 * edited in place. A row cleared to blank is dropped when saved.
 */
export default function ProfileDetails({ sectionType, id, onCount }: ProfileDetailsProps) {
  const section = useProfileSection(sectionType);
  const entry = section.entries[0] ?? null;
  const readOnly = (entry?.drafts.length ?? 0) > 0;
  const saved = (entry?.active?.data ?? {}) as ProfileData;
  const [pending, setPending] = useState<KeyValueRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const rows = pending ?? readDetails(readMetadata(saved));

  useEffect(() => {
    onCount?.(rows.length);
  }, [rows.length, onCount]);

  const save = async (next: KeyValueRow[]) => {
    const details = cleanDetails(next);
    setError(null);
    setPending(details);
    try {
      await section.save(entry, withMetadata(saved, { ...readMetadata(saved), details }));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Could not save. Please try again.");
      setResetKey((key) => key + 1);
    } finally {
      setPending((current) => (current === details ? null : current));
    }
  };

  return (
    <Box component="section" id={id} aria-labelledby={`${id}-title`} sx={{ display: "flex", flexDirection: "column", gap: 1.5, scrollMarginTop: 16 }}>
      <Box sx={{ pb: 1, borderBottom: 1, borderColor: "divider" }}>
        <Typography id={`${id}-title`} variant="h5" component="h2" sx={(theme) => ({ fontFamily: theme.tokens.font.display })}>
          Details
        </Typography>
      </Box>
      {error && <InlineError message={error} onDismiss={() => setError(null)} />}
      <KeyValueList
        key={resetKey}
        rows={rows}
        onChange={(next) => void save(next)}
        rowName="Detail"
        keyPlaceholder="Detail"
        valuePlaceholder="Value"
        addLabel="Add a detail"
        keyMaxLength={METADATA_LIMITS.detailKeyLength}
        valueMaxLength={METADATA_LIMITS.detailValueLength}
        disabled={readOnly || section.isLoading || Boolean(section.error && !entry)}
      />
    </Box>
  );
}
