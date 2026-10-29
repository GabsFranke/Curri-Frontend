"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import isEqual from "lodash/isEqual";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import Inspector from "@/components/ui/Inspector";
import WorkspaceLayout from "@/components/ui/patterns/WorkspaceLayout";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import LivePreview from "@/components/dashboard/preview/LivePreview";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { useCvData } from "@/hooks/useCvData";
import { useCvActions } from "@/hooks/useCvActions";
import { useEditingData } from "@/hooks/useEditingData";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useAskCurri } from "@/hooks/useAskCurri";
import { useCurriRunStatus } from "@/hooks/useCurriRunStatus";
import { useApiClient } from "@/hooks/useApiClient";
import { useIframeBridge, type ElementHoverPayload } from "@/hooks/useIframeBridge";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { selectDocument, selectInlineEditState } from "@/store/documentEditingStore/selectors";
import type { DocumentData } from "@/store/documentEditingStore/types";
import { CVPreviewProvider } from "@/store/cvPreview/CVPreviewProvider";
import type { CVPreviewDomainActions } from "@/store/cvPreview/types";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { useChatContextStore } from "@/store/chatContextStore";
import { useUiStore } from "@/store/uiStore";
import type { CVSectionVisibility } from "@/types/style.types";
import CVWorkspaceToolbar from "./CVWorkspaceToolbar";
import JobTab from "./JobTab";
import DesignTab from "./DesignTab";
import OutlineTab from "./OutlineTab";
import LineToolbar, { type LineAction } from "./LineToolbar";
import SuggestedChanges from "./SuggestedChanges";
import { getAtPath, setAtPath, type CvFieldChange } from "@/lib/cvDiff";

const TABS = [
  { value: "job", label: "Job" },
  { value: "design", label: "Design" },
  { value: "outline", label: "Outline" },
];

const NO_CHANGES: CvFieldChange[] = [];

/** A list item ("experience.0.highlights.2"): it can be deleted and gets a new bullet after it. */
const isBulletPath = (path: string) => /\.\d+$/.test(path);

/** How long a toolbar action waits for the page to send the line's text before it is dropped. */
const PENDING_ACTION_MS = 1000;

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

/**
 * The CV workspace: the inspector (Job, Design, Outline) beside the A4 pages.
 * Click a line on the page to edit it in place; Curri's edits show as
 * suggested changes above the pages.
 */
const CVWorkspace: React.FC<CVWorkspaceProps> = ({ cvId }) => {
  const theme = useTheme();
  const { showSnackbar } = useSnackbar();
  const [tab, setTab] = useState("job");
  const [line, setLine] = useState<EditedLine | null>(null);
  const pendingActionRef = useRef<{ action: LineAction; elementId: string } | null>(null);
  // The CV content as the selected line last saw it (its click, new bullet or save):
  // the toolbar stays until the CV changes otherwise.
  const keptContentRef = useRef<unknown>(null);

  // The iframe is rendered deep inside LivePreview; the bridge sends to it.
  const canvasRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const { sendEditModeToggle, sendTriggerSave, sendHighlightPaths } = useIframeBridge(iframeRef, {});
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
  const { isDirty, error: editingError, saveDocument, styleRevision, contentRevision } = useEditingData({
    documentId: cvId,
    documentType: "cv",
  });
  const content = useDocumentEditingStore(selectDocument(cvId)) as CvWithTemplate | null;
  const inlineEdit = useDocumentEditingStore(selectInlineEditState(cvId));
  const suggestions = useCvSuggestionStore((state) => state.byCv[cvId]) ?? NO_CHANGES;
  const { isRunning: curriRunning } = useCurriRunStatus();

  const addLineToContext = useChatContextStore((state) => state.addLineToContext);
  const askCurri = useAskCurri();
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const { updateCvContent } = useApiClient();

  // Load the CV into the editing store once fetched; drop it on leave.
  useEffect(() => {
    const store = useDocumentEditingStore.getState();
    if (cvData && !store.getDocumentState(cvId)) {
      store.initializeDocument(cvId, cvData as unknown as DocumentData, "cv");
    }
  }, [cvId, cvData]);
  useEffect(() => () => useDocumentEditingStore.getState().cleanupDocument(cvId), [cvId]);

  const cv = content ?? cvData ?? null;
  const cvName = cv?.cv_name || "Untitled CV";

  const styles = useMemo(
    () => getEffectiveStyles(cv?.template?.style_variables, cv?.style_overrides),
    [cv?.template?.style_variables, cv?.style_overrides]
  );

  // The canvas around the pages follows the theme; Curri's changes are marked on the paper.
  const canvasCss = useMemo(
    () => `body{background:${theme.palette.background.default};}.curri-changed{background:${theme.tokens.paper.mark};}`,
    [theme]
  );
  useEffect(() => {
    syncIframe();
    sendHighlightPaths(suggestions.map((change) => change.path));
  }, [suggestions, contentRevision, styleRevision, syncIframe, sendHighlightPaths]);

  // A suggestion holds while the CV still has Curri's value at its path:
  // edits, added or deleted bullets, undo, redo, reset and newer agent
  // updates drop the ones they replace.
  const previewContent = content?.preview_content;
  useEffect(() => {
    if (previewContent) useCvSuggestionStore.getState().prune(cvId, previewContent);
  }, [cvId, previewContent]);

  // Messages from the page the bridge does not pass on: READY (a new page
  // has no marks yet) and EDIT_TAB (Tab from the edited line reaches the toolbar).
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = canvasRef.current?.querySelector("iframe");
      if (event.origin !== window.origin || !frame || event.source !== frame.contentWindow) return;
      if (event.data?.type === "READY") {
        syncIframe();
        sendHighlightPaths((useCvSuggestionStore.getState().byCv[cvId] ?? []).map((change) => change.path));
      } else if (event.data?.type === "EDIT_TAB") {
        canvasRef.current?.querySelector<HTMLElement>(`${LINE_TOOLBAR} button`)?.focus();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [cvId, syncIframe, sendHighlightPaths]);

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
    (action: LineAction, elementId: string, lineText: string) => {
      const store = useDocumentEditingStore.getState();
      if (action === "done") {
        setLine(null);
        return;
      }
      if (action === "chat" || action === "rewrite") {
        // The line goes to the chat; the toolbar's work is done.
        setLine(null);
        addLineToContext({ cvId, cvName, lineText });
        setChatDrawerOpen(true);
        if (action === "chat") {
          showSnackbar("Added the line to the chat", "success");
          return;
        }
        askCurri(`Rewrite this line: "${lineText}"`, { type: "line", cvId, cvName, lineText });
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
      askCurri,
      setEditMode,
    ]
  );

  const handleLineAction = useCallback(
    (action: LineAction) => {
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
        const pending = { action, elementId };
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
        runLineAction(action, elementId, String(getAtPath(doc?.preview_content, elementId) ?? ""));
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
    [cvId, setEditMode]
  );

  const handleEditSave = useCallback(
    (elementId: string, text: string) => {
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
      store.saveEdit(cvId, elementId, text);
      keptContentRef.current = (store.getDocumentState(cvId)?.current as CvWithTemplate | undefined)?.preview_content;
      if (pending) runLineAction(pending.action, elementId, text.trim());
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

  // ---- Suggested changes ----

  const undoSuggestion = useCallback(
    async (path: string) => {
      const change = suggestions.find((item) => item.path === path);
      const store = useDocumentEditingStore.getState();
      const doc = store.getDocumentState(cvId)?.current as CvWithTemplate | undefined;
      if (!change || !doc) return;
      // The CV changed there since Curri's edit: putting the old value back would overwrite that.
      if (!isEqual(getAtPath(doc.preview_content, path), change.after)) {
        useCvSuggestionStore.getState().resolve(cvId, path);
        showSnackbar("That part of the CV changed since Curri's edit, so it can't be undone.", "warning");
        return;
      }
      const restored = setAtPath(doc.preview_content ?? {}, path, change.before);
      store.updateDocument(cvId, { preview_content: restored });
      useCvSuggestionStore.getState().resolve(cvId, path);
      // Curri already saved its version on the server, so the old value is saved back directly.
      try {
        await updateCvContent(cvId, { preview_content: restored });
      } catch {
        // Back to Curri's version (what the server has) with its suggestion, so Undo can be tried again.
        const latest = store.getDocumentState(cvId)?.current as CvWithTemplate | undefined;
        if (latest && isEqual(getAtPath(latest.preview_content, path), change.before)) {
          store.updateDocument(cvId, { preview_content: setAtPath(latest.preview_content ?? {}, path, change.after) });
          useCvSuggestionStore.setState((state) => ({
            byCv: { ...state.byCv, [cvId]: [...(state.byCv[cvId] ?? []), change] },
          }));
        }
        showSnackbar("Could not save the undo. Try again.", "error");
      }
    },
    [suggestions, cvId, updateCvContent, showSnackbar]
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
      onSave: async () => {
        if (!isDirty) return;
        try {
          await saveDocument(true);
          showSnackbar("CV saved", "success");
          mutateCvData();
        } catch {
          showSnackbar("Failed to save CV", "error");
        }
      },
    }),
    [
      finalizeCv,
      downloadCv,
      duplicateCv,
      archiveCv,
      deleteCv,
      toggleFavorite,
      content?.is_favorite,
      isDirty,
      saveDocument,
      showSnackbar,
      mutateCvData,
    ]
  );

  const storeConfig = useMemo(
    () => ({
      domainActions,
      storeId: `cv-workspace-${cvId}`,
      initialShowToolbar: true,
      initialShowPageBreaks: false,
      // Every line on the page is editable with a click.
      initialEnableInlineEdit: true,
    }),
    [domainActions, cvId]
  );

  const updateCv = useCallback(
    (updates: Partial<CvWithTemplate>) => useDocumentEditingStore.getState().updateDocument(cvId, updates),
    [cvId]
  );

  const error = (cvError || editingError) as Error | null;
  const editingLine = !!line && !!inlineEdit?.isEditingMode && inlineEdit.currentEditElement === line.elementId;

  // A selected line no longer in edit mode (after Tab) keeps the toolbar while the CV is as the line last saw it.
  // Any other change (undo, redo, reset, Curri) may have put another line at its path, so the toolbar closes.
  useEffect(() => {
    if (line && !editingLine && previewContent !== keptContentRef.current) setLine(null);
  }, [line, editingLine, previewContent]);

  return (
    <CvSwrWrapper isLoading={isLoading} error={error} cvData={cvData || null} onRetry={() => mutateCvData()}>
      <CVPreviewProvider config={storeConfig}>
        <WorkspaceLayout
          inspector={
            <Inspector tabs={TABS} value={tab} onChange={setTab} label="CV inspector">
              {cv && tab === "job" && <JobTab cv={cv} />}
              {cv && tab === "design" && <DesignTab cv={cv} onChange={updateCv} onSave={() => saveDocument(false)} />}
              {cv && tab === "outline" && (
                <OutlineTab
                  visibility={cv.section_visibility}
                  content={cv.preview_content}
                  onChange={(visibility: CVSectionVisibility) => updateCv({ section_visibility: visibility })}
                />
              )}
            </Inspector>
          }
          toolbar={cvData ? <CVWorkspaceToolbar cvData={cvData} onEditModeCancel={(id) => setEditMode(id, false)} /> : null}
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
            {suggestions.length > 0 && (
              <SuggestedChanges
                changes={suggestions}
                onAccept={(path) => useCvSuggestionStore.getState().resolve(cvId, path)}
                onUndo={undoSuggestion}
                onAcceptAll={() => useCvSuggestionStore.getState().clear(cvId)}
                // Undo saves the whole CV, so it waits until Curri stops writing to it.
                undoDisabledReason={curriRunning ? "Undo is available when Curri finishes" : undefined}
              />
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
                additionalCSS={canvasCss}
                isLoading={isLoading}
                error={error}
                cvData={cvData ?? undefined}
                onSave={domainActions.onSave}
                isDirty={isDirty}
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
