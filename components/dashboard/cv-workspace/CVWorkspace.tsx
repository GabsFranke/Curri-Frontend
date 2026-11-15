"use client";

import { useTranslations } from "next-intl";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { mutate } from "swr";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import Inspector from "@/components/ui/Inspector";
import WorkspaceLayout, { INSPECTOR_OPEN_KEY } from "@/components/ui/patterns/WorkspaceLayout";
import { useRememberedOpen } from "@/components/ui/patterns/SidePanel";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import LivePreview from "@/components/dashboard/preview/LivePreview";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { applicationsPath } from "@/components/dashboard/cv-management/cvRoutes";
import { usePostingDetail } from "@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { createApplication, updateApplication, type CreateApplicationRequest } from "@/lib/api/applications";
import { useCvData } from "@/hooks/useCvData";
import { swrFetcher } from "@/lib/swrFetchers";
import { useCvActions } from "@/hooks/useCvActions";
import { usePhotoActions } from "@/hooks/usePhotoActions";
import { usePhotoStore } from "@/store/photoStore";
import { useEditingData } from "@/hooks/useEditingData";
import { useSnackbar } from "@/hooks/useSnackbar";
import { isRunAlive, runOutcome } from "@/hooks/useCurriRunStatus";
import { useApiClient } from "@/hooks/useApiClient";
import { APPLICATIONS_KEY } from "@/hooks/useApplications";
import { isCvListKey } from "@/hooks/useCvList";
import {
  useIframeBridge,
  type ElementHoverPayload,
  type PageRewrite,
  type PhotoClickPayload,
} from "@/hooks/useIframeBridge";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { fitsKeepalive, pendingSaveBodies } from "@/store/documentEditingStore/slices/persistenceSlice";
import { useChatStore } from "@/store/chatStore";
import { getActiveTaskForSession } from "@/lib/api/agent";
import cloneDeep from "lodash/cloneDeep";
import { selectDocument, selectInlineEditState } from "@/store/documentEditingStore/selectors";
import type { DocumentData } from "@/store/documentEditingStore/types";
import { CVPreviewProvider } from "@/store/cvPreview/CVPreviewProvider";
import type { CVPreviewDomainActions } from "@/store/cvPreview/types";
import { runKey, useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { MAX_CONTEXT_ITEMS, useChatContextStore } from "@/store/chatContextStore";
import { useUiStore } from "@/store/uiStore";
import CVWorkspaceToolbar, { type CvSaveStatus } from "./CVWorkspaceToolbar";
import JobTab from "./JobTab";
import DesignTab from "./DesignTab";
import OutlineTab from "./OutlineTab";
import LineToolbar, { type LineAction } from "./LineToolbar";
import PhotoToolbar from "./PhotoToolbar";
import { useLineRewrite } from "./useLineRewrite";
import { keywordCoverage, markWords, postingKeywords } from "./jobKeywords";
import { getAtPath, setAtPath, type CvFieldChange } from "@/lib/cvDiff";

const NO_CHANGES: CvFieldChange[] = [];
const NO_KEYWORDS: string[] = [];

/** A list item ("experience.0.highlights.2"): it can be deleted and gets a new bullet after it. */
const isBulletPath = (path: string) => /\.\d+$/.test(path);

/** How long a toolbar action waits for the page to send the line's text before it is dropped. */
const PENDING_ACTION_MS = 1000;

/** The CV saves this long after its last change. */
const AUTOSAVE_MS = 800;

/**
 * A line being edited reaches the store when the page reports its blur, a moment after a toolbar
 * click: wait for it (at most PENDING_ACTION_MS), so the save before Finalize or Favorite carries it.
 */
function openEditLanded(docId: string): Promise<void> {
  const editing = () => useDocumentEditingStore.getState().getInlineEditState(docId)?.isEditingMode === true;
  if (!editing()) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      unsubscribe();
      resolve();
    };
    const unsubscribe = useDocumentEditingStore.subscribe(() => {
      if (!editing()) done();
    });
    const timer = setTimeout(done, PENDING_ACTION_MS);
  });
}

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

const LINE_TOOLBAR = '[role="toolbar"][data-toolbar="line"]';
const PHOTO_TOOLBAR = '[role="toolbar"][data-toolbar="photo"]';
/** The photo framer of the Design tab: the group that holds the framed photo. */
const photoFramer = () => document.querySelector('[data-testid="photo-fill"]')?.closest<HTMLElement>('[role="group"]') ?? null;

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

/** The photo spot the photo toolbar is open over. */
interface PhotoSpot {
  /** Position of the photo in the canvas, in px. */
  top: number;
  left: number;
  height: number;
  /** The page holds the user's photo, not the placeholder. */
  hasPhoto: boolean;
  /** The page scrolled the photo out of the canvas. */
  offscreen?: boolean;
}

export interface CVWorkspaceProps {
  cvId: string;
}

/**
 * The CV workspace: the inspector (Job, Design, Outline) beside the A4 pages.
 * Click a line on the page to edit it in place. Curri's rewrites show inside
 * their lines with Accept and Undo; a CV Curri is writing fills in section
 * by section. The CV saves as it changes.
 */
const CVWorkspace: React.FC<CVWorkspaceProps> = ({ cvId }) => {
  const t = useTranslations("cv.cvWorkspace");
  const tContext = useTranslations("app.chatContext");
  // The latest words, for what a timer or the cleanup of an effect says.
  const tRef = useRef(t);
  tRef.current = t;
  const tabs = [
    { value: "job", label: t("tabs.job") },
    { value: "design", label: t("tabs.design") },
    { value: "outline", label: t("tabs.outline") },
  ];
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [tab, setTab] = useState("job");
  const [inspectorOpen, setInspectorOpen] = useRememberedOpen(INSPECTOR_OPEN_KEY);
  // Counts the pill's Adjust clicks: the Design tab opens its Photo group on each.
  const [photoRequest, setPhotoRequest] = useState(0);
  const [line, setLine] = useState<EditedLine | null>(null);
  // The line toolbar and the photo toolbar are never open together.
  const [photo, setPhoto] = useState<PhotoSpot | null>(null);
  // Counts the clicks on the photo: each one moves the focus back to the open pill.
  const [photoClicks, setPhotoClicks] = useState(0);
  // The CV is being finalized: the PDF is made from the photo as it is now, so the photo waits.
  const finalizingRef = useRef(false);
  // Finalize and Favorite move the CV's version on the server: the autosave waits until they end.
  const saveHeldRef = useRef(false);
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
  const cvDataRef = useRef(cvData);
  cvDataRef.current = cvData;
  const cvNameRef = useRef("");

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
      // The workspace is gone by the time this fails: the global snackbar says so.
      const pending = canSend()
        ? sendNow().catch(() =>
            useUiStore
              .getState()
              .showSnackbar(tRef.current("lastNotSaved", { name: cvNameRef.current }), "error")
          )
        : null;
      store.cleanupDocument(cvId);
      if (saved || pending) void Promise.resolve(pending).then(() => mutate(isCvListKey));
    };
  }, [cvId]);

  const cv = content ?? cvData ?? null;
  const cvName = cv?.cv_name || t("untitledCv");
  cvNameRef.current = cvName;
  const postingId = cv?.posting_id ?? null;
  const { item: posting } = usePostingDetail(postingId);

  const styles = useMemo(
    () => getEffectiveStyles(cv?.template?.style_variables, cv?.style_overrides),
    [cv?.template?.style_variables, cv?.style_overrides]
  );

  // ---- Saving ----

  const saveNow = useCallback(() => {
    if (saveHeldRef.current) return;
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
  // An error counts while the CV still has unsaved changes. While Curri writes the CV, the
  // toolbar says so instead (the CV saves when it finishes).
  const saveStatus: CvSaveStatus = conflict ? "conflict" : isSaving ? "saving" : saveError && isDirty ? "failed" : "saved";

  // Changed elsewhere: Reload puts the server's CV in place of this one's unsaved changes.
  // It fetches the CV itself: a failed refetch through SWR resolves with the cached copy, which
  // would replace the user's edits with stale data.
  const reloadCv = useCallback(async () => {
    let fresh: CvWithTemplate;
    try {
      fresh = (await swrFetcher(`/api/v1/cvs/${cvId}/view`)) as CvWithTemplate;
    } catch {
      showSnackbar(t("reloadFailed"), "error");
      return;
    }
    useDocumentEditingStore.getState().refreshDocument(cvId, fresh as unknown as DocumentData);
    await mutateCvData(fresh, { revalidate: false });
  }, [cvId, mutateCvData, showSnackbar, t]);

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
  const requirements = posting?.requirements;
  const keywords = useMemo(
    () => (requirements ? postingKeywords(requirements) : NO_KEYWORDS),
    [requirements]
  );
  // The toolbar counts the posting's keywords the CV's text holds.
  const coverage = useMemo(() => {
    const { matched, total } = keywordCoverage(keywords, content?.preview_content);
    return total ? { matched: matched.length, total } : null;
  }, [keywords, content?.preview_content]);
  // The page marks each option of a keyword with alternatives ("Kafka", "RabbitMQ").
  const pageKeywords = useMemo(() => (marksShown ? markWords(keywords) : NO_KEYWORDS), [marksShown, keywords]);

  // When the run that writes the CV ends, Curri is done writing it; when that run wrote content
  // to the CV and ended by itself (not stopped, not failed), the CV is ready to send. A run that
  // only asked a question leaves the CV as it was. Only that run's end counts: a run that has
  // not started yet, or another chat, leaves the CV as it is.
  // A write that lands after the run's end (a batch flushed late) still counts; a write by an
  // earlier run of the same chat doesn't.
  const [readyToSend, setReadyToSend] = useState(false);
  const writerRef = useRef<string | null>(null);
  const [ended, setEnded] = useState<{ run: string; done: boolean } | null>(null);
  const wroteRun = useCvSuggestionStore((state) => state.wrote[cvId]);
  useEffect(() => {
    if (writing) {
      writerRef.current = writingSessionId ?? null;
      return;
    }
    const writer = writerRef.current;
    if (!writer) return;
    writerRef.current = null;
    useCvSuggestionStore.getState().endRun(writer);
    setEnded({ run: runKey(writer), done: runOutcome(useChatStore.getState().sessions[writer]) === "done" });
  }, [writing, writingSessionId, cvId]);
  useEffect(() => {
    if (ended?.done && wroteRun === ended.run) setReadyToSend(true);
  }, [ended, wroteRun]);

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
        showSnackbar(t("undoBlocked"), "warning");
        return;
      }
      store.updateDocument(cvId, { preview_content: setAtPath(doc.preview_content ?? {}, path, change.before) });
    },
    [cvId, showSnackbar, t]
  );

  // Messages from the page the bridge does not pass on: READY (a new page
  // has no changes drawn yet), EDIT_TAB (Tab from the edited line reaches the
  // toolbar), Accept or Undo of a change, a click while Curri writes, and an edit ended by a change from outside.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = canvasRef.current?.querySelector("iframe");
      if (!frame || event.source !== frame.contentWindow) return;
      const { type, payload } = event.data ?? {};
      if (type === "READY") {
        syncIframe();
        sendSuggestions(pageSuggestions, !curriWritesHere);
        sendWriting(writing, pageKeywords);
      } else if (type === "PAGE_CLICK") {
        // A click anywhere on the page closes the photo toolbar (a click on the photo reopens it),
        // except while a photo change is on its way: the toolbar shows that progress.
        if (!usePhotoStore.getState().photoChanging) setPhoto(null);
      } else if (type === "EDIT_TAB") {
        canvasRef.current?.querySelector<HTMLElement>(`${LINE_TOOLBAR} button`)?.focus();
      } else if (type === "SUGGESTION_ACTION" && typeof payload?.path === "string") {
        if (payload.action === "undo") undoSuggestion(payload.path);
        else if (payload.action === "accept") useCvSuggestionStore.getState().resolve(cvId, payload.path);
      } else if (type === "EDIT_CANCEL" && payload?.reason === "content-changed") {
        // The bridge ends the edit; the page says it was a change from outside that dropped the typing.
        showSnackbar(t("lineChangedWhileEditing"), "info");
      } else if (type === "EDIT_BLOCKED") {
        showSnackbar(t("stillWriting"), "info");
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
    t,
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
      const { application, created } = await createApplication(request);
      // The posting was tracked already, with another CV or none: the application moves to this CV.
      if ((application.cv_metadata_id ?? null) !== cvId) {
        try {
          await updateApplication(application.id, { cv_id: cvId });
        } catch {
          void mutate(APPLICATIONS_KEY);
          showSnackbar(t("alreadyTrackedFailed"), "warning");
          return;
        }
      }
      setTracked(true);
      void mutate(APPLICATIONS_KEY);
      void mutate(isCvListKey);
      void mutateCvData();
      showSnackbar(
        created ? t("addedToApplications") : t("alreadyInApplications"),
        "success"
      );
      router.push(applicationsPath(cvId));
    } catch {
      showSnackbar(t("applyFailed"), "error");
    } finally {
      setApplying(false);
    }
  }, [cv, cvId, cvName, postingId, mutateCvData, router, showSnackbar, t]);

  // The toolbar follows its line when the page scrolls, and hides while the line is out of view.
  const lineId = line?.elementId;
  const photoOpen = photo !== null;
  // The frame has its own origin, so its window cannot be read from here: the page reports each scroll.
  useEffect(() => {
    if (!lineId && !photoOpen) return;
    const onMessage = (event: MessageEvent) => {
      const frame = canvasRef.current?.querySelector("iframe");
      if (!frame || event.source !== frame.contentWindow || event.data?.type !== "PAGE_SCROLL") return;
      const { dx, dy } = event.data.payload ?? {};
      if (typeof dx !== "number" || typeof dy !== "number") return;
      const canvasHeight = canvasRef.current?.clientHeight ?? 0;
      const follow = <T extends { top: number; left: number; height: number }>(current: T | null) => {
        if (!current) return current;
        const top = current.top - dy;
        return { ...current, top, left: current.left - dx, offscreen: top + current.height < 0 || top > canvasHeight };
      };
      setLine(follow);
      setPhoto(follow);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [lineId, photoOpen]);

  // ---- Line actions ----

  // A deleted list item moves the suggestions on the lines after it up, with their lines.
  const deleteLine = useCallback(
    (target: string) => {
      useDocumentEditingStore.getState().deleteElement(cvId, target);
      const match = target.match(/^(.*)\.(\d+)$/);
      if (match) useCvSuggestionStore.getState().shiftList(cvId, match[1], Number(match[2]), -1);
    },
    [cvId]
  );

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
        showSnackbar(added ? t("addedLine") : tContext("full", { max: MAX_CONTEXT_ITEMS }), added ? "success" : "warning");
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
        useCvSuggestionStore.getState().shiftList(cvId, match[1], index, 1);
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
      t,
      tContext,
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
        deleteLine(target);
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
    [line, cvId, setEditMode, syncIframe, sendTriggerSave, runLineAction, deleteLine]
  );

  // ---- Iframe events ----

  const handleElementClick = useCallback(
    (payload: ElementHoverPayload) => {
      if (!usePhotoStore.getState().photoChanging) setPhoto(null);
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

  const handlePhotoClick = useCallback((payload: PhotoClickPayload) => {
    if (finalizingRef.current) return;
    const canvas = canvasRef.current;
    const iframe = canvas?.querySelector("iframe");
    if (!canvas || !iframe) return;
    const canvasRect = canvas.getBoundingClientRect();
    const iframeRect = iframe.getBoundingClientRect();
    setLine(null);
    setPhoto({
      top: iframeRect.top - canvasRect.top + payload.bounds.y,
      left: iframeRect.left - canvasRect.left + payload.bounds.x,
      height: payload.bounds.height,
      hasPhoto: payload.hasPhoto,
    });
    setPhotoClicks((count) => count + 1);
  }, []);

  const handleEditSave = useCallback(
    (elementId: string, text: string, unchanged?: boolean) => {
      const store = useDocumentEditingStore.getState();
      const pending = pendingActionRef.current?.elementId === elementId ? pendingActionRef.current : null;
      pendingActionRef.current = null;
      setEditMode(elementId, false);

      // An emptied bullet goes away.
      if (isBulletPath(elementId) && !text.trim()) {
        store.cancelEdit(cvId);
        deleteLine(elementId);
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
    [cvId, setEditMode, runLineAction, deleteLine]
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
        deleteLine(elementId);
      }
    },
    [cvId, setEditMode, deleteLine]
  );

  // ---- Store wiring ----

  const cvIdRef = useRef(cvId);
  cvIdRef.current = cvId;

  // Favorite and Finalize change the CV on the server (and its version) without the editor:
  // the next autosave expects the new version, and the favorite flag reads right.
  const syncServerFields = useCallback(async () => {
    const fresh = await mutateCvData();
    if (fresh) useDocumentEditingStore.getState().syncServerFields(cvIdRef.current, fresh as unknown as DocumentData);
  }, [mutateCvData]);

  // The server answers 409 to a save that expects an old version, and Finalize moves it: the pending
  // changes are saved first, no autosave starts while the action runs, and what was typed meanwhile
  // is saved after it. A save that fails stops the action: the toolbar shows Not saved, with Retry.
  const withSaveFirst = useCallback(
    async (action: () => Promise<void>) => {
      saveHeldRef.current = true;
      await openEditLanded(cvIdRef.current);
      try {
        await useDocumentEditingStore.getState().saveDocument(cvIdRef.current, "cv", apiClientRef.current, true);
      } catch (error) {
        saveHeldRef.current = false;
        throw error;
      }
      try {
        await action();
      } finally {
        saveHeldRef.current = false;
        saveNow();
      }
    },
    [saveNow]
  );

  // A photo change moves a finalized CV on a photo template back to draft: the CV is read again
  // (so the toolbar offers Finalize and PDF), and the page renders again with the new photo.
  const { upload: uploadPhoto, remove: removePhoto } = usePhotoActions(cvId);
  const changePhoto = useCallback(
    async (change: () => Promise<string | null>) => {
      const failure = await change();
      if (failure) showSnackbar(failure, "error");
      else await syncServerFields();
    },
    [showSnackbar, syncServerFields]
  );
  const handlePhotoUpload = useCallback((file: File) => changePhoto(() => uploadPhoto(file)), [changePhoto, uploadPhoto]);
  const handlePhotoRemove = useCallback(() => changePhoto(() => removePhoto()), [changePhoto, removePhoto]);
  const closePhotoToolbar = useCallback(() => {
    // The pill held the focus: it goes back to the page it came from, not to the body.
    const held = canvasRef.current?.querySelector(PHOTO_TOOLBAR)?.contains(document.activeElement);
    setPhoto(null);
    if (held) canvasRef.current?.querySelector<HTMLElement>("iframe")?.focus();
  }, []);
  const handlePhotoAdjust = useCallback(() => {
    setPhoto(null);
    setTab("design");
    setInspectorOpen(true);
    setPhotoRequest((count) => count + 1);
  }, [setInspectorOpen]);
  // Adjust closes the pill that held the focus: it goes to the framer once the Design tab has it (the photo loads first).
  // The page's own frame does not count as the user's choice; any other focus stays.
  useEffect(() => {
    if (photoRequest === 0) return;
    const focusFramer = () => {
      const active = document.activeElement;
      if (active && active !== document.body && active.tagName !== "IFRAME") return true;
      const framer = photoFramer();
      framer?.focus({ preventScroll: true });
      return !!framer;
    };
    if (focusFramer()) return;
    const observer = new MutationObserver(() => {
      if (focusFramer()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const stop = setTimeout(() => observer.disconnect(), 3000);
    return () => {
      clearTimeout(stop);
      observer.disconnect();
    };
  }, [photoRequest]);

  const domainActions: CVPreviewDomainActions = useMemo(
    () => ({
      onFinalize: () =>
        withSaveFirst(async () => {
          // A photo template without a photo is asked for in the toolbar's confirm, not in a snackbar.
          finalizingRef.current = true;
          usePhotoStore.getState().setPhotoExporting(true);
          try {
            await finalizeCv(cvIdRef.current, { photoPrompt: true });
            await syncServerFields();
          } finally {
            finalizingRef.current = false;
            usePhotoStore.getState().setPhotoExporting(false);
          }
        }),
      onDownload: async () => downloadCv(cvIdRef.current),
      onDuplicate: async () => duplicateCv(cvIdRef.current),
      onArchive: async () => archiveCv(cvIdRef.current),
      onDelete: async () => deleteCv(cvIdRef.current),
      onToggleFavorite: () =>
        withSaveFirst(async () => {
          // The favorite state comes from the server's CV: the editor's copy only changes with a refresh.
          await toggleFavorite(cvIdRef.current, cvDataRef.current?.is_favorite ?? false);
          await syncServerFields();
        }),
      onSave: async () => saveNow(),
    }),
    [finalizeCv, downloadCv, duplicateCv, archiveCv, deleteCv, toggleFavorite, syncServerFields, saveNow, withSaveFirst]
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
    (updates: Partial<CvWithTemplate>, options?: { history: boolean }) =>
      useDocumentEditingStore.getState().updateDocument(cvId, updates, options),
    [cvId]
  );

  // A failed refetch keeps the CV in hand (SWR retries on its own): the error counts only when there is no CV.
  const error = cvData ? null : (cvError as Error | null);
  const editingLine = !!line && !!inlineEdit?.isEditingMode && inlineEdit.currentEditElement === line.elementId;

  // A selected line no longer in edit mode (after Tab) keeps the toolbar while the CV is as the line last saw it.
  // Any other change (undo, redo, reset, Curri) may have put another line at its path, so the toolbar closes.
  useEffect(() => {
    if (line && !editingLine && previewContent !== keptContentRef.current) setLine(null);
  }, [line, editingLine, previewContent]);

  // After a run that wrote the CV: Apply and track in the toolbar, until it is used or the CV is left.
  const readyForApplying = readyToSend && !writing && !!(postingId || cv?.company_name);

  // The workspace mounts at once, so the page's sheet is in its place while the CV loads; only a CV that
  // failed to load or does not exist replaces it.
  if (!isLoading && !cvData) {
    return (
      <CvSwrWrapper isLoading={false} error={error} cvData={cvData || null} onRetry={() => mutateCvData()}>
        {null}
      </CvSwrWrapper>
    );
  }

  return (
      <CVPreviewProvider config={storeConfig}>
        <WorkspaceLayout
          inspectorOpen={inspectorOpen}
          onInspectorOpenChange={setInspectorOpen}
          inspector={
            <Inspector
              tabs={tabs}
              value={tab}
              onChange={(next) => {
                // Coming back to Design later does not open the Photo group again.
                setPhotoRequest(0);
                setTab(next);
              }}
              label={t("inspector")}
            >
              {cv && tab === "job" && <JobTab cv={cv} />}
              {cv && tab === "design" && (
                <DesignTab
                  cv={cv}
                  onChange={updateCv}
                  onSave={() => saveDocument(false)}
                  photoRequest={photoRequest}
                  onPhotoChanged={syncServerFields}
                />
              )}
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
                writing={writing}
                applyAndTrack={
                  readyForApplying
                    ? { tracked: alreadyTracked, busy: applying, onApply: () => void applyAndTrack() }
                    : null
                }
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
            <Box
              ref={canvasRef}
              sx={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
            >
              <LivePreview
                content={content}
                styles={styles}
                styleRevision={styleRevision}
                previewType="cv"
                isLoading={isLoading || !content}
                error={error}
                cvData={cvData ?? undefined}
                onElementClick={handleElementClick}
                onPhotoClick={handlePhotoClick}
                onEditSave={handleEditSave}
                onEditCancel={handleEditCancel}
              />
              {photo && (
                <PhotoToolbar
                  top={photo.top}
                  left={photo.left}
                  cvId={cvId}
                  hasPhoto={photo.hasPhoto}
                  onUpload={handlePhotoUpload}
                  onRemove={handlePhotoRemove}
                  onAdjust={handlePhotoAdjust}
                  onClose={closePhotoToolbar}
                  offscreen={photo.offscreen}
                  focusRequest={photoClicks}
                />
              )}
              {line && !line.offscreen && (
                <LineToolbar
                  key={line.elementId}
                  top={line.top}
                  left={line.left}
                  isBullet={isBulletPath(line.elementId)}
                  canDeleteEntry={!!line.entryId}
                  onAction={handleLineAction}
                  rewriteDisabled={curriWritesHere}
                />
              )}
            </Box>
          </Box>
        </WorkspaceLayout>
      </CVPreviewProvider>
  );
};

export default CVWorkspace;
