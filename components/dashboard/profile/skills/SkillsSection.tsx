"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import InlineConfirm from "@/components/ui/InlineConfirm";
import InlineEditable from "@/components/ui/InlineEditable";
import Suggestion from "@/components/ui/Suggestion";
import Toolbar from "@/components/ui/Toolbar";
import { skillsSchema, type SkillItem } from "@/config/schemas/skills.schema";
import { useLocalizedSchemas } from "../localizeSchema";
import * as versionApi from "@/lib/api/version";
import { validateField } from "@/lib/validation/fieldDefinitionToZod";
import { useVersionStore } from "@/store/versionStore";
import type { FieldDefinition, ProfileItem } from "@/types/profile-schema.types";
import InlineAdd from "../document/InlineAdd";
import InlineError from "../document/InlineError";
import OptionMenu, { type OptionMenuOption } from "./OptionMenu";
import SkillRow from "./SkillRow";

export interface SkillsSectionProps {
  /** Active skill items */
  activeItems: ProfileItem<SkillItem>[];
  /** Draft skill items */
  draftItems: ProfileItem<SkillItem>[];
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error?: Error | null;
  /** Revalidation callback */
  onRevalidate: () => Promise<void>;
}

type Skill = ProfileItem<SkillItem>;

/** One skill: its current version and Curri's pending versions of it. */
interface SkillEntry {
  canonicalId: string;
  active: Skill | null;
  drafts: Skill[];
}

/** The skills of one category ("" for none) and Curri's suggestions for them. */
interface SkillGroup {
  category: string;
  rows: SkillEntry[];
  suggestions: { entry: SkillEntry; draft: Skill }[];
}

// The section type the skill items were always saved under.
const SECTION = "skills";
const ALL = "all";
/** From this many skills on, search and filters show above them. */
const TOOLBAR_FROM = 10;
const ADD_PLACEHOLDER = "TypeScript, React, Leadership, Docker";

const SKILLS_SCHEMAS = [skillsSchema];
const fieldIn = (schema: { fields: FieldDefinition[] }, key: keyof SkillItem) => schema.fields.find((field) => field.key === key) as FieldDefinition;
const optionValues = (key: keyof SkillItem) => (fieldIn(skillsSchema, key).options ?? []).map((option) => option.value);

const categoryOf = (data: SkillItem) => data.category?.trim() ?? "";
const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));
const errorText = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

/** Names typed or pasted as one text: split on commas and lines, blanks and repeats (any case) left out. */
function parseSkillNames(text: string): string[] {
  const names = text.split(/[,\n]/).map((name) => name.trim()).filter(Boolean);
  const seen = new Set<string>();
  return names.filter((name) => {
    const key = name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** A skill as one line in a suggestion: "React · Advanced · Framework". */
const skillText = (data: SkillItem) => [data.skill_name, data.proficiency, data.category].filter(Boolean).join(" · ");

/** The fields a suggestion changes, by their names. */
const changedFields = (before: SkillItem, after: SkillItem, comparedFields: FieldDefinition[]) =>
  comparedFields.filter((field) => (before[field.key as keyof SkillItem] ?? "") !== (after[field.key as keyof SkillItem] ?? "")).map(
    (field) => field.label
  );

const barSx = (tone: "neutral" | "curri") => (theme: Theme) => ({
  display: "flex",
  alignItems: "center",
  gap: 1,
  flexWrap: "wrap",
  px: 1.5,
  py: 0.75,
  borderRadius: `${theme.tokens.radius.md}px`,
  border: 1,
  borderColor: tone === "curri" ? theme.palette.primary.line : "divider",
  bgcolor: tone === "curri" ? theme.palette.primary.soft : "background.paper",
  typography: "body2",
});

const addSx = (theme: Theme) => ({
  alignSelf: "flex-start",
  minHeight: 22,
  px: 1,
  borderRadius: `${theme.tokens.radius.pill}px`,
  border: `1px dashed ${theme.palette.divider}`,
  typography: "caption",
  color: "text.secondary",
  "&:hover": { color: "text.primary", borderColor: theme.palette.text.secondary },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
});

/**
 * The Skills section of the profile document: skills grouped by category,
 * each edited in place (name, proficiency, category) and deleted from its
 * menu with a confirm there. Skills are added inline, several at once
 * separated by commas, and selected ones are recategorised or deleted
 * from a bar (the delete confirmed under it). Curri's suggestions show as
 * tracked changes in their category with Accept and Undo, and with several
 * pending a bar accepts or undoes them all. A long list gets search and
 * filters.
 */
export function SkillsSection({ activeItems, draftItems, error: loadError, onRevalidate }: SkillsSectionProps) {
  const t = useTranslations("app.profile.skills");
  const tSection = useTranslations("app.profile.section");
  const tCommon = useTranslations("common");
  const [localized] = useLocalizedSchemas(SKILLS_SCHEMAS);
  const NAME_FIELD = fieldIn(localized, "skill_name");
  const COMPARED_FIELDS = (["skill_name", "category", "proficiency"] as const).map((key) => fieldIn(localized, key));
  const createItem = useVersionStore((state) => state.createItem);
  const updateActiveItem = useVersionStore((state) => state.updateActiveItem);
  const deleteItem = useVersionStore((state) => state.deleteItem);
  const acceptDraft = useVersionStore((state) => state.acceptDraft);
  const rejectDraft = useVersionStore((state) => state.rejectDraft);

  const [search, setSearch] = useState("");
  const [proficiencyFilter, setProficiencyFilter] = useState(ALL);
  const [categoryFilter, setCategoryFilter] = useState(ALL);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  /** Where a new skill is being typed: "end", or "group:" and the category. */
  const [adding, setAdding] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<"delete" | "undo" | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  // The saves of each skill, in line: two versions of one skill never race for one version number.
  const saveLines = useRef(new Map<string, Promise<unknown>>());
  // The data last queued for each skill. The props only catch up after a save and a refresh, so a save built
  // from them while an earlier one is in flight would write the old values back.
  const queued = useRef(new Map<string, SkillItem>());
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Bumped when a save fails, so the rows show the stored text again instead of the rejected one.
  const [resetKey, setResetKey] = useState(0);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const undoAllRef = useRef<HTMLButtonElement>(null);

  const entries = useMemo(() => {
    const byId = new Map<string, SkillEntry>();
    const entryFor = (canonicalId: string) => {
      let entry = byId.get(canonicalId);
      if (!entry) {
        entry = { canonicalId, active: null, drafts: [] };
        byId.set(canonicalId, entry);
      }
      return entry;
    };
    activeItems.forEach((item) => {
      entryFor(item.version.canonical_id).active = item;
    });
    draftItems.forEach((item) => {
      entryFor(item.version.canonical_id).drafts.push(item);
    });
    return Array.from(byId.values());
  }, [activeItems, draftItems]);

  const allItems = [...activeItems, ...draftItems];
  const presentCategories = unique(allItems.map((item) => categoryOf(item.data)));
  const presentProficiencies = unique(allItems.map((item) => item.data.proficiency?.trim() ?? ""));
  // The categories in use first, then the rest of the schema's.
  const categoryOptions: OptionMenuOption[] = [
    { value: "", label: t("noCategory") },
    ...unique([...presentCategories, ...optionValues("category")]).map((value) => ({ value, label: value })),
  ];
  const proficiencyOptions: OptionMenuOption[] = [
    { value: "", label: t("none") },
    ...unique([...optionValues("proficiency"), ...presentProficiencies]).map((value) => ({ value, label: value })),
  ];

  const query = search.trim().toLowerCase();
  const filtered = query !== "" || proficiencyFilter !== ALL || categoryFilter !== ALL;
  // A filter keeps its value as an option after its last skill changes, so it can still be turned off.
  const proficiencyFilters = unique([...presentProficiencies, proficiencyFilter === ALL ? "" : proficiencyFilter]);
  const categoryFilters = unique([...presentCategories, categoryFilter === ALL ? "" : categoryFilter]);
  const matches = (data: SkillItem) =>
    (!query || (data.skill_name ?? "").toLowerCase().includes(query)) &&
    (proficiencyFilter === ALL || (data.proficiency ?? "") === proficiencyFilter) &&
    (categoryFilter === ALL || categoryOf(data) === categoryFilter);

  // Categories in the order their first skill comes, skills without one last.
  const groupMap = new Map<string, SkillGroup>();
  const groupFor = (category: string) => {
    let group = groupMap.get(category);
    if (!group) {
      group = { category, rows: [], suggestions: [] };
      groupMap.set(category, group);
    }
    return group;
  };
  for (const entry of entries) {
    const shown = entry.active !== null && matches(entry.active.data);
    if (entry.active && shown) groupFor(categoryOf(entry.active.data)).rows.push(entry);
    for (const draft of entry.drafts) {
      // A change shows beside the skill it changes; a new skill in the category Curri gives it.
      if (shown || matches(draft.data)) groupFor(categoryOf(entry.active?.data ?? draft.data)).suggestions.push({ entry, draft });
    }
  }
  const groups = Array.from(groupMap.values()).sort((a, b) => Number(a.category === "") - Number(b.category === ""));

  // A skill with a suggestion pending is read only until it is accepted or undone.
  const editable = (entry: SkillEntry): entry is SkillEntry & { active: Skill } => entry.active !== null && entry.drafts.length === 0;
  const selectedEntries = entries.filter(editable).filter((entry) => selected.has(entry.canonicalId));
  const shownEditable = groups.flatMap((group) => group.rows).filter(editable);

  const setSelectedOne = (canonicalId: string, on: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (on) next.add(canonicalId);
      else next.delete(canonicalId);
      return next;
    });

  const fail = (message: string) => {
    setError(message);
    setResetKey((key) => key + 1);
  };

  // A refresh that fails shows in the section's own error line, with Retry.
  const refresh = () => onRevalidate().catch(() => undefined);

  /** A save or an add: it runs alongside others, and a failure shows above the skills. `writes` are the saves it queued. */
  const apply = async (action: () => Promise<unknown>, writes: (readonly [string, SkillItem])[] = []) => {
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      fail(errorText(err, t("saveFailed")));
    }
    await refresh();
    // The props have this data now, unless a later save queued more.
    for (const [canonicalId, data] of writes) if (queued.current.get(canonicalId) === data) queued.current.delete(canonicalId);
  };

  /** Accepting, undoing and deleting run one at a time, so a second click never acts on what the first changed. */
  const run = async (action: () => Promise<unknown>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      fail(errorText(err, t("saveFailed")));
    } finally {
      // Part of a bulk action may have gone through even when it failed.
      await refresh();
      busyRef.current = false;
      setBusy(false);
    }
  };

  /** Saves a skill after its earlier saves, whether they went through or not. */
  const saveInLine = (canonicalId: string, data: SkillItem) => {
    queued.current.set(canonicalId, data);
    const job = (saveLines.current.get(canonicalId) ?? Promise.resolve()).then(() => updateActiveItem(SECTION, canonicalId, data));
    const tail = job.catch(() => {
      // A rejected save is not what the skill holds: the next one builds from the section's data again.
      if (queued.current.get(canonicalId) === data) queued.current.delete(canonicalId);
    });
    saveLines.current.set(canonicalId, tail);
    void tail.then(() => {
      if (saveLines.current.get(canonicalId) === tail) saveLines.current.delete(canonicalId);
    });
    return job;
  };

  /** Saves a change to each skill, built on the data last queued for it. */
  const updateAll = (items: (SkillEntry & { active: Skill })[], change: Partial<SkillItem>) => {
    const writes = items.map((entry) => [entry.canonicalId, { ...(queued.current.get(entry.canonicalId) ?? entry.active.data), ...change }] as const);
    return apply(() => Promise.all(writes.map(([canonicalId, data]) => saveInLine(canonicalId, data))), writes);
  };

  const saveSkill = async (entry: SkillEntry & { active: Skill }, change: Partial<SkillItem>) => {
    if (change.skill_name !== undefined) {
      const check = validateField(NAME_FIELD, change.skill_name, tCommon);
      if (!check.success) return fail(check.error);
    }
    await updateAll([entry], change);
  };

  const add = (text: string, category: string) => {
    setAdding(null);
    const names = parseSkillNames(text);
    const taken = new Set(allItems.map((item) => (item.data.skill_name ?? "").trim().toLowerCase()));
    const fresh = names.filter((name) => !taken.has(name.toLowerCase()));
    const duplicates = names.filter((name) => taken.has(name.toLowerCase()));
    for (const name of fresh) {
      const check = validateField(NAME_FIELD, name, tCommon);
      if (!check.success) return fail(t("nameError", { name, error: check.error }));
    }
    void apply(() =>
      Promise.all(fresh.map((name) => createItem<SkillItem>(SECTION, { skill_name: name, category: category || undefined }, "USER")))
    ).then(() => {
      if (duplicates.length > 0) {
        setNotice(t("duplicates", { count: duplicates.length, names: duplicates.join(", ") }));
      }
    });
  };

  const deleteSelected = () => {
    const ids = selectedEntries.map((entry) => entry.canonicalId);
    setConfirming(null);
    void run(async () => {
      await Promise.all(ids.map((id) => deleteItem(id)));
      setSelected(new Set());
    });
  };

  const settleAll = (kind: "accept" | "undo") => {
    const ids = draftItems.map((draft) => draft.version.id);
    setConfirming(null);
    void run(async () => {
      const { done, failed } =
        kind === "accept"
          ? await versionApi.bulkPromoteDrafts(ids).then((result) => ({ done: result.results.length, failed: result.errors.length }))
          : await versionApi.bulkDeleteDrafts(ids).then((result) => ({ done: result.successCount, failed: result.errors.length }));
      if (failed > 0) fail(tSection("partial", { done, failed }));
    });
  };

  const activeIds = new Set(activeItems.map((item) => item.version.canonical_id));
  const newCount = draftItems.filter((draft) => !activeIds.has(draft.version.canonical_id)).length;
  const changedCount = draftItems.length - newCount;
  const pendingText = [newCount > 0 && tSection("newCount", { count: newCount }), changedCount > 0 && tSection("changeCount", { count: changedCount })]
    .filter(Boolean)
    .join(", ");

  const selectedCount = selectedEntries.length;
  const deleteQuestion = t("deleteSelected", { count: selectedCount });
  const undoQuestion = tSection("undoQuestion", { count: draftItems.length });

  // Nothing to show or add to when the skills did not load: the section shows the error with Retry.
  if (loadError && entries.length === 0) return null;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {(filtered || entries.length >= TOOLBAR_FROM) && (
        <Toolbar
          search={{ value: search, onChange: setSearch, placeholder: t("search"), label: t("search") }}
          filters={
            proficiencyFilters.length > 0
              ? {
                  label: t("proficiencyFilter"),
                  options: [{ value: ALL, label: t("allLevels") }, ...proficiencyFilters.map((value) => ({ value, label: value }))],
                  value: proficiencyFilter,
                  onChange: setProficiencyFilter,
                }
              : undefined
          }
        >
          {categoryFilters.length > 0 && (
            <OptionMenu
              label={t("categoryFilter", { value: categoryFilter === ALL ? t("allCategories") : categoryFilter })}
              options={[{ value: ALL, label: t("allCategories") }, ...categoryFilters.map((value) => ({ value, label: value }))]}
              value={categoryFilter}
              onSelect={setCategoryFilter}
            >
              {categoryFilter === ALL ? t("allCategories") : categoryFilter}
            </OptionMenu>
          )}
        </Toolbar>
      )}

      {selectedCount > 0 && (
        <Box role="toolbar" aria-label={t("selectedBar")} sx={barSx("neutral")}>
          <Typography variant="body2" component="span" sx={{ flex: 1, whiteSpace: "nowrap" }}>
            {t("selectedCount", { count: selectedCount })}
          </Typography>
          {selectedCount < shownEditable.length && (
            <Button
              size="small"
              color="inherit"
              onClick={() => setSelected(new Set([...selected, ...shownEditable.map((entry) => entry.canonicalId)]))}
            >
              {t("selectAll")}
            </Button>
          )}
          <OptionMenu
            options={categoryOptions}
            onSelect={(category) => {
              setSelected(new Set());
              void updateAll(selectedEntries, { category: category || undefined });
            }}
            disabled={busy}
          >
            {t("setCategory")}
          </OptionMenu>
          <OptionMenu
            options={proficiencyOptions}
            onSelect={(proficiency) => {
              setSelected(new Set());
              void updateAll(selectedEntries, { proficiency: proficiency || undefined });
            }}
            disabled={busy}
          >
            {t("setProficiency")}
          </OptionMenu>
          <Button ref={deleteButtonRef} size="small" color="error" disabled={busy} onClick={() => setConfirming("delete")}>
            {t("delete")}
          </Button>
          <Tooltip title={t("clearSelection")}>
            <IconButton
              size="small"
              aria-label={t("clearSelection")}
              onClick={() => {
                setSelected(new Set());
                setConfirming(null);
              }}
              sx={{ color: "text.secondary" }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}
      {confirming === "delete" && selectedCount > 0 && (
        <InlineConfirm
          label={deleteQuestion}
          tone="error"
          onClose={() => setConfirming(null)}
          returnFocusRef={deleteButtonRef}
          actions={
            <>
              <Button size="small" variant="outlined" color="error" onClick={deleteSelected}>
                {t("delete")}
              </Button>
              <Button size="small" color="inherit" onClick={() => setConfirming(null)}>
                {tSection("keep")}
              </Button>
            </>
          }
        >
          <Typography variant="body2">{t("deleteConfirmBody", { question: deleteQuestion })}</Typography>
        </InlineConfirm>
      )}

      {draftItems.length > 1 && (
        <Box sx={barSx("curri")}>
          <Box component="span" sx={{ flex: 1 }}>
            {tSection("suggestedBy", { text: pendingText })}
          </Box>
          <Button size="small" variant="outlined" color="inherit" disabled={busy} onClick={() => settleAll("accept")}>
            {tSection("acceptAll")}
          </Button>
          <Button ref={undoAllRef} size="small" variant="text" color="inherit" disabled={busy} onClick={() => setConfirming("undo")}>
            {tSection("undoAll")}
          </Button>
        </Box>
      )}
      {confirming === "undo" && draftItems.length > 1 && (
        <InlineConfirm
          label={undoQuestion}
          tone="error"
          onClose={() => setConfirming(null)}
          returnFocusRef={undoAllRef}
          actions={
            <>
              <Button size="small" variant="outlined" color="error" disabled={busy} onClick={() => settleAll("undo")}>
                {tSection("undoAll")}
              </Button>
              <Button size="small" color="inherit" onClick={() => setConfirming(null)}>
                {tSection("keep")}
              </Button>
            </>
          }
        >
          <Typography variant="body2">{undoQuestion}</Typography>
        </InlineConfirm>
      )}

      {error && <InlineError message={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Box role="status" sx={{ typography: "body2", color: "text.secondary", px: 1.75 }}>
          {notice}
        </Box>
      )}

      {groups.length > 0 ? (
        <Box
          sx={(theme) => ({
            display: "grid",
            gridTemplateColumns: "minmax(0, 140px) minmax(0, 1fr)",
            columnGap: 4,
            rowGap: 1.5,
            px: 1.75,
            [theme.containerQueries.down(600)]: { gridTemplateColumns: "minmax(0, 1fr)", rowGap: 0.5 },
          })}
        >
          {groups.map((group) => {
            const name = group.category || t("noCategory");
            return (
              <Box key={`category:${group.category}:${resetKey}`} sx={{ display: "contents" }}>
                <Box sx={(theme) => ({ minWidth: 0, pt: 0.75, color: "text.secondary", [theme.containerQueries.down(600)]: { pt: 1 } })}>
                  <InlineEditable
                    value={group.category}
                    onSave={(next) =>
                      void updateAll(
                        // Every skill of the category, not only the ones a search or filter shows.
                        entries.filter(editable).filter((entry) => categoryOf(entry.active.data) === group.category),
                        { category: next.trim() || undefined }
                      )
                    }
                    label={t("category")}
                    placeholder={t("noCategory")}
                    variant="body2"
                    disabled={!group.rows.some(editable)}
                  />
                </Box>
                <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
                  {group.rows.length > 0 && (
                    <Box
                      component="ul"
                      aria-label={t("groupLabel", { name })}
                      sx={{
                        listStyle: "none",
                        m: 0,
                        p: 0,
                        display: "grid",
                        // Wide enough that a name keeps whole words beside its proficiency and menu.
                        gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
                        columnGap: 4,
                      }}
                    >
                      {group.rows.map((entry) => (
                        <SkillRow
                          key={`${entry.canonicalId}-${resetKey}`}
                          skill={entry.active as Skill}
                          pending={entry.drafts.length > 0}
                          selected={selected.has(entry.canonicalId)}
                          selecting={selectedCount > 0}
                          onSelectedChange={(on) => setSelectedOne(entry.canonicalId, on)}
                          onSave={(change) => saveSkill(entry as SkillEntry & { active: Skill }, change)}
                          onDelete={() => {
                            setSelectedOne(entry.canonicalId, false);
                            void run(() => deleteItem(entry.canonicalId));
                          }}
                          proficiencyOptions={proficiencyOptions}
                          categoryOptions={categoryOptions}
                        />
                      ))}
                    </Box>
                  )}
                  {adding === `group:${group.category}` ? (
                    <InlineAdd
                      label={t("newSkillsIn", { name })}
                      placeholder={ADD_PLACEHOLDER}
                      multiline
                      onAdd={(text) => add(text, group.category)}
                      onCancel={() => setAdding(null)}
                    />
                  ) : (
                    <ButtonBase sx={addSx} aria-label={t("addSkillsTo", { name })} onClick={() => setAdding(`group:${group.category}`)}>
                      {t("addSkill")}
                    </ButtonBase>
                  )}
                  {group.suggestions.map(({ entry, draft }) => {
                    const who = draft.version.created_by === "AGENT" ? tSection("byCurri") : tSection("yourDraft");
                    const fields = entry.active ? changedFields(entry.active.data, draft.data, COMPARED_FIELDS) : [];
                    return (
                      // Focus lands here when the section's suggestions chip shows its first one.
                      <Box
                        key={draft.version.id}
                        role="group"
                        aria-label={draft.data.skill_name ? t("suggestionFor", { name: draft.data.skill_name }) : t("suggestionForSkill")}
                        tabIndex={-1}
                        data-suggested=""
                        sx={(theme) => ({
                          scrollMarginTop: 16,
                          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2, borderRadius: `${theme.tokens.radius.sm}px` },
                        })}
                      >
                        <Suggestion
                          before={entry.active ? skillText(entry.active.data) : ""}
                          after={skillText(draft.data)}
                          reason={fields.length > 0 ? tSection("reason", { who, groups: fields.join(", ") }) : who}
                          onAccept={() => void run(() => acceptDraft(draft.version.id))}
                          onUndo={() => void run(() => rejectDraft(draft.version.id))}
                        />
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            );
          })}
        </Box>
      ) : (
        <Box sx={{ typography: "body2", color: "text.secondary", px: 1.75 }}>{filtered ? t("noMatch") : tSection("none")}</Box>
      )}

      {adding === "end" ? (
        <Box sx={{ px: 1.75 }}>
          <InlineAdd
            label={t("newSkills")}
            placeholder={ADD_PLACEHOLDER}
            multiline
            onAdd={(text) => add(text, "")}
            onCancel={() => setAdding(null)}
          />
        </Box>
      ) : (
        <Button
          size="small"
          variant="text"
          color="inherit"
          startIcon={<AddIcon />}
          onClick={() => setAdding("end")}
          sx={{ alignSelf: "flex-start", color: "text.secondary" }}
        >
          {t("addSkills")}
        </Button>
      )}
    </Box>
  );
}

export default SkillsSection;
