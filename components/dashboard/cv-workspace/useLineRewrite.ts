"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useApiClient } from "@/hooks/useApiClient";
import type { PageRewrite } from "@/hooks/useIframeBridge";
import { useSnackbar } from "@/hooks/useSnackbar";
import { ApiError } from "@/lib/api/client";
import { rewriteCvLine } from "@/lib/api/cv";
import { getAtPath, setAtPath } from "@/lib/cvDiff";
import { isRunAlive } from "@/hooks/useCurriRunStatus";
import { useChatStore } from "@/store/chatStore";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";

interface LineRewrite extends PageRewrite {
  /** What the line was asked to become: a quick choice key or the user's words. */
  instruction: string;
  /** The line's text when it was asked: a mark whose line no longer holds it goes. */
  text: string;
  /** Tells this request apart from a later one on the same line. */
  id: number;
}

/** Thrown when the line no longer holds the text Curri rewrote. */
class LineChangedError extends Error {}

/** Thrown when the CV could not be saved first, so the server can't check the line; `reason` is the key of what it says. */
class SaveProblemError extends Error {
  constructor(readonly reason: "changedElsewhere" | "notSaved") {
    super(reason);
  }
}

/** The translator of the `cv.lineRewrite` messages. */
type LineRewriteT = ReturnType<typeof useTranslations<"cv.lineRewrite">>;

let nextRewriteId = 1;

/** A Curri run writes this CV (writing it, or rewriting its lines): an agent update could wipe a rewrite. */
export function curriWritesCv(cvId: string): boolean {
  const run = useCvSuggestionStore.getState().runs[cvId];
  return !!run && isRunAlive(useChatStore.getState().sessions[run]?.streamState);
}

/** What a failed rewrite says on its line. */
export function rewriteErrorMessage(error: unknown, t: LineRewriteT): string {
  if (error instanceof LineChangedError) return t("lineChanged");
  if (error instanceof SaveProblemError) return t(error.reason);
  const status = error instanceof ApiError ? error.statusCode : undefined;
  if (status === 402) return t("noCredits");
  if (status === 409) return t("lineChanged");
  if (status === 429) return t("tooMany");
  return t("failed");
}

const without = (all: Record<string, LineRewrite>, path: string) => {
  if (!(path in all)) return all;
  const { [path]: _dropped, ...rest } = all;
  return rest;
};

interface UseLineRewriteOptions {
  cvId: string;
  /** The canvas holding the page's iframe: only its messages count. */
  canvasRef: RefObject<HTMLElement | null>;
  /** Sends the rewrites to the page (it shimmers the pending lines and shows the errors). */
  send: (items: PageRewrite[]) => void;
}

/**
 * Rewrite with Curri on a CV line, as a background job: the line shimmers
 * and can't be edited while the request runs, other lines still can. The
 * result goes into the line as a tracked change (the suggestion store), so
 * Accept keeps it and Undo restores the line; the CV autosaves as usual. A
 * failure stays on the line with its message and Retry. The chat is not
 * involved.
 */
export function useLineRewrite({ cvId, canvasRef, send }: UseLineRewriteOptions) {
  const [rewrites, setRewrites] = useState<Record<string, LineRewrite>>({});
  const rewritesRef = useRef(rewrites);
  rewritesRef.current = rewrites;
  const t = useTranslations("cv.lineRewrite");
  const tRef = useRef(t);
  tRef.current = t;
  const { showSnackbar } = useSnackbar();
  const apiClient = useApiClient();
  const apiClientRef = useRef(apiClient);
  apiClientRef.current = apiClient;
  const { fastModelId, qualityModelId } = useUserSettingsStore();
  const { provider } = useActiveModel("fast", fastModelId, qualityModelId);
  const providerRef = useRef(provider);
  providerRef.current = provider;

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const rewriteLine = useCallback(
    async (path: string, instruction: string) => {
      const contentNow = () =>
        (useDocumentEditingStore.getState().getDocumentState(cvId)?.current as CvWithTemplate | undefined)
          ?.preview_content;
      const text = getAtPath(contentNow(), path);
      if (typeof text !== "string" || !text.trim() || rewritesRef.current[path]?.status === "pending") return;
      if (curriWritesCv(cvId)) return;
      const id = nextRewriteId++;
      // A mark dropped since (its line changed) or replaced by a later request: its result is not used.
      const current = () => rewritesRef.current[path]?.id === id;
      const pending: LineRewrite = { path, instruction, text, id, status: "pending" };
      rewritesRef.current = { ...rewritesRef.current, [path]: pending };
      setRewrites((all) => ({ ...all, [path]: pending }));
      try {
        // The server checks the line's text, so what was typed is saved first; a CV that
        // doesn't save (or changed elsewhere) says so on the line, without asking the server.
        const store = useDocumentEditingStore.getState();
        if (store.getDocumentState(cvId)?.conflict) throw new SaveProblemError("changedElsewhere");
        if (store.getDocumentState(cvId)?.isDirty) {
          const saved = await store.saveDocument(cvId, "cv", apiClientRef.current, true).then(
            () => true,
            () => false
          );
          if (useDocumentEditingStore.getState().getDocumentState(cvId)?.conflict) {
            throw new SaveProblemError("changedElsewhere");
          }
          if (!saved) throw new SaveProblemError("notSaved");
        }
        if (!current()) return;
        const rewritten = await rewriteCvLine(cvId, {
          path,
          text,
          instruction,
          ...(providerRef.current ? { provider: providerRef.current } : {}),
        });
        if (!mountedRef.current || !current()) return;
        const content = contentNow();
        if (getAtPath(content, path) !== text) throw new LineChangedError();
        setRewrites((all) => without(all, path));
        if (rewritten.trim() === text.trim()) {
          showSnackbar(tRef.current("kept"), "info");
          return;
        }
        useDocumentEditingStore
          .getState()
          .updateDocument(cvId, { preview_content: setAtPath(content ?? {}, path, rewritten) });
        useCvSuggestionStore.getState().suggest(cvId, { path, before: text, after: rewritten });
      } catch (error) {
        if (!mountedRef.current || !current()) return;
        const failed: LineRewrite = { path, instruction, text, id, status: "error", message: rewriteErrorMessage(error, tRef.current) };
        rewritesRef.current = { ...rewritesRef.current, [path]: failed };
        setRewrites((all) => ({ ...all, [path]: failed }));
      }
    },
    [cvId, showSnackbar]
  );

  /** Runs a failed rewrite again, on the line's text as it is now. */
  const retryRewrite = useCallback(
    (path: string) => {
      const failed = rewritesRef.current[path];
      if (failed?.status !== "error" || curriWritesCv(cvId)) return;
      rewritesRef.current = without(rewritesRef.current, path);
      setRewrites((all) => without(all, path));
      void rewriteLine(path, failed.instruction);
    },
    [cvId, rewriteLine]
  );

  // A mark whose line no longer holds the text it was asked on goes (an undo, an agent
  // update, an edit): its result or its Retry would land on another text.
  useEffect(
    () =>
      useDocumentEditingStore.subscribe((state) => {
        const content = (state.documents.get(cvId)?.current as CvWithTemplate | undefined)?.preview_content;
        const stale = Object.values(rewritesRef.current).filter((mark) => getAtPath(content, mark.path) !== mark.text);
        if (stale.length === 0) return;
        const drop = (all: Record<string, LineRewrite>) =>
          stale.reduce((rest, mark) => (rest[mark.path]?.id === mark.id ? without(rest, mark.path) : rest), all);
        rewritesRef.current = drop(rewritesRef.current);
        setRewrites(drop);
      }),
    [cvId]
  );

  /** Drops a failed rewrite's message (the line is being edited). */
  const dismissRewrite = useCallback((path: string) => {
    if (rewritesRef.current[path]?.status === "error") setRewrites((all) => without(all, path));
  }, []);

  const pageRewrites = useMemo<PageRewrite[]>(
    () =>
      Object.values(rewrites).map(({ path, status, message }) => (message ? { path, status, message } : { path, status })),
    [rewrites]
  );
  const pageRewritesRef = useRef(pageRewrites);
  pageRewritesRef.current = pageRewrites;
  const sendRef = useRef(send);
  sendRef.current = send;

  useEffect(() => {
    sendRef.current(pageRewrites);
  }, [pageRewrites]);

  // A new page (READY) has nothing drawn yet; Retry on a failed line runs it again.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = canvasRef.current?.querySelector("iframe");
      if (!frame || event.source !== frame.contentWindow) return;
      const { type, payload } = event.data ?? {};
      if (type === "READY") sendRef.current(pageRewritesRef.current);
      else if (type === "REWRITE_ACTION" && payload?.action === "retry" && typeof payload.path === "string") {
        retryRewrite(payload.path);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [canvasRef, retryRewrite]);

  return { rewriteLine, retryRewrite, dismissRewrite, pageRewrites };
}
