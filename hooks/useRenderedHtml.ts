"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { renderTemplate, type SampleOptions } from "@/lib/api/templates";
import { useSnackbar } from "@/hooks/useSnackbar";
import type { StyleVariables } from "@/types/style.types";

/** A burst of changes (typing, toggles) becomes one request. */
const DEBOUNCE_MS = 100;

const TEMPLATE_RENDER_FAILED = "TEMPLATE_RENDER_FAILED";

/**
 * The server's message when the template itself cannot render, else null. The
 * backend's exception filter wraps the body, and the axios interceptor keeps
 * it in `errorData`: `{ statusCode: 422, message: { message, code } }`. The
 * code decides, not the status: 400, 403, 404, 5xx and network errors are not
 * the template's fault.
 */
const templateFailure = (failure: unknown): string | null => {
  const body = (failure as { errorData?: { message?: unknown } } | null)?.errorData?.message;
  if (!body || typeof body !== "object") return null;
  const { code, message } = body as { code?: unknown; message?: unknown };
  return code === TEMPLATE_RENDER_FAILED && typeof message === "string" ? message : null;
};

/** The length of every list in the data, by path: what decides whether a path in the page still points at the same item. */
export const listLengths = (data: unknown): string => {
  const out: string[] = [];
  const walk = (value: unknown, path: string) => {
    if (Array.isArray(value)) {
      out.push(`${path}:${value.length}`);
      value.forEach((item, index) => walk(item, `${path}.${index}`));
    } else if (value && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) walk(item, path ? `${path}.${key}` : key);
    }
  };
  walk(data, "");
  return out.join("|");
};

interface UseRenderedHtmlReturn {
  /** The last good page of this template. It stays while the next one loads; "" until the first one arrives. */
  html: string;
  /** The server's message when the template itself cannot render, or that the preview could not load when there is no page yet. */
  error: string | null;
  isRendering: boolean;
  /** `listLengths` of the data the page on screen was rendered from. */
  renderedLists: string;
  /** Ask again after a failure. */
  retry: () => void;
}

/** What is on screen, and the template it belongs to. */
interface Shown {
  id: string | null;
  html: string;
  error: string | null;
  lists: string;
}

const NOTHING: Shown = { id: null, html: "", error: null, lists: "" };

/**
 * The server renders the template; the browser sends data and gets HTML.
 *
 * It renders when `templateId` or `renderKey` changes, never because `data` is
 * a new object: the latest data is read when the request is sent. At most one
 * request is in flight; a change that arrives meanwhile sends one more after
 * it, with the latest data, and the response it leaves behind is dropped.
 * The first request of a template goes out at once, later ones after a short
 * debounce. A `cvId` has the server print that CV's photo. Without data,
 * `sample` says which persona and sections the server's sample CV shows; like
 * `data` it is read when the request is sent, so `renderKey` must change with it.
 * `styleVariables` (only for a template with 3D, which the server bakes from them)
 * is read the same way, and so is `scenes`: `false` has the server draw no 3D pictures (the browser draws them).
 *
 * What it returns belongs to `templateId`: another template starts with no
 * page and no error. After a failure that is not the template's fault, it asks
 * once more each time the window gains focus or the network returns.
 */
export const useRenderedHtml = (
  templateId: string | null,
  data: Record<string, unknown> | null | undefined,
  renderKey: string | number,
  cvId?: string,
  sample?: SampleOptions,
  styleVariables?: StyleVariables,
  scenes?: false
): UseRenderedHtmlReturn => {
  const { showSnackbar } = useSnackbar();
  const [shown, setShown] = useState<Shown>(NOTHING);
  const [isRendering, setIsRendering] = useState(false);

  const dataRef = useRef(data);
  dataRef.current = data;
  const cvIdRef = useRef(cvId);
  cvIdRef.current = cvId;
  const sampleRef = useRef(sample);
  sampleRef.current = sample;
  const styleVariablesRef = useRef(styleVariables);
  styleVariablesRef.current = styleVariables;
  const scenesRef = useRef(scenes);
  scenesRef.current = scenes;
  const templateIdRef = useRef(templateId);
  templateIdRef.current = templateId;
  const t = useTranslations("app.hooks.preview");
  const tRef = useRef(t);
  tRef.current = t;
  const showSnackbarRef = useRef(showSnackbar);
  showSnackbarRef.current = showSnackbar;
  const htmlRef = useRef("");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);
  const pendingRef = useRef(false);
  // The last attempt failed for a reason that asking again could fix.
  const failedRef = useRef(false);
  const firstRef = useRef(true);
  // Moves on when the template changes or the hook unmounts: older responses are ignored.
  const generationRef = useRef(0);

  const send = useCallback(async () => {
    const id = templateIdRef.current;
    if (!id) return;
    const generation = generationRef.current;
    const sent = dataRef.current;
    inFlightRef.current = true;
    pendingRef.current = false;
    setIsRendering(true);

    let page: string | null = null;
    let failure: unknown = null;
    try {
      const response = await renderTemplate(id, dataRef.current ?? undefined, cvIdRef.current, sampleRef.current, styleVariablesRef.current, scenesRef.current);
      page = response.data.html;
    } catch (err) {
      failure = err;
    }

    if (generation !== generationRef.current) return;
    inFlightRef.current = false;
    if (pendingRef.current) {
      // A newer change is waiting: this answer is already old.
      void send();
      return;
    }
    // The debounce timer sends the next request, so this answer, or this failure, is already old.
    if (timerRef.current) return;
    setIsRendering(false);

    const templateReason = templateFailure(failure);
    // A template that cannot render fails the same way again, so only the other failures are retried.
    failedRef.current = page === null && !templateReason;
    if (page !== null) {
      htmlRef.current = page;
      setShown({ id, html: page, error: null, lists: listLengths(sent) });
    } else if (templateReason) {
      setShown((current) => ({ ...current, id, error: templateReason }));
    } else if (htmlRef.current) {
      showSnackbarRef.current(tRef.current("updateFailed"), "error");
    } else {
      setShown((current) => ({ ...current, id, error: tRef.current("loadFailed") }));
    }
  }, []);

  const request = useCallback(() => {
    if (inFlightRef.current) {
      pendingRef.current = true;
      return;
    }
    void send();
  }, [send]);

  const retry = useCallback(() => {
    // The timer is about to send the latest data
    if (!timerRef.current) request();
  }, [request]);

  // Once per event, and only while the last attempt failed: a failure that keeps failing never loops.
  useEffect(() => {
    const onReturn = () => {
      if (failedRef.current && !inFlightRef.current) retry();
    };
    window.addEventListener("online", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      window.removeEventListener("online", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [retry]);

  // A new template starts over, with no page of the old one; unmount ends everything.
  useEffect(() => {
    firstRef.current = true;
    htmlRef.current = "";
    failedRef.current = false;
    setShown(NOTHING);
    return () => {
      generationRef.current += 1;
      inFlightRef.current = false;
      pendingRef.current = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [templateId]);

  useEffect(() => {
    if (!templateId) {
      setIsRendering(false);
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    if (firstRef.current) {
      firstRef.current = false;
      timerRef.current = null;
      request();
      return;
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      request();
    }, DEBOUNCE_MS);
  }, [templateId, renderKey, request]);

  // Until the effect above has run, the old template's page must not show under the new id.
  const current = shown.id === templateId ? shown : NOTHING;
  return {
    html: current.html,
    error: current.error,
    isRendering,
    renderedLists: current.lists,
    retry,
  };
};

export default useRenderedHtml;
