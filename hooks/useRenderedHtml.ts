"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { renderTemplate } from "@/lib/api/templates";
import { useSnackbar } from "@/hooks/useSnackbar";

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

interface UseRenderedHtmlReturn {
  /** The last good page. It stays while the next one loads; "" until the first one arrives. */
  html: string;
  /** The server's message when the template itself cannot render, or that the preview could not load when there is no page yet. */
  error: string | null;
  isRendering: boolean;
}

/**
 * The server renders the template; the browser sends data and gets HTML.
 *
 * It renders when `templateId` or `renderKey` changes, never because `data` is
 * a new object: the latest data is read when the request is sent. At most one
 * request is in flight; a change that arrives meanwhile sends one more after
 * it, with the latest data, and the response it leaves behind is dropped.
 * The first request of a template goes out at once, later ones after a short
 * debounce. A `cvId` has the server print that CV's photo.
 */
export const useRenderedHtml = (
  templateId: string | null,
  data: Record<string, unknown> | null | undefined,
  renderKey: string | number,
  cvId?: string
): UseRenderedHtmlReturn => {
  const { showSnackbar } = useSnackbar();
  const [html, setHtml] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);

  const dataRef = useRef(data);
  dataRef.current = data;
  const cvIdRef = useRef(cvId);
  cvIdRef.current = cvId;
  const templateIdRef = useRef(templateId);
  templateIdRef.current = templateId;
  const showSnackbarRef = useRef(showSnackbar);
  showSnackbarRef.current = showSnackbar;
  const htmlRef = useRef("");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);
  const pendingRef = useRef(false);
  const firstRef = useRef(true);
  // Moves on when the template changes or the hook unmounts: older responses are ignored.
  const generationRef = useRef(0);

  const send = useCallback(async () => {
    const id = templateIdRef.current;
    if (!id) return;
    const generation = generationRef.current;
    inFlightRef.current = true;
    pendingRef.current = false;
    setIsRendering(true);

    let page: string | null = null;
    let failure: unknown = null;
    try {
      const response = await renderTemplate(id, dataRef.current ?? undefined, cvIdRef.current);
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
    setIsRendering(false);

    const templateReason = templateFailure(failure);
    if (page !== null) {
      htmlRef.current = page;
      setHtml(page);
      setError(null);
    } else if (templateReason) {
      setError(templateReason);
    } else if (htmlRef.current) {
      showSnackbarRef.current("Could not update the preview. Try again.", "error");
    } else {
      setError("The preview could not load. Try again.");
    }
  }, []);

  const request = useCallback(() => {
    if (inFlightRef.current) {
      pendingRef.current = true;
      return;
    }
    void send();
  }, [send]);

  // A new template starts over; unmount ends everything.
  useEffect(() => {
    firstRef.current = true;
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

  return { html, error, isRendering };
};

export default useRenderedHtml;
