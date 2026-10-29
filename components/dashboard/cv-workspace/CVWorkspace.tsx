"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useActiveModel } from "@/hooks/useActiveModel";
import { useApiClient } from "@/hooks/useApiClient";
import { useIframeBridge, type ElementHoverPayload } from "@/hooks/useIframeBridge";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { selectDocument, selectInlineEditState } from "@/store/documentEditingStore/selectors";
import type { DocumentData } from "@/store/documentEditingStore/types";
import { CVPreviewProvider } from "@/store/cvPreview/CVPreviewProvider";
import type { CVPreviewDomainActions } from "@/store/cvPreview/types";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { useUiStore } from "@/store/uiStore";
import type { CVSectionVisibility } from "@/types/style.types";
import CVWorkspaceToolbar from "./CVWorkspaceToolbar";
import JobTab from "./JobTab";
import DesignTab from "./DesignTab";
import OutlineTab from "./OutlineTab";
import LineToolbar, { type LineAction } from "./LineToolbar";
import SuggestedChanges from "./SuggestedChanges";
import { getAtPath, setAtPath, type CvFieldChange } from "./cvDiff";

const TABS = [
  { value: "job", label: "Job" },
  { value: "design", label: "Design" },
  { value: "outline", label: "Outline" },
];

const NO_CHANGES: CvFieldChange[] = [];

/** A list item ("experience.0.highlights.2"): it can be deleted and gets a new bullet after it. */
const isBulletPath = (path: string) => /\.\d+$/.test(path);

interface EditedLine {
  elementId: string;
  /** Position of the line in the canvas, in px. */
  top: number;
  left: number;
  height: number;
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

  // The iframe is rendered deep inside LivePreview; the bridge sends to it.
  const canvasRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const { sendEditModeToggle, sendTriggerSave, sendHighlightPaths } = useIframeBridge(iframeRef, {});
  const syncIframe = useCallback(() => {
    iframeRef.current = canvasRef.current?.querySelector("iframe") ?? null;
  }, []);
  const setEditMode = useCallback(
    (elementId: string, enabled: boolean) => {
      syncIframe();
      sendEditModeToggle(elementId, enabled);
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

  const addLineToContext = useChatContextStore((state) => state.addLineToContext);
  const requestMessage = useChatContextStore((state) => state.requestMessage);
  const createSessionWithInitialAction = useChatSessionStore((state) => state.createSessionWithInitialAction);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const { modelGroup, fastModelId, qualityModelId } = useUserSettingsStore();
  const { updateCvContent } = useApiClient();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId);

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

  // The canvas around the pages follows the theme; Curri's changes are marked on the page.
  const canvasCss = useMemo(
    () =>
      `body{background:${theme.palette.background.default};}` +
      `.curri-changed{background:${theme.palette.primary.soft};box-shadow:inset 0 -1px 0 ${theme.palette.primary.line};}`,
    [theme]
  );
  useEffect(() => {
    syncIframe();
    sendHighlightPaths(suggestions.map((change) => change.path));
  }, [suggestions, contentRevision, styleRevision, syncIframe, sendHighlightPaths]);

  // ---- Line actions ----

  const runLineAction = useCallback(
    (action: LineAction, elementId: string, lineText: string) => {
      const store = useDocumentEditingStore.getState();
      if (action === "chat" || action === "rewrite") {
        addLineToContext({ cvId, cvName, lineText });
        setChatDrawerOpen(true);
        if (action === "chat") {
          showSnackbar("Added the line to the chat", "success");
          return;
        }
        const message = `Rewrite this line: "${lineText}"`;
        if (useChatSessionStore.getState().focusedSessionId) {
          requestMessage(message);
        } else {
          createSessionWithInitialAction({
            target_agent_id: "supervisor",
            user_message: message,
            model_group: modelGroup,
            provider: activeModel.provider || "openai",
            context: { type: "line", cvId, cvName, lineText },
          });
        }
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
        store.startEdit(cvId, newId, "");
        setEditMode(newId, true);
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
      requestMessage,
      createSessionWithInitialAction,
      modelGroup,
      activeModel.provider,
      setEditMode,
    ]
  );

  const handleLineAction = useCallback(
    (action: LineAction) => {
      if (!line) return;
      const { elementId } = line;
      const store = useDocumentEditingStore.getState();
      if (action === "delete") {
        setEditMode(elementId, false);
        store.cancelEdit(cvId);
        store.deleteElement(cvId, elementId);
        setLine(null);
        return;
      }
      const editing = store.getInlineEditState(cvId);
      if (editing?.isEditingMode && editing.currentEditElement === elementId) {
        // Save what was typed first; the action runs when the text arrives.
        pendingActionRef.current = action === "done" ? null : { action, elementId };
        syncIframe();
        sendTriggerSave(elementId);
      } else if (action !== "done") {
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
      useDocumentEditingStore.getState().startEdit(cvId, payload.elementId);
      setEditMode(payload.elementId, true);
      if (!canvas || !iframe) return;
      const canvasRect = canvas.getBoundingClientRect();
      const iframeRect = iframe.getBoundingClientRect();
      setLine({
        elementId: payload.elementId,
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
      const original = store.getInlineEditState(cvId)?.originalContent ?? null;
      const pending = pendingActionRef.current?.elementId === elementId ? pendingActionRef.current : null;
      pendingActionRef.current = null;
      setEditMode(elementId, false);

      // An emptied bullet goes away.
      if (isBulletPath(elementId) && !text.trim()) {
        store.cancelEdit(cvId);
        store.deleteElement(cvId, elementId);
        return;
      }
      store.saveEdit(cvId, elementId, text);
      // The user's own edit replaces Curri's suggestion for that line.
      if (original !== null && text.trim() !== original.trim()) {
        useCvSuggestionStore.getState().resolve(cvId, elementId);
      }
      if (pending) runLineAction(pending.action, elementId, text.trim());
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
      // A new bullet left empty goes away.
      if (isBulletPath(elementId) && !original.trim()) store.deleteElement(cvId, elementId);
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
      const restored = setAtPath(doc.preview_content ?? {}, path, change.before);
      store.updateDocument(cvId, { preview_content: restored });
      useCvSuggestionStore.getState().resolve(cvId, path);
      // Curri already saved its version on the server, so the old value is saved back directly.
      try {
        await updateCvContent(cvId, { preview_content: restored });
      } catch {
        showSnackbar("Could not save the undo. Use Save to try again.", "error");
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
  const lineVisible = !!line && !!inlineEdit?.isEditingMode && inlineEdit.currentEditElement === line.elementId;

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
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, height: "100%", minHeight: "70vh" }}>
            {suggestions.length > 0 && (
              <SuggestedChanges
                changes={suggestions}
                onAccept={(path) => useCvSuggestionStore.getState().resolve(cvId, path)}
                onUndo={undoSuggestion}
                onAcceptAll={() => useCvSuggestionStore.getState().clear(cvId)}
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
              {lineVisible && line && (
                <LineToolbar
                  top={line.top}
                  left={line.left}
                  isBullet={isBulletPath(line.elementId)}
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
