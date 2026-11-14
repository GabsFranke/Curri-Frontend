"use client";

import { Fragment, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Suggestion from "@/components/ui/Suggestion";
import type { ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import { changedLines, changedUnits, withUnit, type EntryLine } from "./profileEntryFields";
import type { ProfileData } from "./useProfileSection";

export interface PendingChangesProps {
  schema: SectionSchema;
  /** The entry as it is now; null for an entry Curri proposes to add. */
  active: ProfileItem<ProfileData> | null;
  drafts: ProfileItem<ProfileData>[];
  /** A version action is running: Accept and Undo of a part wait, because they act on the draft as last loaded. */
  busy?: boolean;
  onAccept: (draft: ProfileItem<ProfileData>) => void;
  onUndo: (draft: ProfileItem<ProfileData>) => void;
  /** Saves a version with one of its changes undone; with `accept`, accepts what is left of it. */
  onRevise: (draft: ProfileItem<ProfileData>, data: ProfileData, accept: boolean) => void;
}

export interface PendingChanges {
  /** One pending version of an existing entry shows its changes part by part, each in its own place. */
  inline: boolean;
  /** The parts (a field, the highlights, a fact; see `changedUnits`) that changed, while the changes show inline; none otherwise. */
  units: string[];
  /**
   * One part's tracked change, to show in place of that part; undefined for a part with nothing pending. `inline`
   * is for a short value in a line (see `Suggestion`'s variants), `block` for paragraphs, lists and facts.
   */
  at: (unit: string, variant?: "block" | "inline") => ReactNode;
}

export interface EntrySuggestionsProps extends Pick<PendingChangesProps, "schema" | "active" | "drafts" | "onAccept" | "onUndo"> {
  pending: PendingChanges;
  /** Parts the entry shows itself, in place, when the changes are inline. */
  placed: ReadonlySet<string>;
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

const whoMade = (draft: ProfileItem<ProfileData>, t: ReturnType<typeof useTranslations<"app.profile.suggestions">>) =>
  draft.version.created_by === "AGENT" ? t("byCurri") : t("yourDraft");

/**
 * The changes of one pending version of an existing entry, each part (a
 * field, the highlights, a fact) with its own Accept and Undo, for the entry
 * to show where each part is. Undo takes that change out of the version at
 * once. Accept marks it; the version is accepted once every change left in it
 * is accepted (accepting one part of a version alone would need a second
 * version, which the server does not keep).
 */
export function usePendingChanges({ schema, active, drafts, busy = false, onAccept, onUndo, onRevise }: PendingChangesProps): PendingChanges {
  const t = useTranslations("app.profile.suggestions");
  const groupNames = { evidence: t("groups.evidence"), facts: t("groups.facts") };
  const [marked, setMarked] = useState<{ draftId: string; units: string[] }>({ draftId: "", units: [] });
  const draft = active && drafts.length === 1 ? drafts[0] : null;
  const changes = active && draft ? changedUnits(schema, active.data, draft.data, groupNames) : [];
  // A version that changes nothing shown (only a hidden field) still gets its Accept and Undo from EntrySuggestions.
  const inline = changes.length > 0;
  const accepted = marked.draftId === draft?.version.id ? marked.units : [];

  const accept = (unit: string) => {
    if (!draft || busy) return;
    const next = [...accepted, unit];
    if (changes.every((other) => next.includes(other.unit))) onAccept(draft);
    else setMarked({ draftId: draft.version.id, units: next });
  };

  const undo = (unit: string) => {
    if (!draft || !active || busy) return;
    const rest = changes.filter((other) => other.unit !== unit);
    setMarked({ draftId: draft.version.id, units: accepted.filter((other) => other !== unit) });
    if (rest.length === 0) return onUndo(draft);
    onRevise(draft, withUnit(schema, draft.data, active.data, unit), rest.every((other) => accepted.includes(other.unit)));
  };

  const at = (unit: string, variant: "block" | "inline" = "block"): ReactNode => {
    const change = changes.find((other) => other.unit === unit);
    if (!draft || !change) return undefined;
    const { before, after, groups } = change;
    const inline = variant === "inline";
    return accepted.includes(unit) ? (
      <Box
        key={unit}
        component={inline ? "span" : "div"}
        sx={{ display: inline ? "inline-flex" : "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap", color: "text.secondary", typography: "caption" }}
      >
        <span>{t("acceptedNote", { groups: groups.join(", ") })}</span>
        <Button size="small" variant="text" color="inherit" onClick={() => undo(unit)} aria-label={t("undoGroups", { groups: groups.join(", ") })}>
          {t("undo")}
        </Button>
      </Box>
    ) : (
      <Suggestion
        key={unit}
        before={inline && before.length === 0 ? null : <Lines lines={before} breakAfter={!inline && after.length > 0} />}
        after={inline && after.length === 0 ? null : <Lines lines={after} />}
        reason={t("reason", { who: whoMade(draft, t), groups: groups.join(", ") })}
        variant={variant}
        onAccept={() => accept(unit)}
        onUndo={() => undo(unit)}
      />
    );
  };

  return { inline, units: inline ? changes.map((change) => change.unit) : [], at };
}

/**
 * Pending versions of an entry (Curri's proposals, or a draft) as tracked
 * changes: the lines they change struck out and inserted, with Accept and
 * Undo. A version of an existing entry shows each changed part where the entry
 * shows that part (see {@link usePendingChanges}); only a part the entry has
 * no place for shows here. With several pending versions, or a proposed new
 * entry, each version shows whole, and accepting one drops the others.
 */
export default function EntrySuggestions({ schema, active, drafts, onAccept, onUndo, pending, placed }: EntrySuggestionsProps) {
  const t = useTranslations("app.profile.suggestions");
  if (pending.inline) {
    const rest = pending.units.filter((unit) => !placed.has(unit));
    return rest.length > 0 ? <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>{rest.map((unit) => pending.at(unit))}</Box> : null;
  }
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {drafts.map((draft) => {
        const { before, after, groups } = changedLines(schema, active?.data, draft.data, { evidence: t("groups.evidence"), facts: t("groups.facts") });
        const who = whoMade(draft, t);
        return (
          <Suggestion
            key={draft.version.id}
            before={<Lines lines={before} breakAfter={after.length > 0} />}
            after={<Lines lines={after} />}
            reason={groups.length > 0 ? t("reason", { who, groups: groups.join(", ") }) : who}
            onAccept={() => onAccept(draft)}
            onUndo={() => onUndo(draft)}
          />
        );
      })}
    </Box>
  );
}
