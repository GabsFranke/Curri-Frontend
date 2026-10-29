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
 * edited in place. A row cleared to blank is dropped when saved. Its saves
 * wait in line with About Me's own, so neither undoes the other.
 */
export default function ProfileDetails({ sectionType, id, onCount }: ProfileDetailsProps) {
  const section = useProfileSection(sectionType);
  const entry = section.entries[0] ?? null;
  const readOnly = (entry?.drafts.length ?? 0) > 0;
  const [error, setError] = useState<string | null>(null);
  const rows = readDetails(readMetadata((entry?.active?.data ?? {}) as ProfileData));

  useEffect(() => {
    onCount?.(rows.length);
  }, [rows.length, onCount]);

  /** Saves the rows into About Me's latest data; resolves whether it was saved, so a rejected row keeps its text. */
  const save = async (next: KeyValueRow[]): Promise<boolean> => {
    // Curri's version of About Me arrived meanwhile: a save now would take its version number.
    if (readOnly) {
      setError("Not saved: accept or undo the suggestion on About first.");
      return false;
    }
    const details = cleanDetails(next);
    setError(null);
    try {
      await section.save(entry, (current) => withMetadata(current, { ...readMetadata(current), details }));
      return true;
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Could not save. Please try again.");
      return false;
    }
  };

  return (
    <Box
      component="section"
      id={id}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      sx={{ display: "flex", flexDirection: "column", gap: 1.5, scrollMarginTop: 16 }}
    >
      <Box sx={{ pb: 1, borderBottom: 1, borderColor: "divider" }}>
        <Typography id={`${id}-title`} variant="h5" component="h2" sx={(theme) => ({ fontFamily: theme.tokens.font.display })}>
          Details
        </Typography>
      </Box>
      {error && <InlineError message={error} onDismiss={() => setError(null)} />}
      <KeyValueList
        rows={rows}
        onChange={save}
        rowName="Detail"
        keyPlaceholder="Detail"
        valuePlaceholder="Value"
        addLabel="Add a detail"
        keyMaxLength={METADATA_LIMITS.detailKeyLength}
        valueMaxLength={METADATA_LIMITS.detailValueLength}
        maxRows={METADATA_LIMITS.details}
        disabled={readOnly || section.isLoading || Boolean(section.error && !entry)}
      />
    </Box>
  );
}
