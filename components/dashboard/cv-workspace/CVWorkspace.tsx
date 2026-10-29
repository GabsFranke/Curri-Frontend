"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import Inspector from "@/components/ui/Inspector";
import WorkspaceLayout from "@/components/ui/patterns/WorkspaceLayout";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import LivePreview from "@/components/dashboard/preview/LivePreview";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { applicationsPath } from "@/components/dashboard/cv-management/cvRoutes";
import { usePostingDetail } from "@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { createApplication, type CreateApplicationRequest } from "@/lib/api/applications";
import { useCvData } from "@/hooks/useCvData";
import { useCvActions } from "@/hooks/useCvActions";
import { useEditingData } from "@/hooks/useEditingData";
import { useSnackbar } from "@/hooks/useSnackbar";
import { isRunAlive, runOutcome } from "@/hooks/useCurriRunStatus";
import { useApiClient } from "@/hooks/useApiClient";
import { APPLICATIONS_KEY } from "@/hooks/useApplications";
import { isCvListKey } from "@/hooks/useCvList";
import { useIframeBridge, type ElementHoverPayload, type PageRewrite } from "@/hooks/useIframeBridge";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { fitsKeepalive, pendingSaveBodies } from "@/store/documentEditingStore/slices/persistenceSlice";
import { useChatStore } from "@/store/chatStore";
import { getActiveTaskForSession } from "@/lib/api/agent";
import cloneDeep from "lodash/cloneDeep";
import { selectDocument, selectInlineEditState } from "@/store/documentEditingStore/selectors";
import type { DocumentData } from "@/store/documentEditingStore/types";
import { CVPreviewProvider } from "@/store/cvPreview/CVPreviewProvider";
import type { CVPreviewDomainActions } from "@/store/cvPreview/types";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { CONTEXT_FULL_MESSAGE, useChatContextStore } from "@/store/chatContextStore";
import { useUiStore } from "@/store/uiStore";
import CVWorkspaceToolbar, { type CvSaveStatus } from "./CVWorkspaceToolbar";
import JobTab from "./JobTab";
import DesignTab from "./DesignTab";
import OutlineTab from "./OutlineTab";
import LineToolbar, { type LineAction } from "./LineToolbar";
import { useLineRewrite } from "./useLineRewrite";
import { keywordCoverage, postingKeywords } from "./jobKeywords";
import { getAtPath, setAtPath, type CvFieldChange } from "@/lib/cvDiff";

const TABS = [
  { value: "job", label: "Job" },
  { value: "design", label: "Design" },
  { value: "outline", label: "Outline" },
];

const NO_CHANGES: CvFieldChange[] = [];
const NO_KEYWORDS: string[] = [];

/** A list item ("experience.0.highlights.2"): it can be deleted and gets a new bullet after it. */
const isBulletPath = (path: string) => /\.\d+$/.test(path);

/** How long a toolbar action waits for the page to send the line's text before it is dropped. */
const PENDING_ACTION_MS = 1000;

/** The CV saves this long after its last change. */
const AUTOSAVE_MS = 800;

/** What Reset puts back: the CV's text, design and name as they were when it opened. */
const RESET_FIELDS = [
  "preview_content",
  "section_metadata",
  "style_overrides",
  "section_visibility",
  "section_order",
  "template_id",
  "template",
  "cv_name",
] as const;

const noop = () => undefined;

const LINE_TOOLBAR = '[role="toolbar"][aria-label="Line"]';

interface EditedLine {
  elementId: string;
  /** The entry the line belongs to ("experience.0"), when it can be deleted as a whole. */
  entryId?: string;
  /** Position of the line in the canvas, in px. */
  top: number;
  left: number;
  height: number;
  /** The page scrolled the line out of the canvas. */
  offscreen?: boolean;
}

export interface CVWorkspaceProps {
  cvId: string;
}

/** A note above the pages, as wide as a page at most. */
const canvasNoteSx = {
  width: "100%",
  maxWidth: 640,
  mx: "auto",
  display: "flex",
  alignItems: "center",
  gap: 1.5,
  flexWrap: "wrap",
  border: 1,
} as const;

/**
 * The CV workspace: the inspector (Job, Design, Outline) beside the A4 pages.
 * Click a line on the page to edit it in place. Curri's rewrites show inside
 * their lines with Accept and Undo; a CV Curri is writing fills in section
 * by section. The CV saves as it changes.
 */
const CVWorkspace: React.FC<CVWorkspaceProps> = ({ cvId }) => {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [tab, setTab] = useState("job");
  const [line, setLine] = useState<EditedLine | null>(null);
  const pendingActionRef = useRef<{ action: LineAction; elementId: string; instruction?: string } | null>(null);
  // The CV content as the selected line last saw it (its click, new bullet or save):
  // the toolbar stays until the CV changes otherwise.
  const keptContentRef = useRef<unknown>(null);

  // The iframe is rendered deep inside LivePreview; the bridge sends to it.
  const canvasRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const { sendEditModeToggle, sendTriggerSave, sendSuggestions, sendWriting, sendRewrites } = useIframeBridge(
    iframeRef,
    {}
  );
  const syncIframe = useCallback(() => {
    iframeRef.current = canvasRef.current?.querySelector("iframe") ?? null;
  }, []);
  const setEditMode = useCallback(
    (elementId: string, enabled: boolean, pending?: boolean) => {
      syncIframe();
      sendEditModeToggle(elementId, enabled, pending);
    },
    [syncIframe, sendEditModeToggle]
  );

  const { data: cvData, isLoading, error: cvError, mutate: mutateCvData } = useCvData(cvId, true);
  const { finalizeCv, downloadCv, toggleFavorite, duplicateCv, archiveCv, deleteCv } = useCvActions();
  const {
    isDirty,
    isSaving,
    error: saveError,
    saveDocument,
    styleRevision,
    contentRevision,
  } = useEditingData({
    documentId: cvId,
    documentType: "cv",
  });
  const content = useDocumentEditingStore(selectDocument(cvId)) as CvWithTemplate | null;
  const inlineEdit = useDocumentEditingStore(selectInlineEditState(cvId));
  const conflict = useDocumentEditingStore((state) => state.documents.get(cvId)?.conflict ?? false);
  const suggestions = useCvSuggestionStore((state) => state.byCv[cvId]) ?? NO_CHANGES;
  // Curri is writing this CV while the run that writes it goes on, whichever chat is shown:
  // its sections fill in as they arrive, no line can be edited and the CV saves when it ends.
  const writingSessionId = useCvSuggestionStore((state) => state.writing[cvId]);
  const writing = useChatStore((state) =>
    writingSessionId ? isRunAlive(state.sessions[writingSessionId]?.streamState) : false
  );
  // A run that writes to this CV (writing it, or rewriting its lines): Undo waits for it.
  const runSessionId = useCvSuggestionStore((state) => state.runs[cvId]);
  const curriWritesHere = useChatStore((state) =>
    runSessionId ? isRunAlive(state.sessions[runSessionId]?.streamState) : false
  );
  const writingRef = useRef(writing);
  writingRef.current = writing;

  const addLineToContext = useChatContextStore((state) => state.addLineToContext);
  // Rewrite with Curri runs beside the editor: the line shimmers until its tracked change arrives.
  const sendPageRewrites = useCallback(
    (items: PageRewrite[]) => {
      syncIframe();
      sendRewrites(items);
    },
    [syncIframe, sendRewrites]
  );
  const { rewriteLine, dismissRewrite } = useLineRewrite({ cvId, canvasRef, send: sendPageRewrites });
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const apiClient = useApiClient();
  const apiClientRef = useRef(apiClient);
  apiClientRef.current = apiClient;

  // Load the CV into the editing store once fetched, and keep it as it opened for Reset.
  const openedRef = useRef<Partial<CvWithTemplate> | null>(null);
  useEffect(() => {
    const store = useDocumentEditingStore.getState();
    if (cvData && !store.getDocumentState(cvId)) {
      store.initializeDocument(cvId, cvData as unknown as DocumentData, "cv");
      const opened = cloneDeep(cvData) as unknown as Record<string, unknown>;
      openedRef.current = Object.fromEntries(
        RESET_FIELDS.filter((field) => field in opened).map((field) => [field, opened[field]])
      ) as Partial<CvWithTemplate>;
    }
  }, [cvId, cvData]);

  // What is not saved yet goes when the page is hidden or unloads (keepalive, while it fits)
  // and when the workspace closes, unless Curri is writing the CV or it changed elsewhere.
  // The CV list then shows the CV as it is now.
  useEffect(() => {
    const canSend = () => {
      const doc = useDocumentEditingStore.getState().getDocumentState(cvId);
      return !!doc && doc.isDirty && !doc.conflict && !writingRef.current;
    };
    const sendNow = () =>
      useDocumentEditingStore.getState().saveDocument(cvId, "cv", apiClientRef.current, false, { keepalive: true });
    const onPageHide = () => {
      if (canSend()) sendNow().catch(noop);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") onPageHide();
    };
    // Too big for a keepalive request: the page asks before it unloads.
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const doc = useDocumentEditingStore.getState().getDocumentState(cvId);
      if (!doc || !canSend() || fitsKeepalive(pendingSaveBodies(doc.current, doc.original))) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      const store = useDocumentEditingStore.getState();
      const saved = !!store.getDocumentState(cvId)?.lastSaved;
      const pending = canSend() ? sendNow().catch(noop) : null;
      store.cleanupDocument(cvId);
      if (saved || pending) void Promise.resolve(pending).then(() => mutate(isCvListKey));
    };
  }, [cvId]);

  const cv = content ?? cvData ?? null;
  const cvName = cv?.cv_name || "Untitled CV";
  const postingId = cv?.posting_id ?? null;
  const { item: posting } = usePostingDetail(postingId);

  const styles = useMemo(
    () => getEffectiveStyles(cv?.template?.style_variables, cv?.style_overrides),
    [cv?.template?.style_variables, cv?.style_overrides]
  );

  // ---- Saving ----

  const saveNow = useCallback(() => {
    const store = useDocumentEditingStore.getState();
    if (!store.getDocumentState(cvId)?.isDirty) return;
    // A failure shows as "Not saved" with Retry; a CV changed elsewhere, as "Changed elsewhere".
    store.saveDocument(cvId, "cv", apiClientRef.current, true).catch(noop);
  }, [cvId]);

  // The CV saves a moment after each change; while Curri writes it, once Curri finishes.
  useEffect(() => {
    if (!isDirty || writing || conflict) return;
    const timer = window.setTimeout(saveNow, AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [content, isDirty, writing, conflict, saveNow]);

  // The status changes once a save starts: nothing new while a change waits its moment.
  // An error counts while the CV still has unsaved changes.
  const saveStatus: CvSaveStatus = conflict
    ? "conflict"
    : isSaving
      ? "saving"
      : saveError && isDirty
        ? "failed"
        : isDirty && writing
          ? "paused"
          : "saved";

  // Changed elsewhere: Reload puts the server's CV in place of this one's unsaved changes.
  const reloadCv = useCallback(async () => {
    const fresh = await mutateCvData();
    if (fresh) useDocumentEditingStore.getState().refreshDocument(cvId, fresh as unknown as DocumentData);
  }, [cvId, mutateCvData]);

  // Reset puts the CV back as it opened, as one step that Undo takes back.
  const resetCv = useCallback(() => {
    if (openedRef.current) useDocumentEditingStore.getState().updateDocument(cvId, cloneDeep(openedRef.current));
  }, [cvId]);

  // ---- Curri's changes on the page ----

  // The posting's keywords are marked on the page once Curri has written the CV here.
  const [marksShown, setMarksShown] = useState(false);
  useEffect(() => {
    if (writing) setMarksShown(true);
  }, [writing]);
  const keywords = useMemo(
    () => (posting?.requirements ? postingKeywords(posting.requirements) : NO_KEYWORDS),
    [posting?.requirements]
  );
  // The toolbar counts the posting's keywords the CV's text holds.
  const coverage = useMemo(() => {
    const { matched, total } = keywordCoverage(keywords, content?.preview_content);
    return total ? { matched: matched.length, total } : null;
  }, [keywords, content?.preview_content]);
  const pageKeywords = marksShown ? keywords : NO_KEYWORDS;

  // When the run that writes the CV ends, Curri is done writing it; when it ended by itself
  // (not stopped, not failed), the CV is ready to send. Only that run's end counts: a run
  // that has not started yet, or another chat, leaves the CV as it is.
  const [readyToSend, setReadyToSend] = useState(false);
  const writerRef = useRef<string | null>(null);
  useEffect(() => {
    if (writing) {
      writerRef.current = writingSessionId ?? null;
      return;
    }
    const writer = writerRef.current;
    if (!writer) return;
    writerRef.current = null;
    useCvSuggestionStore.getState().endRun(writer);
    if (runOutcome(useChatStore.getState().sessions[writer]) === "done") setReadyToSend(true);
  }, [writing, writingSessionId]);

  // After a reload mid-run the run reconnects, but the page no longer knows it writes this CV:
  // a reconnecting run whose task was started for this CV is writing it.
  const reconnecting = useChatStore((state) =>
    Object.keys(state.sessions)
      .filter((id) => state.sessions[id].streamState === "reconnecting")
      .join(" ")
  );
  const askedRef = useRef(new Set<string>());
  useEffect(() => {
    if (writingSessionId) return;
    reconnecting
      .split(" ")
      .filter((sessionId) => sessionId && !askedRef.current.has(sessionId))
      .forEach((sessionId) => {
        askedRef.current.add(sessionId);
        getActiveTaskForSession(sessionId)
          .then((task) => {
            if (task?.cvId === cvId && isRunAlive(useChatStore.getState().sessions[sessionId]?.streamState)) {
              useCvSuggestionStore.getState().markWriting(cvId, sessionId);
            }
          })
          .catch(noop);
      });
  }, [reconnecting, writingSessionId, cvId]);

  // The page draws Curri's rewrites inside their lines; Undo waits while Curri works.
  const pageSuggestions = useMemo(
    () => suggestions.map((change) => ({ path: change.path, before: change.before })),
    [suggestions]
  );
  useEffect(() => {
    syncIframe();
    sendSuggestions(pageSuggestions, !curriWritesHere);
  }, [pageSuggestions, curriWritesHere, contentRevision, styleRevision, syncIframe, sendSuggestions]);
  useEffect(() => {
    syncIframe();
    sendWriting(writing, pageKeywords);
  }, [writing, pageKeywords, syncIframe, sendWriting]);

  // A suggestion holds while the CV still has Curri's text at its path:
  // edits, added or deleted bullets, undo, redo, reset and newer agent
  // updates drop the ones they replace.
  const previewContent = content?.preview_content;
  useEffect(() => {
    if (previewContent) useCvSuggestionStore.getState().prune(cvId, previewContent);
  }, [cvId, previewContent]);

  /** Puts the line's text from before Curri's rewrite back; the CV saves it. */
  const undoSuggestion = useCallback(
    (path: string) => {
      const change = (useCvSuggestionStore.getState().byCv[cvId] ?? []).find((item) => item.path === path);
      const store = useDocumentEditingStore.getState();
      const doc = store.getDocumentState(cvId)?.current as CvWithTemplate | undefined;
      useCvSuggestionStore.getState().resolve(cvId, path);
      if (!change || !doc) return;
      // The CV changed there since Curri's edit: putting the old text back would overwrite that.
      if (getAtPath(doc.preview_content, path) !== change.after) {
        showSnackbar("That part of the CV changed since Curri's edit, so it can't be undone.", "warning");
        return;
      }
      store.updateDocument(cvId, { preview_content: setAtPath(doc.preview_content ?? {}, path, change.before) });
    },
    [cvId, showSnackbar]
  );

  // Messages from the page the bridge does not pass on: READY (a new page
  // has no changes drawn yet), EDIT_TAB (Tab from the edited line reaches the
  // toolbar), Accept or Undo of a change, and a click while Curri writes.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = canvasRef.current?.querySelector("iframe");
      if (event.origin !== window.origin || !frame || event.source !== frame.contentWindow) return;
      const { type, payload } = event.data ?? {};
      if (type === "READY") {
        syncIframe();
        sendSuggestions(pageSuggestions, !curriWritesHere);
        sendWriting(writing, pageKeywords);
      } else if (type === "EDIT_TAB") {
        canvasRef.current?.querySelector<HTMLElement>(`${LINE_TOOLBAR} button`)?.focus();
      } else if (type === "SUGGESTION_ACTION" && typeof payload?.path === "string") {
        if (payload.action === "undo") undoSuggestion(payload.path);
        else if (payload.action === "accept") useCvSuggestionStore.getState().resolve(cvId, payload.path);
      } else if (type === "EDIT_BLOCKED") {
        showSnackbar("Curri is still writing this CV. You can edit it when it finishes.", "info");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [
    cvId,
    syncIframe,
    sendSuggestions,
    sendWriting,
    pageSuggestions,
    pageKeywords,
    curriWritesHere,
    writing,
    undoSuggestion,
    showSnackbar,
  ]);

  // ---- Ready to send ----

  const [applying, setApplying] = useState(false);
  const [tracked, setTracked] = useState(false);
  const alreadyTracked = tracked || (cvData?.application_count ?? 0) > 0;
  const applyAndTrack = useCallback(async () => {
    if (!cv) return;
    const fields = {
      cv_id: cvId,
      // Today, as a calendar day: the board shows the day an application names.
      application_date: format(new Date(), "yyyy-MM-dd"),
      status: "APPLIED" as const,
    };
    // A Jobs posting gives the company, job title and link; otherwise the CV's job does.
    const request: CreateApplicationRequest = postingId
      ? { ...fields, posting_id: postingId }
      : {
          ...fields,
          company_name: cv.company_name || cvName,
          ...(cv.job_title ? { job_title: cv.job_title } : {}),
          ...(cv.job_post_url ? { application_url: cv.job_post_url } : {}),
        };
    setApplying(true);
    try {
      await createApplication(request);
      setTracked(true);
      void mutate(APPLICATIONS_KEY);
      void mutate(isCvListKey);
      void mutateCvData();
      showSnackbar("Added to Applications with this CV.", "success");
      router.push(applicationsPath(cvId));
    } catch {
      showSnackbar("Could not add the application. Please try again.", "error");
    } finally {
      setApplying(false);
    }
  }, [cv, cvId, cvName, postingId, mutateCvData, router, showSnackbar]);

  // The toolbar follows its line when the page scrolls, and hides while the line is out of view.
  const lineId = line?.elementId;
  useEffect(() => {
    const view = canvasRef.current?.querySelector("iframe")?.contentWindow;
    if (!lineId || !view) return;
    let last = { x: view.scrollX, y: view.scrollY };
    const onScroll = () => {
      const dx = view.scrollX - last.x;
      const dy = view.scrollY - last.y;
      last = { x: view.scrollX, y: view.scrollY };
      const canvasHeight = canvasRef.current?.clientHeight ?? 0;
      setLine((current) => {
        if (!current) return current;
        const top = current.top - dy;
        return { ...current, top, left: current.left - dx, offscreen: top + current.height < 0 || top > canvasHeight };
      });
    };
    view.addEventListener("scroll", onScroll, { passive: true });
    return () => view.removeEventListener("scroll", onScroll);
  }, [lineId]);

  // ---- Line actions ----

  const runLineAction = useCallback(
    (action: LineAction, elementId: string, lineText: string, instruction?: string) => {
      const store = useDocumentEditingStore.getState();
      if (action === "done") {
        setLine(null);
        return;
      }
      if (action === "rewrite") {
        // Curri rewrites the line in the background; the toolbar's work is done.
        setLine(null);
        if (instruction) void rewriteLine(elementId, instruction);
        return;
      }
      if (action === "chat") {
        // The line goes to the chat; the toolbar's work is done.
        setLine(null);
        const added = addLineToContext({ cvId, cvName, lineText });
        setChatDrawerOpen(true);
        showSnackbar(added ? "Added the line to the chat" : CONTEXT_FULL_MESSAGE, added ? "success" : "warning");
        return;
      }
      if (action === "bullet") {
        const match = elementId.match(/^(.*)\.(\d+)$/);
        const doc = store.getDocumentState(cvId)?.current as CvWithTemplate | undefined;
        const list = match && doc ? getAtPath(doc.preview_content, match[1]) : null;
        if (!match || !doc || !Array.isArray(list)) return;
        const index = Number(match[2]) + 1;
        store.updateDocument(cvId, {
          preview_content: setAtPath(doc.preview_content ?? {}, match[1], [
            ...list.slice(0, index),
            "",
            ...list.slice(index),
          ]),
        });
        const newId = `${match[1]}.${index}`;
        keptContentRef.current = (store.getDocumentState(cvId)?.current as CvWithTemplate | undefined)?.preview_content;
        store.startEdit(cvId, newId, "");
        // The new bullet arrives with the next content update; until then its path is the next bullet's.
        setEditMode(newId, true, true);
        setLine((current) =>
          current ? { ...current, elementId: newId, top: current.top + current.height } : current
        );
      }
    },
    [
      cvId,
      cvName,
      addLineToContext,
      setChatDrawerOpen,
      showSnackbar,
      rewriteLine,
      setEditMode,
    ]
  );

  const handleLineAction = useCallback(
    (action: LineAction, instruction?: string) => {
      if (!line) return;
      const { elementId, entryId } = line;
      const store = useDocumentEditingStore.getState();
      if (action === "delete" || action === "deleteEntry") {
        const target = action === "delete" ? elementId : entryId;
        if (!target) return;
        setEditMode(elementId, false);
        store.cancelEdit(cvId);
        store.deleteElement(cvId, target);
        setLine(null);
        return;
      }
      const editing = store.getInlineEditState(cvId);
      if (editing?.isEditingMode && editing.currentEditElement === elementId) {
        // Save what was typed first; the action runs when the text arrives.
        const pending = { action, elementId, instruction };
        pendingActionRef.current = pending;
        syncIframe();
        sendTriggerSave(elementId);
        // No text came back (the page no longer edits the line): drop the action and the stale edit.
        window.setTimeout(() => {
          if (pendingActionRef.current !== pending) return;
          pendingActionRef.current = null;
          useDocumentEditingStore.getState().cancelEdit(cvId);
        }, PENDING_ACTION_MS);
      } else {
        const doc = store.getDocumentState(cvId)?.current as CvWithTemplate | undefined;
        runLineAction(action, elementId, String(getAtPath(doc?.preview_content, elementId) ?? ""), instruction);
      }
    },
    [line, cvId, setEditMode, syncIframe, sendTriggerSave, runLineAction]
  );

  // ---- Iframe events ----

  const handleElementClick = useCallback(
    (payload: ElementHoverPayload) => {
      const canvas = canvasRef.current;
      const iframe = canvas?.querySelector("iframe");
      const store = useDocumentEditingStore.getState();
      pendingActionRef.current = null;
      // A failed rewrite's message goes once its line is edited.
      dismissRewrite(payload.elementId);
      keptContentRef.current = (store.getDocumentState(cvId)?.current as CvWithTemplate | undefined)?.preview_content;
      store.startEdit(cvId, payload.elementId);
      setEditMode(payload.elementId, true);
      if (!canvas || !iframe) return;
      const canvasRect = canvas.getBoundingClientRect();
      const iframeRect = iframe.getBoundingClientRect();
      const { deletableElementId } = payload;
      setLine({
        elementId: payload.elementId,
        entryId: deletableElementId && deletableElementId !== payload.elementId ? deletableElementId : undefined,
        top: iframeRect.top - canvasRect.top + payload.bounds.y,
        left: iframeRect.left - canvasRect.left + payload.bounds.x,
        height: payload.bounds.height,
      });
    },
    [cvId, setEditMode, dismissRewrite]
  );

  const handleEditSave = useCallback(
    (elementId: string, text: string, unchanged?: boolean) => {
      const store = useDocumentEditingStore.getState();
      const pending = pendingActionRef.current?.elementId === elementId ? pendingActionRef.current : null;
      pendingActionRef.current = null;
      setEditMode(elementId, false);

      // An emptied bullet goes away.
      if (isBulletPath(elementId) && !text.trim()) {
        store.cancelEdit(cvId);
        store.deleteElement(cvId, elementId);
        setLine(null);
        return;
      }
      // The text is as it was: nothing changes (a date line shows its date its own way).
      if (unchanged) store.cancelEdit(cvId);
      else store.saveEdit(cvId, elementId, text);
      keptContentRef.current = (store.getDocumentState(cvId)?.current as CvWithTemplate | undefined)?.preview_content;
      if (pending) runLineAction(pending.action, elementId, text.trim(), pending.instruction);
      // After Enter or a click elsewhere the line is done. After Tab the focus is in the toolbar, which stays.
      else if (!canvasRef.current?.querySelector(LINE_TOOLBAR)?.contains(document.activeElement)) setLine(null);
    },
    [cvId, setEditMode, runLineAction]
  );

  const handleEditCancel = useCallback(
    (elementId: string) => {
      const store = useDocumentEditingStore.getState();
      const original = store.getInlineEditState(cvId)?.originalContent ?? "";
      pendingActionRef.current = null;
      store.cancelEdit(cvId);
      setEditMode(elementId, false);
      setLine((current) => (current?.elementId === elementId ? null : current));
      // A new bullet left empty goes away (if its path still holds it).
      const doc = store.getDocumentState(cvId)?.current as CvWithTemplate | undefined;
      if (isBulletPath(elementId) && !original.trim() && getAtPath(doc?.preview_content, elementId) === "") {
        store.deleteElement(cvId, elementId);
      }
    },
    [cvId, setEditMode]
  );

  // ---- Store wiring ----

  const cvIdRef = useRef(cvId);
  cvIdRef.current = cvId;

  const domainActions: CVPreviewDomainActions = useMemo(
    () => ({
      onFinalize: async () => {
        await finalizeCv(cvIdRef.current);
        mutateCvData();
      },
      onDownload: async () => downloadCv(cvIdRef.current),
      onDuplicate: async () => duplicateCv(cvIdRef.current),
      onArchive: async () => archiveCv(cvIdRef.current),
      onDelete: async () => deleteCv(cvIdRef.current),
      onToggleFavorite: async () => toggleFavorite(cvIdRef.current, content?.is_favorite ?? false),
      onSave: async () => saveNow(),
    }),
    [finalizeCv, downloadCv, duplicateCv, archiveCv, deleteCv, toggleFavorite, content?.is_favorite, mutateCvData, saveNow]
  );

  const storeConfig = useMemo(
    () => ({
      domainActions,
      storeId: `cv-workspace-${cvId}`,
      initialShowToolbar: true,
      initialShowPageBreaks: true,
      // Every line on the page is editable with a click.
      initialEnableInlineEdit: true,
    }),
    [domainActions, cvId]
  );

  const updateCv = useCallback(
    (updates: Partial<CvWithTemplate>) => useDocumentEditingStore.getState().updateDocument(cvId, updates),
    [cvId]
  );

  const error = cvError as Error | null;
  const editingLine = !!line && !!inlineEdit?.isEditingMode && inlineEdit.currentEditElement === line.elementId;

  // A selected line no longer in edit mode (after Tab) keeps the toolbar while the CV is as the line last saw it.
  // Any other change (undo, redo, reset, Curri) may have put another line at its path, so the toolbar closes.
  useEffect(() => {
    if (line && !editingLine && previewContent !== keptContentRef.current) setLine(null);
  }, [line, editingLine, previewContent]);

  const showReadyCard = readyToSend && !writing && !!(postingId || cv?.company_name);

  return (
    <CvSwrWrapper isLoading={isLoading} error={error} cvData={cvData || null} onRetry={() => mutateCvData()}>
      <CVPreviewProvider config={storeConfig}>
        <WorkspaceLayout
          inspector={
            <Inspector tabs={TABS} value={tab} onChange={setTab} label="CV inspector">
              {cv && tab === "job" && <JobTab cv={cv} />}
              {cv && tab === "design" && <DesignTab cv={cv} onChange={updateCv} onSave={() => saveDocument(false)} />}
              {cv && tab === "outline" && <OutlineTab cv={cv} onChange={updateCv} />}
            </Inspector>
          }
          toolbar={
            cvData ? (
              <CVWorkspaceToolbar
                cvData={cvData}
                onEditModeCancel={(id) => setEditMode(id, false)}
                saveStatus={saveStatus}
                onRetrySave={saveNow}
                onReload={() => void reloadCv()}
                onReset={resetCv}
                pendingChanges={suggestions.length}
                keywordCoverage={coverage}
                onAcceptAll={() => useCvSuggestionStore.getState().clear(cvId)}
              />
            ) : null
          }
        >
          <Box
            sx={(theme) => ({
              display: "flex",
              flexDirection: "column",
              gap: 2,
              height: "100%",
              // Room for the page when the workspace stacks and has no height of its own.
              minHeight: theme.spacing(75),
            })}
          >
            {writing && (
              <Box
                role="status"
                sx={(theme) => ({
                  ...canvasNoteSx,
                  px: 1.5,
                  py: 1.25,
                  borderColor: "divider",
                  borderRadius: `${theme.tokens.radius.md}px`,
                  bgcolor: "background.paper",
                  color: "text.secondary",
                  typography: "body2",
                })}
              >
                <CircularProgress size={13} thickness={5} aria-hidden />
                <span>
                  <Box component="b" sx={{ color: "text.primary", fontWeight: 600 }}>
                    Curri is still writing this CV.
                  </Box>{" "}
                  You can edit it when it finishes.
                </span>
              </Box>
            )}
            {showReadyCard && (
              <Box
                role="region"
                aria-label="Ready to send"
                sx={(theme) => ({
                  ...canvasNoteSx,
                  px: 1.75,
                  py: 1.5,
                  borderColor: "success.line",
                  borderRadius: `${theme.tokens.radius.lg}px`,
                  bgcolor: "success.soft",
                  animation: `curri-ready-in ${theme.tokens.motion.slow}ms ${theme.tokens.motion.easing}`,
                  "@keyframes curri-ready-in": {
                    from: { opacity: 0, filter: "blur(5px)", transform: "translateY(3px)" },
                  },
                  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                })}
              >
                <Box sx={{ flex: 1, minWidth: "12rem" }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Ready to send
                  </Typography>
                  <Typography variant="caption" color="text.secondary" component="p">
                    {alreadyTracked
                      ? "Tracked in Applications."
                      : "Download it, then apply on the company site. Curri adds the application to your board."}
                  </Typography>
                </Box>
                {alreadyTracked ? (
                  <Button size="small" variant="outlined" onClick={() => router.push(applicationsPath(cvId))}>
                    Open Applications
                  </Button>
                ) : (
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => void applyAndTrack()}
                    disabled={applying}
                    endIcon={applying ? <CircularProgress size={14} color="inherit" /> : <OpenInNewIcon fontSize="small" />}
                  >
                    Apply and track
                  </Button>
                )}
              </Box>
            )}
            <Box
              ref={canvasRef}
              sx={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
            >
              <LivePreview
                content={content}
                styles={styles}
                styleRevision={styleRevision}
                contentRevision={contentRevision}
                previewType="cv"
                isLoading={isLoading}
                error={error}
                cvData={cvData ?? undefined}
                onElementClick={handleElementClick}
                onEditSave={handleEditSave}
                onEditCancel={handleEditCancel}
              />
              {line && !line.offscreen && (
                <LineToolbar
                  key={line.elementId}
                  top={line.top}
                  left={line.left}
                  isBullet={isBulletPath(line.elementId)}
                  canDeleteEntry={!!line.entryId}
                  onAction={handleLineAction}
                />
              )}
            </Box>
          </Box>
        </WorkspaceLayout>
      </CVPreviewProvider>
    </CvSwrWrapper>
  );
};

export default CVWorkspace;
