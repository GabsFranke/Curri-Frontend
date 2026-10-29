"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useApiClient } from "@/hooks/useApiClient";
import type { PageRewrite } from "@/hooks/useIframeBridge";
import { useSnackbar } from "@/hooks/useSnackbar";
import { ApiError } from "@/lib/api/client";
import { rewriteCvLine } from "@/lib/api/cv";
import { getAtPath, setAtPath } from "@/lib/cvDiff";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";

interface LineRewrite extends PageRewrite {
  /** What the line was asked to become: a quick choice key or the user's words. */
  instruction: string;
}

/** Thrown when the line no longer holds the text Curri rewrote. */
class LineChangedError extends Error {}

const LINE_CHANGED = "The line changed while Curri worked. Retry to rewrite its new text.";

/** What a failed rewrite says on its line. */
export function rewriteErrorMessage(error: unknown): string {
  if (error instanceof LineChangedError) return LINE_CHANGED;
  const status = error instanceof ApiError ? error.statusCode : undefined;
  if (status === 402) return "Not enough credits to rewrite this line.";
  if (status === 409) return LINE_CHANGED;
  if (status === 429) return "Too many rewrites at once. Wait a minute, then retry.";
  return "Curri couldn't rewrite this line.";
}

const noop = () => undefined;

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
      setRewrites((all) => ({ ...all, [path]: { path, instruction, status: "pending" } }));
      try {
        // The server checks the line's text, so what was typed is saved first.
        const store = useDocumentEditingStore.getState();
        if (store.getDocumentState(cvId)?.isDirty) {
          await store.saveDocument(cvId, "cv", apiClientRef.current, true).catch(noop);
        }
        const rewritten = await rewriteCvLine(cvId, {
          path,
          text,
          instruction,
          ...(providerRef.current ? { provider: providerRef.current } : {}),
        });
        if (!mountedRef.current) return;
        const content = contentNow();
        if (getAtPath(content, path) !== text) throw new LineChangedError();
        setRewrites((all) => without(all, path));
        if (rewritten.trim() === text.trim()) {
          showSnackbar("Curri kept the line as it is.", "info");
          return;
        }
        useDocumentEditingStore
          .getState()
          .updateDocument(cvId, { preview_content: setAtPath(content ?? {}, path, rewritten) });
        useCvSuggestionStore.getState().suggest(cvId, { path, before: text, after: rewritten });
      } catch (error) {
        if (!mountedRef.current) return;
        setRewrites((all) => ({
          ...all,
          [path]: { path, instruction, status: "error", message: rewriteErrorMessage(error) },
        }));
      }
    },
    [cvId, showSnackbar]
  );

  /** Runs a failed rewrite again, on the line's text as it is now. */
  const retryRewrite = useCallback(
    (path: string) => {
      const failed = rewritesRef.current[path];
      if (failed?.status !== "error") return;
      setRewrites((all) => without(all, path));
      void rewriteLine(path, failed.instruction);
    },
    [rewriteLine]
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
      if (event.origin !== window.origin || !frame || event.source !== frame.contentWindow) return;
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
