import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** Typing in a field: a selection's shortcuts (Escape, Ctrl/Cmd+A) leave the keys alone. */
export const isEditableTarget = (target: HTMLElement) => {
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) {
    return !["checkbox", "radio", "button", "submit", "reset"].includes(target.type);
  }
  return false;
};

/**
 * A bulk selection of the items on screen (the My CVs gallery's tiles, the
 * Applications list's rows): local state, never persisted.
 *
 * `renderedIds` are the items on screen in render order; an item may appear
 * twice (a CV in two tag groups). `position` arguments are indexes in that
 * sequence (which copy of an item was clicked). The selection only ever
 * holds rendered items: when filters change or a group collapses, the others
 * drop out. While the list is still loading (`undefined`) nothing is dropped.
 */
export function useSelection(renderedIds: readonly string[] | undefined) {
  const [stored, setStored] = useState<ReadonlySet<string>>(() => new Set());
  // The last item toggled one by one, and where its clicked copy was: a Shift range starts there.
  const anchorRef = useRef<{ id: string; position?: number } | null>(null);

  const order = useMemo(
    () => (renderedIds ? [...new Set(renderedIds)] : undefined),
    [renderedIds]
  );

  const selectedIds = useMemo<ReadonlySet<string>>(() => {
    if (!order) return stored;
    const rendered = new Set(order);
    const kept = [...stored].filter((id) => rendered.has(id));
    return kept.length === stored.size ? stored : new Set(kept);
  }, [order, stored]);

  // Drop items that are no longer rendered, so they stay unselected when they show again.
  useEffect(() => {
    if (selectedIds !== stored) setStored(selectedIds);
  }, [selectedIds, stored]);

  const toggle = useCallback((id: string, position?: number) => {
    anchorRef.current = { id, position };
    setStored((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  /**
   * Shift+click: adds every rendered item between the anchor's copy and the
   * clicked copy (`position`), each once; without an anchor, a toggle.
   */
  const selectRange = useCallback(
    (id: string, position?: number) => {
      // The given copy if it still shows this item there, else the item's first copy.
      const positionOf = (itemId: string, at?: number) => {
        if (!renderedIds) return -1;
        return at !== undefined && renderedIds[at] === itemId ? at : renderedIds.indexOf(itemId);
      };
      const anchor = anchorRef.current;
      const from = anchor ? positionOf(anchor.id, anchor.position) : -1;
      const to = positionOf(id, position);
      if (!renderedIds || from === -1 || to === -1) {
        toggle(id, position);
        return;
      }
      const range = renderedIds.slice(Math.min(from, to), Math.max(from, to) + 1);
      anchorRef.current = { id, position: to };
      setStored((prev) => new Set([...prev, ...range]));
    },
    [renderedIds, toggle]
  );

  /** Selects (or with `false` deselects) these items, e.g. a group's select-all. */
  const setMany = useCallback((ids: readonly string[], selected: boolean) => {
    setStored((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (selected) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    if (order) setStored(new Set(order));
  }, [order]);

  /** Replaces the selection, e.g. with the items a bulk action failed on. */
  const replace = useCallback((ids: readonly string[]) => {
    setStored(new Set(ids));
  }, []);

  const clear = useCallback(() => {
    anchorRef.current = null;
    setStored(new Set());
  }, []);

  return { selectedIds, toggle, selectRange, setMany, selectAll, replace, clear };
}

export type ItemSelection = ReturnType<typeof useSelection>;
