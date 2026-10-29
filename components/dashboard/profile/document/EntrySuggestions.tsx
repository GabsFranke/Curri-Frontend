"use client";

import { Fragment, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Suggestion from "@/components/ui/Suggestion";
import type { ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import { changedLines, changedUnits, withUnit, type EntryLine } from "./profileEntryFields";
import type { ProfileData } from "./useProfileSection";

export interface EntrySuggestionsProps {
  schema: SectionSchema;
  /** The entry as it is now; null for an entry Curri proposes to add. */
  active: ProfileItem<ProfileData> | null;
  drafts: ProfileItem<ProfileData>[];
  onAccept: (draft: ProfileItem<ProfileData>) => void;
  onUndo: (draft: ProfileItem<ProfileData>) => void;
  /** Saves a version with one of its changes undone; with `accept`, accepts what is left of it. */
  onRevise: (draft: ProfileItem<ProfileData>, data: ProfileData, accept: boolean) => void;
}

/** Lines one under the other; with `breakAfter` the last one ends the line too, so what follows starts below it. */
export function Lines({ lines, breakAfter = false }: { lines: EntryLine[]; breakAfter?: boolean }) {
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

const whoMade = (draft: ProfileItem<ProfileData>) => (draft.version.created_by === "AGENT" ? "Suggested by Curri" : "Your draft");

/**
 * The changes of one pending version of an existing entry, each part (a
 * field, the highlights, a fact) with its own Accept and Undo. Undo takes
 * that change out of the version at once. Accept marks it; the version is
 * accepted once every change left in it is accepted (accepting one part of
 * a version alone would need a second version, which the server does not keep).
 */
function ChangesOneByOne({
  schema,
  active,
  draft,
  onAccept,
  onUndo,
  onRevise,
}: Omit<EntrySuggestionsProps, "drafts" | "active"> & { active: ProfileItem<ProfileData>; draft: ProfileItem<ProfileData> }) {
  const [accepted, setAccepted] = useState<string[]>([]);
  const units = changedUnits(schema, active.data, draft.data);
  const who = whoMade(draft);

  const accept = (unit: string) => {
    const next = [...accepted, unit];
    if (units.every((other) => next.includes(other.unit))) onAccept(draft);
    else setAccepted(next);
  };

  const undo = (unit: string) => {
    const rest = units.filter((other) => other.unit !== unit);
    setAccepted((current) => current.filter((other) => other !== unit));
    if (rest.length === 0) return onUndo(draft);
    onRevise(draft, withUnit(schema, draft.data, active.data, unit), rest.every((other) => accepted.includes(other.unit)));
  };

  return (
    <>
      {units.map(({ unit, before, after, groups }) => {
        const reason = `${who} · ${groups.join(", ")}`;
        return accepted.includes(unit) ? (
          <Box key={unit} sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap", color: "text.secondary", typography: "caption" }}>
            <span>{groups.join(", ")} · Accepted, saved once the other changes are settled</span>
            <Button size="small" variant="text" color="inherit" onClick={() => undo(unit)} aria-label={`Undo ${groups.join(", ")}`}>
              Undo
            </Button>
          </Box>
        ) : (
          <Suggestion
            key={unit}
            before={<Lines lines={before} breakAfter={after.length > 0} />}
            after={<Lines lines={after} />}
            reason={reason}
            onAccept={() => accept(unit)}
            onUndo={() => undo(unit)}
          />
        );
      })}
    </>
  );
}

/**
 * Pending versions of an entry (Curri's proposals, or a draft) as tracked
 * changes: the lines they change struck out and inserted, with Accept and
 * Undo. A version of an existing entry shows each changed part on its own
 * (see {@link ChangesOneByOne}). With several pending versions each shows
 * whole, and accepting one drops the others.
 */
export default function EntrySuggestions({ schema, active, drafts, onAccept, onUndo, onRevise }: EntrySuggestionsProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {drafts.map((draft) => {
        // A version that changes nothing shown (only a hidden field) still gets its Accept and Undo below.
        if (active && drafts.length === 1 && changedUnits(schema, active.data, draft.data).length > 0) {
          return (
            <ChangesOneByOne
              key={draft.version.id}
              schema={schema}
              active={active}
              draft={draft}
              onAccept={onAccept}
              onUndo={onUndo}
              onRevise={onRevise}
            />
          );
        }
        const { before, after, groups } = changedLines(schema, active?.data, draft.data);
        const who = whoMade(draft);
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
