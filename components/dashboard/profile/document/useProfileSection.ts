"use client";

import { useCallback, useMemo } from "react";
import type { ItemVersion, ProfileItem } from "@/types/profile-schema.types";
import { useSection } from "@/hooks/useSection";
import { useBulkVersionHistory, revalidateVersionHistory } from "@/hooks/useVersionHistory";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useVersionStore } from "@/store/versionStore";
import * as versionApi from "@/lib/api/version";
import { cleanItemData } from "./profileMetadata";

export type ProfileData = Record<string, unknown>;

/** A change to an entry, applied to its latest data: the data of the saves still waiting their turn included. */
export type ProfileChange = (current: ProfileData) => ProfileData;

/** One entry of a section: its current version, Curri's pending versions of it and its history. */
export interface ProfileEntryState {
  canonicalId: string;
  active: ProfileItem<ProfileData> | null;
  /** Pending versions (drafts). More than one is a conflict: accepting one drops the others. */
  drafts: ProfileItem<ProfileData>[];
  /** Every version of the entry, newest last as the server sends them. */
  versions: ItemVersion<ProfileData>[];
}

// One item per user: the backend saves these by section, whatever the canonical ID.
const SINGLE_SECTIONS = new Set(["ABOUT_ME", "SKILLS_SUMMARY"]);

/** The saves of one item, in line. */
interface SaveLine {
  /** The last save in line. */
  tail: Promise<unknown>;
  /** The item as the server has it after the saves done so far: each save applies its change to it. */
  saved: ProfileData;
  /** The item with every change in line applied: what the page shows and the next change applies to. */
  pending: ProfileData;
}

/**
 * Save lines by item, shared by every component over the same section
 * (two hooks over About Me save one item). An item's saves run
 * one after another, so two of its versions never race for one version
 * number, and each builds on the one before.
 */
const saveLines = new Map<string, SaveLine>();
/**
 * An item a save created, by the key of its save line: its canonical ID, so
 * later saves update it, and the data last saved, which a save made before
 * the page shows the item builds on.
 */
const createdItems = new Map<string, { id: string; data: ProfileData }>();

// A stable order, whatever the server's (it sends the latest version first, so an edited entry would jump to
// the top): display order, then start date (latest first), then the order the server sent.
function sortEntries(entries: ProfileEntryState[]): ProfileEntryState[] {
  const keys = entries.map((entry, index) => {
    const data = (entry.active ?? entry.drafts[0])?.data ?? {};
    return {
      entry,
      index,
      order: typeof data.display_order === "number" ? data.display_order : Infinity,
      start: typeof data.start_date === "string" ? data.start_date : "",
    };
  });
  keys.sort((a, b) => {
    if (a.order !== b.order) return a.order < b.order ? -1 : 1;
    if (a.start !== b.start) return a.start > b.start ? -1 : 1;
    return a.index - b.index;
  });
  return keys.map((key) => key.entry);
}

/**
 * A profile section's entries and what can be done to them, over the same
 * section data (SWR), version history and version store actions the profile
 * used before. Saves go through {@link cleanItemData}: empty metrics and
 * evidence of removed highlights never reach the server, and About Me's
 * details are saved as plain keys.
 */
export function useProfileSection(sectionType: string) {
  const { active, drafts, isLoading, error, mutate } = useSection<ProfileData>(sectionType, true);
  const { showSnackbar } = useSnackbar();

  const lineKey = useCallback(
    (canonicalId: string | undefined, newKey?: string) =>
      SINGLE_SECTIONS.has(sectionType) ? sectionType : (canonicalId ?? newKey ?? sectionType),
    [sectionType]
  );

  // Drafts share the canonical ID of the entry they change.
  const canonicalIds = useMemo(
    () => Array.from(new Set([...active, ...drafts].map((item) => item.version.canonical_id))),
    [active, drafts]
  );
  // A draft added, accepted or undone changes these, so the histories are fetched again.
  const versionKeys = useMemo(
    () => [...active, ...drafts].map((item) => `${item.version.id}:${item.version.status}`),
    [active, drafts]
  );
  const { data: histories } = useBulkVersionHistory<ProfileData>(canonicalIds, canonicalIds.length > 0, versionKeys);

  const entries = useMemo<ProfileEntryState[]>(() => {
    const byId = new Map<string, ProfileEntryState>();
    const entryFor = (canonicalId: string) => {
      let entry = byId.get(canonicalId);
      if (!entry) {
        entry = { canonicalId, active: null, drafts: [], versions: histories?.[canonicalId]?.versions ?? [] };
        byId.set(canonicalId, entry);
      }
      return entry;
    };
    active.forEach((item) => {
      // While saves are in line, the entry shows the data they will save.
      const line = saveLines.get(lineKey(item.version.canonical_id));
      entryFor(item.version.canonical_id).active = line ? { ...item, data: line.pending } : item;
    });
    drafts.forEach((item) => {
      entryFor(item.version.canonical_id).drafts.push(item);
    });
    return sortEntries(Array.from(byId.values()));
  }, [active, drafts, histories, lineKey]);

  const createItem = useVersionStore((state) => state.createItem);
  const updateActiveItem = useVersionStore((state) => state.updateActiveItem);
  const deleteItem = useVersionStore((state) => state.deleteItem);
  const acceptDraft = useVersionStore((state) => state.acceptDraft);
  const rejectDraft = useVersionStore((state) => state.rejectDraft);

  const refresh = useCallback(
    async (canonicalId?: string) => {
      await mutate();
      if (canonicalId) await revalidateVersionHistory(canonicalId);
    },
    [mutate]
  );

  /**
   * Saves a change to an entry as a new version, after the entry's earlier
   * saves; resolves to its canonical ID. With no entry it creates one: a
   * single section with nothing saved yet, or a new list entry, which
   * `newKey` names until it has an ID. The change shows at once (in the
   * section data every component reads), and each save applies its change
   * to what the server has, so a failed save is not repeated by the next.
   */
  const save = useCallback(
    async (entry: ProfileEntryState | null, change: ProfileChange, newKey?: string): Promise<string> => {
      const key = lineKey(entry?.canonicalId, newKey);
      let line = saveLines.get(key);
      if (!line) {
        const current = (entry?.active?.data ?? createdItems.get(key)?.data ?? {}) as ProfileData;
        line = { tail: Promise.resolve(), saved: current, pending: current };
        saveLines.set(key, line);
      }
      const own = line;
      own.pending = cleanItemData(change(own.pending), sectionType);
      const shownId = entry?.active ? entry.canonicalId : createdItems.get(key)?.id;
      if (shownId) {
        void mutate(
          (current) =>
            current && {
              ...current,
              active: current.active.map((item) => (item.version.canonical_id === shownId ? { ...item, data: own.pending } : item)),
            },
          { revalidate: false }
        );
      }

      const run = async () => {
        const next = cleanItemData(change(own.saved), sectionType);
        let id = entry?.active ? entry.canonicalId : createdItems.get(key)?.id;
        if (id) {
          await updateActiveItem(sectionType, id, next);
        } else {
          id = (await createItem(sectionType, next, "USER")).version.canonical_id;
          // Saves made once the new entry shows under its own ID wait in this line too.
          saveLines.set(lineKey(id), own);
        }
        if (!entry?.active) createdItems.set(key, { id, data: next });
        own.saved = next;
        return id;
      };
      const job = own.tail.then(run, run);
      own.tail = job;
      try {
        return await job;
      } finally {
        // The last save in line: the page shows the server's data again.
        if (own.tail === job) {
          saveLines.forEach((other, otherKey) => {
            if (other === own) saveLines.delete(otherKey);
          });
          await refresh(entry?.canonicalId ?? createdItems.get(key)?.id);
        }
      }
    },
    [lineKey, sectionType, mutate, updateActiveItem, createItem, refresh]
  );

  const remove = useCallback(
    async (entry: ProfileEntryState) => {
      await deleteItem(entry.canonicalId);
      await refresh();
    },
    [deleteItem, refresh]
  );

  /** Accepts one of Curri's versions; with several pending, it resolves the conflict in its favour. */
  const accept = useCallback(
    async (entry: ProfileEntryState, draft: ProfileItem<ProfileData>) => {
      if (entry.drafts.length > 1) {
        await versionApi.resolveConflict(entry.canonicalId, draft.version.id);
      } else {
        await acceptDraft(draft.version.id);
      }
      await refresh(entry.canonicalId);
    },
    [acceptDraft, refresh]
  );

  /** Drops one of Curri's versions. */
  const undo = useCallback(
    async (entry: ProfileEntryState, draft: ProfileItem<ProfileData>) => {
      await rejectDraft(draft.version.id);
      await refresh(entry.canonicalId);
    },
    [rejectDraft, refresh]
  );

  /**
   * Changes one of Curri's versions in place before it is settled (one of its
   * changes undone), and accepts it with `accept`: what is left of it once
   * every other change is accepted.
   */
  const reviseDraft = useCallback(
    async (entry: ProfileEntryState, draft: ProfileItem<ProfileData>, data: ProfileData, accept = false) => {
      await versionApi.updateDraft(draft.version.id, cleanItemData(data, sectionType), true);
      if (accept) await acceptDraft(draft.version.id);
      await refresh(entry.canonicalId);
    },
    [sectionType, acceptDraft, refresh]
  );

  /** Makes an earlier version current again (as a new version). */
  const restore = useCallback(
    async (entry: ProfileEntryState, versionId: string) => {
      await versionApi.revertToVersion(entry.canonicalId, versionId);
      await refresh(entry.canonicalId);
    },
    [refresh]
  );

  const draftIds = useMemo(() => drafts.map((draft) => draft.version.id), [drafts]);

  const settleAll = useCallback(
    async (kind: "accept" | "undo") => {
      try {
        const { done, failed } =
          kind === "accept"
            ? await versionApi.bulkPromoteDrafts(draftIds).then((result) => ({ done: result.results.length, failed: result.errors.length }))
            : await versionApi.bulkDeleteDrafts(draftIds).then((result) => ({ done: result.successCount, failed: result.errors.length }));
        if (failed > 0) {
          showSnackbar(`Partially completed: ${done} succeeded, ${failed} failed`, "warning");
        }
      } catch (err) {
        showSnackbar(err instanceof Error ? err.message : "Something went wrong. Please try again.", "error");
      } finally {
        await refresh();
      }
    },
    [draftIds, refresh, showSnackbar]
  );

  return {
    entries,
    activeItems: active,
    draftItems: drafts,
    isLoading,
    error: error as Error | undefined,
    refresh,
    save,
    remove,
    accept,
    undo,
    reviseDraft,
    restore,
    acceptAll: () => settleAll("accept"),
    undoAll: () => settleAll("undo"),
  };
}

export type ProfileSectionState = ReturnType<typeof useProfileSection>;
