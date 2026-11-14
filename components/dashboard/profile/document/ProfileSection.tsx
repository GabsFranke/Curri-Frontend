"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/Add";
import InlineConfirm from "@/components/ui/InlineConfirm";
import type { FieldDefinition, ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import type { SkillItem } from "@/config/schemas/skills.schema";
import { SkillsSection } from "../skills/SkillsSection";
import ProfileEntry from "./ProfileEntry";
import { useProfileSection, type ProfileChange, type ProfileEntryState } from "./useProfileSection";

export interface ProfileSectionProps {
  /** Backend section type, e.g. "EXPERIENCE". */
  sectionType: string;
  schema: SectionSchema;
  /** The id the outline links to. */
  id: string;
  /** The add button of a list section, e.g. "Add a role". */
  addLabel?: string;
  /** Hide the heading (About Me opens the document without one). */
  hideHeading?: boolean;
  /** Reports how many entries the section has and how many of Curri's suggestions are pending, for the outline. */
  onCount?: (count: number, pending: number) => void;
}

/** The value a new entry starts with for each field. */
function emptyValue(field: FieldDefinition): unknown {
  if (field.defaultValue !== undefined) return field.defaultValue;
  switch (field.type) {
    case "text":
    case "textarea":
    case "richText":
      return "";
    case "highlights":
    case "links":
    case "multiSelect":
      return [];
    case "number":
      return 0;
    case "boolean":
      return false;
    default:
      return null;
  }
}

/**
 * One section of the profile document: its heading with the add button, a
 * bar to accept or undo all of Curri's pending versions when there are
 * several, and its entries. A new entry is only saved once something is
 * typed in it, and stays first until the next add. Skills shows its entries
 * with its own component (`SkillsSection`); this section gives it its heading
 * and its load error.
 */
export default function ProfileSection({ sectionType, schema, id, addLabel, hideHeading = false, onCount }: ProfileSectionProps) {
  const t = useTranslations("app.profile.section");
  const locale = useLocale();
  const section = useProfileSection(sectionType);
  const { entries, draftItems, activeItems, isLoading, error } = section;
  // The entry being added: `key` names its saves until it has its canonical ID (`id`).
  const [newEntry, setNewEntry] = useState<{ key: string; id?: string } | null>(null);
  const newKeyPrefix = useId();
  const newCount = useRef(0);
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const [settling, setSettling] = useState(false);
  const settlingRef = useRef(false);
  const rootRef = useRef<HTMLElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const undoAllRef = useRef<HTMLButtonElement>(null);
  // A deleted entry and where it was: once it is gone, focus goes to the entry now there.
  const removed = useRef<{ id: string; index: number } | null>(null);
  const isList = schema.type === "list";
  const isSkills = schema.useCustomComponent && schema.id === "skills";

  const count = isSkills ? activeItems.length : entries.length;
  // Every pending version is one suggestion: a change to an entry or skill, a proposed new one, About Me's draft.
  const pending = draftItems.length;
  useEffect(() => {
    onCount?.(count, pending);
  }, [count, pending, onCount]);

  const created = newEntry?.id ? entries.find((entry) => entry.canonicalId === newEntry.id) : undefined;
  // Gone once deleted, or not shown yet.
  const showNew = Boolean(newEntry && (!newEntry.id || created));
  const others = entries.filter((entry) => entry !== created);

  useEffect(() => {
    const gone = removed.current;
    if (!gone || entries.some((entry) => entry.canonicalId === gone.id)) return;
    removed.current = null;
    const articles = rootRef.current?.querySelectorAll<HTMLElement>(":scope > article") ?? [];
    (articles[Math.min(gone.index, articles.length - 1)] ?? addRef.current ?? rootRef.current)?.focus();
  }, [entries]);

  const removeEntry = async (entry: ProfileEntryState) => {
    const shown = [...(showNew && created ? [created] : []), ...others];
    removed.current = { id: entry.canonicalId, index: shown.indexOf(entry) };
    try {
      await section.remove(entry);
    } catch (err) {
      removed.current = null;
      throw err;
    }
  };

  /** Brings the section's first pending suggestion into view and focuses it. */
  const showFirstPending = () => {
    const first = rootRef.current?.querySelector<HTMLElement>("[data-suggested]");
    if (!first) return;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    first.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "start" });
    first.focus({ preventScroll: true });
  };

  const addEntry = () => {
    newCount.current += 1;
    setNewEntry({ key: `${newKeyPrefix}-new-${newCount.current}` });
  };

  // The new entry saves under its own key; its first save fills every field with its empty value.
  const newSection = newEntry && {
    ...section,
    remove: removeEntry,
    save: async (entry: ProfileEntryState | null, change: ProfileChange) => {
      const empty = Object.fromEntries(schema.fields.map((field) => [field.key, emptyValue(field)]));
      const canonicalId = await section.save(entry, (current) => change(entry ? current : { ...empty, ...current }), newEntry.key);
      setNewEntry((current) => (current?.key === newEntry.key ? { ...current, id: canonicalId } : current));
      return canonicalId;
    },
  };

  const settle = async (action: () => Promise<void>) => {
    if (settlingRef.current) return;
    settlingRef.current = true;
    setSettling(true);
    try {
      await action();
    } finally {
      settlingRef.current = false;
      setSettling(false);
    }
  };

  const proposedCount = draftItems.filter((draft) => !activeItems.some((item) => item.version.canonical_id === draft.version.canonical_id)).length;
  const changedCount = draftItems.length - proposedCount;
  const pendingText = [
    proposedCount > 0 && t("newCount", { count: proposedCount }),
    changedCount > 0 && t("changeCount", { count: changedCount }),
  ]
    .filter(Boolean)
    .join(", ");
  const undoQuestion = t("undoQuestion", { count: draftItems.length });

  return (
    <Box
      ref={rootRef}
      component="section"
      id={id}
      tabIndex={-1}
      aria-labelledby={hideHeading ? undefined : `${id}-title`}
      aria-label={hideHeading ? schema.title : undefined}
      sx={{ display: "flex", flexDirection: "column", gap: 1.5, scrollMarginTop: 16 }}
    >
      {!hideHeading && (
        <Box data-section-heading sx={{ display: "flex", alignItems: "center", gap: 1.25, pb: 1, borderBottom: 1, borderColor: "divider" }}>
          <Typography id={`${id}-title`} variant="h5" component="h2" sx={(theme) => ({ fontFamily: theme.tokens.font.display, flex: 1 })}>
            {schema.title}
          </Typography>
          {pending > 0 && (
            <Chip
              size="small"
              clickable
              variant="outlined"
              label={t("suggestions", { count: pending })}
              aria-label={t("suggestionsIn", { count: pending, section: schema.title })}
              onClick={showFirstPending}
              sx={(theme) => ({
                color: theme.palette.primary.text,
                bgcolor: theme.palette.primary.soft,
                borderColor: theme.palette.primary.line,
                "&&:hover": { bgcolor: theme.palette.primary.soft },
              })}
            />
          )}
          {isList && !isSkills && addLabel && (
            <Button ref={addRef} size="small" variant="text" color="inherit" startIcon={<AddIcon />} onClick={addEntry}>
              {addLabel}
            </Button>
          )}
        </Box>
      )}

      {error && (
        <Box role="alert" sx={{ display: "flex", alignItems: "center", gap: 1, typography: "body2", color: "error.text" }}>
          <span>{t("loadFailed", { section: schema.title.toLocaleLowerCase(locale), message: error.message })}</span>
          <Button size="small" variant="text" color="inherit" onClick={() => void section.refresh()}>
            {t("retry")}
          </Button>
        </Box>
      )}

      {!isSkills && draftItems.length > 1 && (
        <Box
          sx={(theme) => ({
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap",
            px: 1.5,
            py: 1,
            borderRadius: `${theme.tokens.radius.md}px`,
            border: 1,
            borderColor: theme.palette.primary.line,
            bgcolor: theme.palette.primary.soft,
            typography: "body2",
          })}
        >
          <Box component="span" sx={{ flex: 1 }}>
            {t("suggestedBy", { text: pendingText })}
          </Box>
          <Button size="small" variant="outlined" color="inherit" disabled={settling} onClick={() => void settle(section.acceptAll)}>
            {t("acceptAll")}
          </Button>
          <Button
            ref={undoAllRef}
            size="small"
            variant="text"
            color="inherit"
            disabled={settling}
            aria-expanded={confirmingUndo}
            onClick={() => setConfirmingUndo(true)}
          >
            {t("undoAll")}
          </Button>
        </Box>
      )}

      {!isSkills && confirmingUndo && draftItems.length > 1 && (
        <InlineConfirm
          label={undoQuestion}
          tone="error"
          onClose={() => setConfirmingUndo(false)}
          returnFocusRef={undoAllRef}
          actions={
            <>
              <Button
                size="small"
                variant="outlined"
                color="error"
                disabled={settling}
                onClick={() => void settle(section.undoAll).then(() => setConfirmingUndo(false))}
              >
                {t("undoAll")}
              </Button>
              <Button size="small" color="inherit" onClick={() => setConfirmingUndo(false)}>
                {t("keep")}
              </Button>
            </>
          }
        >
          <Typography variant="body2">{undoQuestion}</Typography>
        </InlineConfirm>
      )}

      {isLoading && entries.length === 0 ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
          <CircularProgress size={24} />
        </Box>
      ) : isSkills ? (
        <SkillsSection
          activeItems={activeItems as unknown as ProfileItem<SkillItem>[]}
          draftItems={draftItems as unknown as ProfileItem<SkillItem>[]}
          isLoading={isLoading}
          error={error}
          onRevalidate={async () => {
            await section.refresh();
          }}
        />
      ) : !isList ? (
        // Nothing to edit when the section did not load: an edit would create a second item.
        !(error && entries.length === 0) && (
          <ProfileEntry schema={schema} sectionType={sectionType} entry={entries[0] ?? null} section={section} headsSection={hideHeading} />
        )
      ) : (
        <>
          {newEntry && newSection && showNew && (
            <ProfileEntry
              key={newEntry.key}
              schema={schema}
              sectionType={sectionType}
              entry={created ?? null}
              section={newSection}
              autoEdit
              onDiscard={() => {
                setNewEntry(null);
                addRef.current?.focus();
              }}
            />
          )}
          {others.length === 0 && !showNew ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, typography: "body2", color: "text.secondary", px: 1.75 }}>
              {t("none")}
            </Box>
          ) : (
            others.map((entry) => (
              <ProfileEntry
                key={entry.canonicalId}
                schema={schema}
                sectionType={sectionType}
                entry={entry}
                section={{ ...section, remove: removeEntry }}
              />
            ))
          )}
        </>
      )}
    </Box>
  );
}
