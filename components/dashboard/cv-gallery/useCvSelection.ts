import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * The gallery's bulk selection: local state, never persisted and apart
 * from the CV List panel's `selectedCvId`.
 *
 * `renderedIds` are the CVs on screen (in expanded groups) in render order;
 * a CV in two tag groups appears twice. `position` arguments are indexes in
 * that sequence (which copy of a CV was clicked). The selection only ever
 * holds rendered CVs: when filters change or a group collapses, the others
 * drop out. While the list is still loading (`undefined`) nothing is dropped.
 */
export function useCvSelection(renderedIds: readonly string[] | undefined) {
  const [stored, setStored] = useState<ReadonlySet<string>>(() => new Set());
  // The last CV toggled one by one, and where its clicked copy was: a Shift range starts there.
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

  // Drop CVs that are no longer rendered, so they stay unselected when they show again.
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
   * Shift+click: adds every rendered CV between the anchor's copy and the
   * clicked copy (`position`), each once; without an anchor, a toggle.
   */
  const selectRange = useCallback(
    (id: string, position?: number) => {
      // The given copy if it still shows this CV there, else the CV's first copy.
      const positionOf = (cvId: string, at?: number) => {
        if (!renderedIds) return -1;
        return at !== undefined && renderedIds[at] === cvId ? at : renderedIds.indexOf(cvId);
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

  /** Selects (or with `false` deselects) these CVs, e.g. a group's select-all. */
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

  /** Replaces the selection, e.g. with the CVs a bulk action failed on. */
  const replace = useCallback((ids: readonly string[]) => {
    setStored(new Set(ids));
  }, []);

  const clear = useCallback(() => {
    anchorRef.current = null;
    setStored(new Set());
  }, []);

  return { selectedIds, toggle, selectRange, setMany, selectAll, replace, clear };
}

export type CvSelection = ReturnType<typeof useCvSelection>;
