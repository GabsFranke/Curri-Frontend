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

/** One entry of a section: its current version, Curri's pending versions of it and its history. */
export interface ProfileEntryState {
  canonicalId: string;
  active: ProfileItem<ProfileData> | null;
  /** Pending versions (drafts). More than one is a conflict: accepting one drops the others. */
  drafts: ProfileItem<ProfileData>[];
  /** Every version of the entry, newest last as the server sends them. */
  versions: ItemVersion<ProfileData>[];
}

/**
 * A profile section's entries and what can be done to them, over the same
 * section data (SWR), version history and version store actions the profile
 * used before. Saves go through {@link cleanItemData}, so blank details,
 * empty metrics and evidence of removed highlights never reach the server.
 */
export function useProfileSection(sectionType: string) {
  const { active, drafts, isLoading, error, mutate } = useSection<ProfileData>(sectionType, true);
  const { showSnackbar } = useSnackbar();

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
      entryFor(item.version.canonical_id).active = item;
    });
    drafts.forEach((item) => {
      entryFor(item.version.canonical_id).drafts.push(item);
    });
    return Array.from(byId.values());
  }, [active, drafts, histories]);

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

  /** Saves an entry as a new version, or creates it (a single section with nothing saved yet). */
  const save = useCallback(
    async (entry: ProfileEntryState | null, data: ProfileData) => {
      const clean = cleanItemData(data);
      if (entry?.active) {
        await updateActiveItem(sectionType, entry.canonicalId, clean);
      } else {
        await createItem(sectionType, clean, "USER");
      }
      await refresh(entry?.canonicalId);
    },
    [sectionType, updateActiveItem, createItem, refresh]
  );

  /** Adds an entry and resolves to its canonical ID. */
  const create = useCallback(
    async (data: ProfileData) => {
      const item = await createItem(sectionType, cleanItemData(data), "USER");
      await refresh();
      return item.version.canonical_id;
    },
    [sectionType, createItem, refresh]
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
    create,
    remove,
    accept,
    undo,
    restore,
    acceptAll: () => settleAll("accept"),
    undoAll: () => settleAll("undo"),
  };
}

export type ProfileSectionState = ReturnType<typeof useProfileSection>;
