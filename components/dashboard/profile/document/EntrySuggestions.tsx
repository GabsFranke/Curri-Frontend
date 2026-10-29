"use client";

import { Fragment } from "react";
import Box from "@mui/material/Box";
import Suggestion from "@/components/ui/Suggestion";
import type { ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import { changedLines, type EntryLine } from "./profileEntryFields";
import type { ProfileData } from "./useProfileSection";

export interface EntrySuggestionsProps {
  schema: SectionSchema;
  /** The entry as it is now; null for an entry Curri proposes to add. */
  active: ProfileItem<ProfileData> | null;
  drafts: ProfileItem<ProfileData>[];
  onAccept: (draft: ProfileItem<ProfileData>) => void;
  onUndo: (draft: ProfileItem<ProfileData>) => void;
}

/** Lines one under the other; with `breakAfter` the last one ends the line too, so what follows starts below it. */
function Lines({ lines, breakAfter = false }: { lines: EntryLine[]; breakAfter?: boolean }) {
  return (
    <>
      {lines.map((line, index) => (
        <Fragment key={line.id}>
          {line.text}
          {(breakAfter || index < lines.length - 1) && <br />}
        </Fragment>
      ))}
    </>
  );
}

/**
 * Pending versions of an entry (Curri's proposals, or a draft) as tracked
 * changes: the lines they change struck out and inserted, with Accept and
 * Undo. With several pending versions each shows on its own, and accepting
 * one drops the others.
 */
export default function EntrySuggestions({ schema, active, drafts, onAccept, onUndo }: EntrySuggestionsProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {drafts.map((draft) => {
        const { before, after, groups } = changedLines(schema, active?.data, draft.data);
        const who = draft.version.created_by === "AGENT" ? "Suggested by Curri" : "Your draft";
        return (
          <Suggestion
            key={draft.version.id}
            before={<Lines lines={before} breakAfter={after.length > 0} />}
            after={<Lines lines={after} />}
            reason={groups.length > 0 ? `${who} · ${groups.join(", ")}` : who}
            onAccept={() => onAccept(draft)}
            onUndo={() => onUndo(draft)}
          />
        );
      })}
    </Box>
  );
}
