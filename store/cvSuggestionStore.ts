import { create } from "zustand";
import { getAtPath, hasText, rewrittenLines, type CvFieldChange } from "@/lib/cvDiff";
import { useChatStore } from "@/store/chatStore";
import { isRunAlive } from "@/hooks/useCurriRunStatus";

/**
 * Curri's rewrites of a CV's lines, shown as tracked changes on the page
 * until the user accepts or undoes them. One entry per rewritten line; the
 * path is its id. A suggestion holds only while the CV still has its
 * `after` text at its path; one the CV no longer shows (an undo) waits, and
 * comes back when the text does (a redo).
 *
 * A CV Curri is writing (it made the CV in this run, or the CV was blank)
 * gets no suggestions: its sections appear as Curri writes them. Each run is
 * known by its chat session: a CV is being written while that session runs.
 */
export interface CvSuggestionState {
  byCv: Record<string, CvFieldChange[]>;
  /** Suggestions the CV no longer shows (undone with the CV's undo); a redo brings them back. */
  parked: Record<string, CvFieldChange[]>;
  /** CVs Curri is writing, and the chat session whose run writes each. */
  writing: Record<string, string>;
  /** The chat session whose run last wrote to each CV (writing it or rewriting lines). */
  runs: Record<string, string>;
  /**
   * The run (`runKey`) that wrote content to each CV (an agent update), kept until another run
   * starts writing it: a run that ends without writing leaves the CV as it was, and an earlier
   * run of the same chat doesn't count for a later one.
   */
  wrote: Record<string, string>;
  /** Records an agent update of a CV's content (before and after the update) by a session's run. */
  record: (cvId: string, before: unknown, after: unknown, sessionId: string) => void;
  /** Records one line Curri rewrote outside a run (the line menu's Rewrite with Curri). */
  suggest: (cvId: string, change: CvFieldChange) => void;
  /** Curri is writing this CV in this session's run (FOCUS_CV, or a tailor that starts on a new CV). */
  markWriting: (cvId: string, sessionId: string) => void;
  /** Curri is no longer writing this CV. */
  endWriting: (cvId: string) => void;
  /** The session's run ended: Curri is no longer writing, or writing to, its CVs. */
  endRun: (sessionId: string) => void;
  /** Parks the suggestions whose path no longer holds their `after` text in `content`, and brings back those it holds again. */
  prune: (cvId: string, content: unknown) => void;
  /**
   * An item was inserted (`delta` 1) or deleted (-1) at `index` of the list at `listPath`
   * ("experience.0.highlights"): the suggestions on the items after it follow their lines to
   * the new positions. A deleted item's own suggestion goes with it.
   */
  shiftList: (cvId: string, listPath: string, index: number, delta: 1 | -1) => void;
  /** Drops one suggestion (accepted or undone). */
  resolve: (cvId: string, path: string) => void;
  clear: (cvId: string) => void;
}

const runIds = new WeakMap<AbortController, number>();
let nextRunId = 1;

/**
 * A session's current run, told apart from its earlier runs: each run gets its own abort
 * controller (a stop aborts it but keeps it, so a write that lands after the end still
 * belongs to that run).
 */
export const runKey = (sessionId: string) => {
  const controller = useChatStore.getState().sessions[sessionId]?.abortController;
  if (!controller) return sessionId;
  if (!runIds.has(controller)) runIds.set(controller, nextRunId++);
  return `${sessionId}#${runIds.get(controller)}`;
};

const without = <T,>(record: Record<string, T>, key: string): Record<string, T> => {
  if (!(key in record)) return record;
  const { [key]: _dropped, ...rest } = record;
  return rest;
};

/** The entries not owned by the session. */
const withoutSession = (record: Record<string, string>, sessionId: string) =>
  Object.fromEntries(Object.entries(record).filter(([, owner]) => owner !== sessionId));

/** The path after an item was inserted or deleted at `index` of the list at `listPath`; null when the item itself was deleted. */
const shiftedPath = (path: string, listPath: string, index: number, delta: 1 | -1): string | null => {
  const prefix = `${listPath}.`;
  if (!path.startsWith(prefix)) return path;
  const [position, ...rest] = path.slice(prefix.length).split(".");
  if (!/^\d+$/.test(position)) return path;
  const at = Number(position);
  if (delta === -1 && at === index) return null;
  if (at < index) return path;
  return [listPath, at + delta, ...rest].join(".");
};

const shiftChanges = (changes: CvFieldChange[], listPath: string, index: number, delta: 1 | -1) =>
  changes.flatMap((change) => {
    const path = shiftedPath(change.path, listPath, index, delta);
    return path === null ? [] : [path === change.path ? change : { ...change, path }];
  });

export const useCvSuggestionStore = create<CvSuggestionState>((set) => ({
  byCv: {},
  parked: {},
  writing: {},
  runs: {},
  wrote: {},

  record: (cvId, before, after, sessionId) =>
    set((state) => {
      const runs = state.runs[cvId] === sessionId ? state.runs : { ...state.runs, [cvId]: sessionId };
      const run = runKey(sessionId);
      const wrote = state.wrote[cvId] === run ? state.wrote : { ...state.wrote, [cvId]: run };
      if (state.writing[cvId]) return { runs, wrote };
      // A blank CV is being written, not rewritten; a write that lands after its run ended
      // doesn't make the CV read as being written again.
      if (!hasText(before)) {
        const alive = isRunAlive(useChatStore.getState().sessions[sessionId]?.streamState);
        return alive ? { runs, wrote, writing: { ...state.writing, [cvId]: sessionId } } : { runs, wrote };
      }
      let pending = state.byCv[cvId] ?? [];
      for (const change of rewrittenLines(before, after)) {
        // A line Curri rewrites again keeps its first text.
        const earlier = pending.find((item) => item.path === change.path);
        pending = [
          ...pending.filter((item) => item !== earlier),
          earlier ? { ...change, before: earlier.before } : change,
        ];
      }
      return {
        runs,
        wrote,
        byCv: { ...state.byCv, [cvId]: pending.filter((item) => item.before !== item.after) },
        // A newer write replaces what an undo had parked.
        parked: without(state.parked, cvId),
      };
    }),

  suggest: (cvId, change) =>
    set((state) => ({
      byCv: { ...state.byCv, [cvId]: [...(state.byCv[cvId] ?? []).filter((item) => item.path !== change.path), change] },
      // A newer write replaces what an undo had parked.
      parked: without(state.parked, cvId),
    })),

  markWriting: (cvId, sessionId) =>
    set((state) =>
      state.writing[cvId] === sessionId && state.runs[cvId] === sessionId
        ? state
        : {
            writing: { ...state.writing, [cvId]: sessionId },
            runs: { ...state.runs, [cvId]: sessionId },
            // A new run starts writing it: nothing written yet.
            wrote: without(state.wrote, cvId),
          }
    ),

  endWriting: (cvId) =>
    set((state) => (state.writing[cvId] ? { writing: without(state.writing, cvId) } : state)),

  endRun: (sessionId) =>
    set((state) => {
      const owns = (record: Record<string, string>) => Object.values(record).includes(sessionId);
      if (!owns(state.writing) && !owns(state.runs)) return state;
      return { writing: withoutSession(state.writing, sessionId), runs: withoutSession(state.runs, sessionId) };
    }),

  prune: (cvId, content) =>
    set((state) => {
      const pending = state.byCv[cvId] ?? [];
      const parked = state.parked[cvId] ?? [];
      if (pending.length === 0 && parked.length === 0) return state;
      const holds = (item: CvFieldChange) => getAtPath(content, item.path) === item.after;
      const shown = [...pending.filter(holds), ...parked.filter(holds)];
      const waiting = [...parked.filter((item) => !holds(item)), ...pending.filter((item) => !holds(item))];
      if (shown.length === pending.length && waiting.length === parked.length) return state;
      return {
        byCv: { ...state.byCv, [cvId]: shown },
        parked: waiting.length ? { ...state.parked, [cvId]: waiting } : without(state.parked, cvId),
      };
    }),

  shiftList: (cvId, listPath, index, delta) =>
    set((state) => {
      const pending = state.byCv[cvId] ?? [];
      const parked = state.parked[cvId] ?? [];
      if (pending.length === 0 && parked.length === 0) return state;
      const shiftedParked = shiftChanges(parked, listPath, index, delta);
      return {
        byCv: { ...state.byCv, [cvId]: shiftChanges(pending, listPath, index, delta) },
        parked: shiftedParked.length ? { ...state.parked, [cvId]: shiftedParked } : without(state.parked, cvId),
      };
    }),

  resolve: (cvId, path) =>
    set((state) => ({
      byCv: { ...state.byCv, [cvId]: (state.byCv[cvId] ?? []).filter((item) => item.path !== path) },
      parked: state.parked[cvId]
        ? { ...state.parked, [cvId]: state.parked[cvId].filter((item) => item.path !== path) }
        : state.parked,
    })),

  clear: (cvId) =>
    set((state) => ({ byCv: without(state.byCv, cvId), parked: without(state.parked, cvId) })),
}));
