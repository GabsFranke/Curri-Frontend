"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { useChatContextStore, type ChatContextInput } from "@/store/chatContextStore";
import type { FieldDefinition, ProfileItem, SectionSchema } from "@/types/profile-schema.types";
import EntryHighlights, { type HighlightsValue } from "./EntryHighlights";
import EntryHistory from "./EntryHistory";
import EntrySuggestions from "./EntrySuggestions";
import InlineDate from "./InlineDate";
import InlineError from "./InlineError";
import KeyValueList, { type KeyValueRow } from "./KeyValueList";
import { entryLabel, entryLayout, fieldText } from "./profileEntryFields";
import { readEvidence, readMetadata, withMetadata } from "./profileMetadata";
import type { ProfileData, ProfileEntryState, ProfileSectionState } from "./useProfileSection";

export interface ProfileEntryProps {
  schema: SectionSchema;
  sectionType: string;
  /** Null for a single section (About Me, Skills Summary) with nothing saved yet: the first edit creates it. */
  entry: ProfileEntryState | null;
  section: Pick<ProfileSectionState, "save" | "remove" | "accept" | "undo" | "restore">;
  /** A new entry: start editing its name at once. */
  autoEdit?: boolean;
}

// An empty value of these types is stored as null: the schema rejects an empty URL, date, email or phone.
const NULL_WHEN_EMPTY = new Set(["url", "date", "email", "phone"]);

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : "Could not save. Please try again.");

const asString = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value));

/**
 * One entry of the profile, read and edited where it is shown: its name and
 * the line under it, its paragraphs, its highlights with their evidence, and
 * About Me's links. Add to chat and the entry menu (Improve with Curri,
 * History, Delete) sit beside the name. Curri's pending versions show as
 * tracked changes above the entry's text, which waits until they are
 * accepted or undone. A save the server rejects shows its message here.
 */
export default function ProfileEntry({ schema, sectionType, entry, section, autoEdit = false }: ProfileEntryProps) {
  const layout = entryLayout(schema);
  const isAbout = schema.id === "aboutMe";
  const proposed = !entry?.active && (entry?.drafts.length ?? 0) > 0;
  const saved = (entry?.active?.data ?? entry?.drafts[0]?.data ?? {}) as ProfileData;

  // The data just saved, shown until the server answers.
  const [pending, setPending] = useState<ProfileData | null>(null);
  const data = pending ?? saved;
  const [error, setError] = useState<string | null>(null);
  // Bumped when a save fails, so the fields show the stored text again instead of the rejected one.
  const [resetKey, setResetKey] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const addToContext = useChatContextStore((state) => state.addToContext);
  const addToChat = useAddToChat();
  const askCurri = useAskCurri();

  const readOnly = (entry?.drafts.length ?? 0) > 0;
  const label = entryLabel(schema, data);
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

  const fail = (message: string) => {
    setError(message);
    setResetKey((key) => key + 1);
  };

  /** Runs one version action (accept, undo, restore, delete) at a time; a failure shows inline. */
  const run = async (action: () => Promise<unknown>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      fail(errorText(err));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  /** Saves the entry. An edit made while a save runs builds on the data being saved, so the earlier change is kept. */
  const commit = async (next: ProfileData) => {
    setError(null);
    setPending(next);
    try {
      await section.save(entry, next);
    } catch (err) {
      fail(errorText(err));
    } finally {
      setPending((current) => (current === next ? null : current));
    }
  };

  const saveField = (field: FieldDefinition, raw: unknown) => {
    const value = raw === "" && NULL_WHEN_EMPTY.has(field.type) ? null : raw;
    const check = validateField(field, value);
    if (!check.success) return fail(check.error);
    void commit({ ...data, [field.key]: value });
  };

  const saveHighlights = (field: FieldDefinition, { highlights, evidence }: HighlightsValue) => {
    const check = validateField(field, highlights);
    if (!check.success) return fail(check.error);
    const metadata = readMetadata(data);
    const nextMetadata = evidence.length > 0 || metadata.evidence !== undefined ? { ...metadata, evidence } : metadata;
    void commit(withMetadata({ ...data, [field.key]: highlights }, nextMetadata));
  };

  const saveLinks = (field: FieldDefinition, rows: KeyValueRow[]) => {
    const links = rows
      .map((row) => ({ key: row.key.trim(), value: row.value.trim() }))
      .filter((row) => row.key !== "" && row.value !== "");
    saveField(field, links);
  };

  const improve = () => {
    addToContext(chatItem);
    askCurri(
      label === schema.title
        ? `Improve the ${schema.title} section of my profile`
        : `Improve the ${schema.title} entry "${label}" in my profile`
    );
  };

  const textField = (field: FieldDefinition, variant: "h3" | "h6" | "body1" | "body2", multiline = false) => (
    <InlineEditable
      key={`${field.key}-${resetKey}`}
      value={asString(data[field.key])}
      onSave={(value) => saveField(field, value)}
      label={field.label}
      placeholder={field.label}
      variant={variant}
      multiline={multiline}
      disabled={readOnly}
    />
  );

  const dateField = (field: FieldDefinition) => (
    <InlineDate
      key={`${field.key}-${resetKey}`}
      value={asString(data[field.key])}
      display={fieldText(field, data[field.key]) || (field.format ? field.format(data[field.key]) : "")}
      onSave={(value) => saveField(field, value)}
      label={field.label}
      disabled={readOnly}
    />
  );

  const metaItem = (field: FieldDefinition): ReactNode => {
    if (field.type === "date") return dateField(field);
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
            aria-label={`Open ${field.label}`}
            sx={{ color: "text.secondary", p: 0.25 }}
          >
            <OpenInNewIcon fontSize="inherit" />
          </IconButton>
        )}
      </Box>
    );
  };

  const isEmpty = (field: FieldDefinition) => fieldText(field, data[field.key]).trim() === "";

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
            <span>to</span>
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

  const highlights = layout.highlights && Array.isArray(data[layout.highlights.key]) ? (data[layout.highlights.key] as string[]) : [];
  const links = layout.links && Array.isArray(data[layout.links.key]) ? (data[layout.links.key] as KeyValueRow[]) : [];

  return (
    <Box
      ref={rootRef}
      component="article"
      aria-label={label}
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        gap: 1,
        px: 1.75,
        py: 1.5,
        borderRadius: `${theme.tokens.radius.lg - 2}px`,
        border: 1,
        borderColor: isAbout ? "divider" : "transparent",
        bgcolor: isAbout ? "background.paper" : "transparent",
        transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": { borderColor: "divider", bgcolor: "background.paper" },
        "& .entry-actions": { opacity: 0 },
        "&:hover .entry-actions, &:focus-within .entry-actions": { opacity: 1 },
        "@media (hover: none)": { "& .entry-actions": { opacity: 1 } },
        // A list entry shows its empty fields (as their names, to click and fill) only while pointed at or edited.
        ...(schema.type === "list" && {
          "@media (hover: hover)": { "&:not(:hover):not(:focus-within) .entry-empty": { display: "none" } },
        }),
      })}
    >
      <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
        <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 0.25 }}>
          {(layout.title || layout.subtitle) && (
            <Box data-entry-title sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: isAbout ? 1 : 0 }}>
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
            <AddToChatButton item={chatItem} />
            <EntityMenu
              entityName="entry"
              label={`More for ${label}`}
              actions={[
                { label: "Add to chat", icon: <AddCommentOutlinedIcon fontSize="small" />, onClick: () => addToChat(chatItem) },
                { label: "Improve with Curri", icon: <AutoAwesomeOutlinedIcon fontSize="small" />, onClick: improve },
                {
                  label: historyOpen ? "Hide history" : "History",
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
          versions={entry.versions}
          currentVersionId={entry.active?.version.id}
          busy={busy}
          onRestore={(versionId) => void run(() => section.restore(entry, versionId))}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {entry && entry.drafts.length > 0 && (
        <EntrySuggestions
          schema={schema}
          active={entry.active}
          drafts={entry.drafts}
          onAccept={(draft: ProfileItem<ProfileData>) => void run(() => section.accept(entry, draft))}
          onUndo={(draft: ProfileItem<ProfileData>) => void run(() => section.undo(entry, draft))}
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
          {layout.highlights && (
            <EntryHighlights
              key={`highlights-${resetKey}`}
              highlights={highlights}
              evidence={layout.hasMetadata ? readEvidence(readMetadata(data)) : []}
              showEvidence={layout.hasMetadata}
              onChange={(value) => saveHighlights(layout.highlights!, value)}
              disabled={readOnly}
            />
          )}
          {layout.links && (
            <KeyValueList
              key={`links-${resetKey}`}
              rows={links}
              onChange={(rows) => saveLinks(layout.links!, rows)}
              rowName="Link"
              keyPlaceholder="Label"
              valuePlaceholder="https://"
              addLabel="Add a link"
              disabled={readOnly}
            />
          )}
        </>
      )}
    </Box>
  );
}
