"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import HistoryIcon from "@mui/icons-material/History";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import AddToChatButton, { useAddToChat } from "@/components/ui/AddToChatButton";
import EntityMenu from "@/components/ui/EntityMenu";
import InlineEditable from "@/components/ui/InlineEditable";
import { useAskCurri } from "@/hooks/useAskCurri";
import { validateField } from "@/lib/validation/fieldDefinitionToZod";
import { toInvokeContext, type ChatContextInput } from "@/store/chatContextStore";
import type { FieldDefinition, ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import EntryFacts from "./EntryFacts";
import EntryHighlights, { type HighlightsValue } from "./EntryHighlights";
import EntryHistory from "./EntryHistory";
import EntrySuggestions, { usePendingChanges } from "./EntrySuggestions";
import InlineDate from "./InlineDate";
import InlineError from "./InlineError";
import KeyValueList, { type KeyValueRow } from "./KeyValueList";
import { OWN_METADATA_KEYS, entryLabel, entryLayout, entryMetadata, entryName, fieldText } from "./profileEntryFields";
import { RESERVED_FACT_KEYS, hasUnreadableMetadata, readEvidence, readMetadata, withMetadata } from "./profileMetadata";
import type { ProfileChange, ProfileData, ProfileEntryState, ProfileSectionState } from "./useProfileSection";

export interface ProfileEntryProps {
  schema: SectionSchema;
  sectionType: string;
  /** Null for an entry with nothing saved yet (a single section, or a new list entry): the first save creates it. */
  entry: ProfileEntryState | null;
  section: Pick<ProfileSectionState, "save" | "remove" | "accept" | "undo" | "reviseDraft" | "restore">;
  /** A new entry: start editing its name at once. */
  autoEdit?: boolean;
  /** A new list entry with nothing saved yet: Escape on its name takes it away. */
  onDiscard?: () => void;
  /** The section shows no heading (About Me): the entry's name row lights up when the outline follows the section. */
  headsSection?: boolean;
}

// An empty value of these types is stored as null: the schema rejects an empty URL, date, email or phone.
const NULL_WHEN_EMPTY = new Set(["url", "date", "email", "phone"]);

/** About's facts table offers these as empty rows until it has them. */
const ABOUT_FACTS = ["Work authorization", "Open to relocation", "Notice period", "Salary expectation", "Languages"];

const errorText = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

const asString = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));

/** Visually hidden but still read by screen readers and reached with Tab (focus shows it). */
const quiet = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;

/**
 * One entry of the profile, read and edited where it is shown: its name and
 * the line under it, its paragraphs, its highlights with their evidence,
 * About Me's links and its facts table (About Me's details among them). Add to chat and the entry menu
 * (Improve with Curri, History, Delete) sit beside the name. Curri's pending
 * version of the entry shows as tracked changes in place of the parts it
 * changes, which wait until the changes are accepted or undone. A save the server rejects shows its message
 * here, and the field that made it keeps the rejected text.
 */
export default function ProfileEntry({ schema, sectionType, entry, section, autoEdit = false, onDiscard, headsSection = false }: ProfileEntryProps) {
  const t = useTranslations("app.profile.entry");
  const tCommon = useTranslations("common");
  const layout = entryLayout(schema);
  const isAbout = schema.id === "aboutMe";
  const proposed = !entry?.active && (entry?.drafts.length ?? 0) > 0;
  const data = (entry?.active?.data ?? entry?.drafts[0]?.data ?? {}) as ProfileData;

  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const rootRef = useRef<HTMLElement>(null);

  const addToChat = useAddToChat();
  const askCurri = useAskCurri();

  const readOnly = (entry?.drafts.length ?? 0) > 0;
  const label = entryLabel(schema, data);
  // Control names carry the entry's, so each is unique on the page.
  const named = (text: string) => t("named", { text, label });
  const chatItem: ChatContextInput = {
    id: `profile-${entry?.canonicalId ?? schema.id}`,
    type: "profile",
    label,
    data: { type: "profile", section: schema.title, sectionType, canonicalId: entry?.canonicalId, entry: label },
  };

  useEffect(() => {
    if (!autoEdit) return;
    const title = rootRef.current?.querySelector<HTMLElement>('[data-entry-title] [role="button"]');
    title?.scrollIntoView({ block: "center" });
    title?.click();
  }, [autoEdit]);

  /** Runs one version action (accept, undo, restore, delete) at a time; a failure shows inline. */
  const run = async (action: () => Promise<unknown>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorText(err, t("saveFailed")));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // Curri's pending version of an existing entry, shown part by part where each part sits.
  const pending = usePendingChanges({
    schema,
    active: entry?.active ?? null,
    drafts: entry?.drafts ?? [],
    busy,
    onAccept: (draft) => {
      if (entry) void run(() => section.accept(entry, draft));
    },
    onUndo: (draft) => {
      if (entry) void run(() => section.undo(entry, draft));
    },
    onRevise: (draft, next, accept) => {
      if (entry) void run(() => section.reviseDraft(entry, draft, next, accept));
    },
  });
  const changing = (field: FieldDefinition) => pending.units.includes(field.key);

  /** Shows why a change was not saved; resolves false, so the editor that made it keeps the text. */
  const refuse = (message: string) => {
    setError(message);
    return Promise.resolve(false);
  };

  /** Saves a change after the entry's earlier saves; resolves whether it was saved. */
  const commit = async (change: ProfileChange): Promise<boolean> => {
    // Curri's version arrived meanwhile: a save now would take its version number.
    if (readOnly) return refuse(t("pendingFirst"));
    setError(null);
    try {
      await section.save(entry, change);
      return true;
    } catch (err) {
      setError(errorText(err, t("saveFailed")));
      return false;
    }
  };

  const saveField = (field: FieldDefinition, raw: unknown) => {
    const value = raw === "" && NULL_WHEN_EMPTY.has(field.type) ? null : raw;
    const check = validateField(field, value, tCommon);
    if (!check.success) return refuse(check.error);
    return commit((current) => ({ ...current, [field.key]: value }));
  };

  const highlights = layout.highlights && Array.isArray(data[layout.highlights.key]) ? (data[layout.highlights.key] as string[]) : [];

  const saveHighlights = (field: FieldDefinition, { highlights: next, evidence }: HighlightsValue) => {
    // Only a highlight typed or added is checked, so one saved earlier that breaks a rule blocks nothing else.
    const typed = next.filter((text) => !highlights.includes(text));
    if (typed.length > 0) {
      const check = validateField(field, typed, tCommon);
      if (!check.success) return refuse(check.error);
    }
    return commit((current) => {
      const metadata = readMetadata(current);
      // Evidence of another shape is left as stored.
      const writeEvidence = Array.isArray(metadata.evidence) || (metadata.evidence === undefined && evidence.length > 0);
      return withMetadata({ ...current, [field.key]: next }, writeEvidence ? { ...metadata, evidence } : metadata);
    });
  };

  const saveLinks = (field: FieldDefinition, rows: KeyValueRow[]) => {
    const links = rows
      .map((row) => ({ key: asString(row.key).trim(), value: asString(row.value).trim() }))
      .filter((row) => row.key !== "" && row.value !== "");
    return saveField(field, links);
  };

  // Every fact is replaced by the table's, About Me's details too (they are written as plain keys). A fact never
  // replaces the evidence.
  const saveFacts = (facts: Record<string, unknown>) =>
    commit((current) => {
      const metadata = readMetadata(current);
      const own = Object.fromEntries(Object.entries(metadata).filter(([key]) => OWN_METADATA_KEYS.includes(key)));
      const rest = Object.fromEntries(Object.entries(facts).filter(([key]) => !OWN_METADATA_KEYS.includes(key)));
      return withMetadata(current, { ...own, ...rest });
    });

  // A new chat whose first message carries this entry alone: the open chat and its chips are left as they are.
  const improve = () => {
    const name = entryName(schema, data);
    askCurri(
      schema.type !== "list"
        ? t("improveSection", { section: schema.title })
        : name
          ? t("improveNamed", { section: schema.title, name })
          : t("improveEntry", { section: schema.title }),
      toInvokeContext([{ ...chatItem, timestamp: Date.now() }])
    );
  };

  // A field with a pending change shows that change in place of itself, so it can't be edited until it is settled.
  const textField = (field: FieldDefinition, variant: "h3" | "h6" | "body1" | "body2", multiline = false) =>
    changing(field) ? (
      pending.at(field.key)
    ) : (
      <InlineEditable
        value={asString(data[field.key])}
        onSave={(value) => saveField(field, value)}
        onCancel={field === layout.title && !entry ? onDiscard : undefined}
        label={named(field.label)}
        placeholder={field.label}
        variant={variant}
        multiline={multiline}
        disabled={readOnly}
      />
    );

  const dateField = (field: FieldDefinition) =>
    changing(field) ? (
      pending.at(field.key, "inline")
    ) : (
      <InlineDate
        value={asString(data[field.key])}
        display={fieldText(field, data[field.key]) || (field.format ? field.format(data[field.key]) : "")}
        onSave={(value) => saveField(field, value)}
        label={named(field.label)}
        clearable={!field.required}
        disabled={readOnly}
      />
    );

  const metaItem = (field: FieldDefinition): ReactNode => {
    if (field.type === "date" || changing(field)) return field.type === "date" ? dateField(field) : pending.at(field.key, "inline");
    const value = asString(data[field.key]);
    return (
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.25, minWidth: 0 }}>
        {textField(field, "body2")}
        {field.type === "url" && /^https?:\/\//i.test(value) && (
          <IconButton
            size="small"
            component="a"
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={named(t("openField", { label: field.label }))}
            sx={{ color: "text.secondary", p: 0.25 }}
          >
            <OpenInNewIcon fontSize="inherit" />
          </IconButton>
        )}
      </Box>
    );
  };

  const isEmpty = (field: FieldDefinition) => !changing(field) && fieldText(field, data[field.key]).trim() === "";

  // Start and end dates read as one span: "Aug 2023 to Present".
  const start = layout.meta.find((field) => field.key === "start_date");
  const end = layout.meta.find((field) => field.key === "end_date");
  const metaItems: { key: string; node: ReactNode; empty: boolean }[] = [];
  for (const field of layout.meta) {
    if (field === end && start) continue;
    if (field === start && end) {
      metaItems.push({
        key: "dates",
        empty: isEmpty(start) && isEmpty(end),
        node: (
          <Box component="span" sx={{ display: "inline-flex", alignItems: "baseline", gap: 0.5 }}>
            {dateField(start)}
            <span>{t("dateTo")}</span>
            {dateField(end)}
          </Box>
        ),
      });
      continue;
    }
    metaItems.push({ key: field.key, empty: isEmpty(field), node: metaItem(field) });
  }
  // Empty fields go last, so the separators stay right when they are hidden.
  metaItems.sort((a, b) => Number(a.empty) - Number(b.empty));

  // An entry with no name (Skills Summary) leads with its first paragraph, beside the actions.
  const leadField = !layout.title && !layout.subtitle && metaItems.length === 0 && !proposed ? layout.body[0] : undefined;

  const links =
    layout.links && Array.isArray(data[layout.links.key])
      ? (data[layout.links.key] as unknown[]).map((link) => {
          const { key, value } = (link ?? {}) as { key?: unknown; value?: unknown };
          return { key: asString(key), value: asString(value) };
        })
      : [];
  const metadata = entryMetadata(schema, data);
  const facts = Object.fromEntries(Object.entries(metadata).filter(([key]) => !OWN_METADATA_KEYS.includes(key)));
  // Facts with a pending change show it above the table, not as a row of it.
  const pendingFacts = pending.units.filter((unit) => unit.startsWith("meta:") && unit !== "meta:evidence");
  const shownFacts = Object.fromEntries(Object.entries(facts).filter(([key]) => !pendingFacts.includes(`meta:${key}`)));
  // The parts the entry shows itself; a changed part with no place here shows in EntrySuggestions.
  const placed = new Set<string>(
    [layout.title, layout.subtitle, ...layout.meta, ...layout.body, layout.highlights, layout.links]
      .filter((field): field is FieldDefinition => Boolean(field))
      .map((field) => field.key)
  );
  if (!hasUnreadableMetadata(data)) pendingFacts.forEach((unit) => placed.add(unit));
  const restoreDisabledReason = readOnly ? t("restoreBlocked") : undefined;

  return (
    <Box
      ref={rootRef}
      component="article"
      aria-label={label}
      // Focus lands here when the entry before it is deleted, or when the section's suggestions chip shows its first one.
      tabIndex={-1}
      data-suggested={readOnly ? "" : undefined}
      sx={(theme) => ({
        // Holds the empty fields that are only visually hidden.
        position: "relative",
        scrollMarginTop: 16,
        display: "flex",
        flexDirection: "column",
        gap: 1,
        px: 1.75,
        py: 1.5,
        borderRadius: `${theme.tokens.radius.lg}px`,
        border: 1,
        borderColor: isAbout ? "divider" : "transparent",
        bgcolor: isAbout ? "background.paper" : "transparent",
        transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": { borderColor: "divider", bgcolor: "background.paper" },
        "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        "& .entry-actions": { opacity: 0 },
        "&:hover .entry-actions, &:focus-within .entry-actions": { opacity: 1 },
        "@media (hover: none)": { "& .entry-actions": { opacity: 1 } },
        // A list entry shows its empty fields (as their names, to click and fill) only while pointed at or edited.
        // They stay in the page for screen readers and Tab, which shows them.
        ...(schema.type === "list" && {
          "@media (hover: hover)": { "&:not(:hover):not(:focus-within) .entry-empty": quiet },
        }),
      })}
    >
      <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
        <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 0.25 }}>
          {(layout.title || layout.subtitle) && (
            <Box data-entry-title data-section-heading={headsSection ? "" : undefined} sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: isAbout ? 1 : 0 }}>
              {proposed ? (
                <Typography variant={isAbout ? "h3" : "h6"} component="span">
                  {label}
                </Typography>
              ) : (
                <>
                  {layout.title && textField(layout.title, isAbout ? "h3" : "h6")}
                  {layout.title && layout.subtitle && !isAbout && (
                    <Typography component="span" variant="body1" aria-hidden sx={{ mr: 0.5 }}>
                      ,
                    </Typography>
                  )}
                  {layout.subtitle && textField(layout.subtitle, isAbout ? "h3" : "body1")}
                </>
              )}
            </Box>
          )}
          {!proposed && metaItems.length > 0 && (
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "baseline",
                columnGap: 0.75,
                rowGap: 0.25,
                typography: "body2",
                color: "text.secondary",
                "& > :not(:first-of-type)::before": { content: '"·"', mr: 0.75 },
              }}
            >
              {metaItems.map((item) => (
                <Box
                  component="span"
                  key={item.key}
                  className={item.empty ? "entry-empty" : undefined}
                  sx={{ display: "inline-flex", alignItems: "baseline", minWidth: 0 }}
                >
                  {item.node}
                </Box>
              ))}
            </Box>
          )}
          {leadField && textField(leadField, "body2", true)}
        </Box>
        {(entry || isAbout) && (
          <Box
            className="entry-actions"
            sx={(theme) => ({
              display: "flex",
              gap: 0.25,
              flex: "none",
              transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            })}
          >
            <AddToChatButton item={chatItem} label={label} />
            <EntityMenu
              entityName={t("entityName")}
              label={t("moreFor", { label })}
              actions={[
                { label: t("addToChat"), icon: <AddCommentOutlinedIcon fontSize="small" />, onClick: () => addToChat(chatItem) },
                { label: t("improve"), icon: <AutoAwesomeOutlinedIcon fontSize="small" />, onClick: improve },
                {
                  label: historyOpen ? t("hideHistory") : t("history"),
                  icon: <HistoryIcon fontSize="small" />,
                  onClick: () => setHistoryOpen((open) => !open),
                  disabled: !entry,
                },
              ]}
              onDelete={schema.type === "list" && entry ? () => void run(() => section.remove(entry)) : undefined}
            />
          </Box>
        )}
      </Box>

      {error && <InlineError message={error} onDismiss={() => setError(null)} />}

      {historyOpen && entry && (
        <EntryHistory
          schema={schema}
          label={label}
          versions={entry.versions}
          currentVersionId={entry.active?.version.id}
          busy={busy}
          restoreDisabledReason={restoreDisabledReason}
          onRestore={(versionId) => void run(() => section.restore(entry, versionId))}
          onClose={() => {
            setHistoryOpen(false);
            rootRef.current?.querySelector<HTMLElement>('.entry-actions [aria-haspopup="menu"]')?.focus();
          }}
        />
      )}

      {entry && entry.drafts.length > 0 && (
        <EntrySuggestions
          schema={schema}
          active={entry.active}
          drafts={entry.drafts}
          onAccept={(draft: ProfileItem<ProfileData>) => void run(() => section.accept(entry, draft))}
          onUndo={(draft: ProfileItem<ProfileData>) => void run(() => section.undo(entry, draft))}
          pending={pending}
          placed={placed}
        />
      )}

      {!proposed && (
        <>
          {layout.body
            .filter((field) => field !== leadField)
            .map((field) => (
              <Box key={field.key} className={isEmpty(field) ? "entry-empty" : undefined}>
                {textField(field, "body2", true)}
              </Box>
            ))}
          {layout.highlights && changing(layout.highlights) && pending.at(layout.highlights.key)}
          {layout.highlights && !changing(layout.highlights) && (
            <EntryHighlights
              highlights={highlights}
              // The stored evidence always, so a section that does not show it still keeps it.
              evidence={readEvidence(metadata)}
              showEvidence={layout.hasMetadata}
              onChange={(value) => saveHighlights(layout.highlights!, value)}
              ownerLabel={label}
              disabled={readOnly}
            />
          )}
          {layout.links && changing(layout.links) && pending.at(layout.links.key)}
          {layout.links && !changing(layout.links) && (
            <KeyValueList
              rows={links}
              onChange={(rows) => saveLinks(layout.links!, rows)}
              rowName={t("link")}
              owner={label}
              keyPlaceholder={t("linkLabel")}
              valuePlaceholder="https://"
              addLabel={t("addLink")}
              disabled={readOnly}
            />
          )}
          {!hasUnreadableMetadata(data) && pendingFacts.map((unit) => pending.at(unit))}
          {!hasUnreadableMetadata(data) && (
            <EntryFacts
              facts={shownFacts}
              onChange={saveFacts}
              onInvalid={refuse}
              owner={label}
              canAdd={layout.hasMetadata}
              suggested={isAbout ? ABOUT_FACTS : undefined}
              reserved={isAbout ? RESERVED_FACT_KEYS : OWN_METADATA_KEYS}
              disabled={readOnly}
            />
          )}
        </>
      )}
    </Box>
  );
}
