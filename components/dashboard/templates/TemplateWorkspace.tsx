"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { mutate, preload } from "swr";
import cloneDeep from "lodash/cloneDeep";
import get from "lodash/get";
import isEqual from "lodash/isEqual";
import isPlainObject from "lodash/isPlainObject";
import set from "lodash/set";
import { useUser } from "@auth0/nextjs-auth0";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import EmptyState from "@/components/ui/EmptyState";
import Inspector from "@/components/ui/Inspector";
import WorkspaceLayout from "@/components/ui/patterns/WorkspaceLayout";
import LivePreview from "@/components/dashboard/preview/LivePreview";
import DesignTab from "@/components/dashboard/cv-workspace/DesignTab";
import TemplateCheckNote from "./TemplateCheckNote";
import { SHELL_PATHS } from "@/components/dashboard/shell/shellRoutes";
import { templateKey, useTemplateData } from "@/hooks/useTemplateData";
import { composedKey } from "@/hooks/useComposedTemplate";
import { swrFetcher } from "@/lib/swrFetchers";
import { rememberedTemplateImage } from "@/lib/templateImageMemo";
import { fadeIn } from "@/lib/motion";
import { revalidateTemplateLists } from "@/hooks/useTemplates";
import { useTemplateActions } from "@/hooks/useTemplateActions";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useUiStore } from "@/store/uiStore";
import { templateChatItem, useChatContextStore } from "@/store/chatContextStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { selectDocument } from "@/store/documentEditingStore/selectors";
import type { DocumentData } from "@/store/documentEditingStore/types";
import { TemplatePreviewProvider } from "@/store/templatePreview/TemplatePreviewProvider";
import type { StyleVariables, Template } from "@/types/style.types";
import TemplateInfoTab, { type TemplateDetails } from "./TemplateInfoTab";
import TemplateSampleTab from "./TemplateSampleTab";
import TemplateWorkspaceToolbar, { type SaveStatus } from "./TemplateWorkspaceToolbar";
import { isCurriTemplate, serverMessage, templatePath } from "./templateUtils";

const TABS = [
  { value: "design", label: "Design" },
  { value: "sample", label: "Sample" },
  { value: "info", label: "Info" },
];

/** How long after the last change the template saves. */
const SAVE_DELAY_MS = 800;

const SAVE_FAILED = "Could not save your change to the template. Try again.";

/** Updates the cached template (the toolbar, the breadcrumb, a later visit) without fetching it again. */
const patchCachedTemplate = (templateId: string, changes: Partial<Template>) =>
  mutate(templateKey(templateId), (current?: Template) => (current ? { ...current, ...changes } : current), {
    revalidate: false,
  });

/** The styles the editing store holds for the workspace now. */
const storedStyles = (docId: string) =>
  (useDocumentEditingStore.getState().getDocumentState(docId)?.current as Template | undefined)?.style_variables;

/** The paths of the values `edited` holds that `base` does not: what was changed or added. */
const changedPaths = (base: unknown, edited: unknown, path: string[] = []): string[][] => {
  if (isPlainObject(base) && isPlainObject(edited)) {
    const from = base as Record<string, unknown>;
    const to = edited as Record<string, unknown>;
    return Object.keys(to).flatMap((key) => changedPaths(from[key], to[key], [...path, key]));
  }
  return isEqual(base, edited) ? [] : [path];
};

const NO_STYLES = {} as StyleVariables;

export interface TemplateWorkspaceProps {
  templateId: string;
}

/**
 * The template workspace: the Design, Sample and Info tabs beside the
 * template's preview (Sample picks the made-up CV the preview shows).
 * Changes to the user's own template save shortly after each one,
 * one request at a time. A Curri template is shared, so the first change
 * makes the user's own copy and the workspace goes on with it in place
 * (same editor, history and zoom; the address becomes the copy's).
 */
const TemplateWorkspace: React.FC<TemplateWorkspaceProps> = ({ templateId }) => {
  const theme = useTheme();
  const router = useRouter();
  const { user, isLoading: userLoading } = useUser();
  const userId = user?.sub ?? null;
  const { showSnackbar } = useSnackbar();
  const { duplicateTemplate, updateTemplate } = useApiClient();
  const templateActions = useTemplateActions();

  // The editing store and the preview keep the id the workspace opened with;
  // after a Curri template's first change the template edited is the copy.
  const [docId] = useState(templateId);
  const [activeId, setActiveId] = useState(templateId);
  const [tab, setTab] = useState("design");
  // The Sample tab mounts the first time it is opened (it fetches the people's faces), then stays.
  const [sampleOpened, setSampleOpened] = useState(false);
  const openTab = (value: string) => {
    setTab(value);
    if (value === "sample") setSampleOpened(true);
  };
  const [copying, setCopying] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");

  // The template as saved (name, owner, details), and the styles being edited in the editing store.
  const { template, error } = useTemplateData(activeId);
  const doc = useDocumentEditingStore(selectDocument(docId)) as Template | null;
  // Moves when Curri replaces the template, so the Design tab takes its new fonts and ranges as its own.
  // Not when the workspace catches up with the server (below): the user's saved values are not "the template's own".
  const baselineRevision = useDocumentEditingStore((state) => state.documents.get(docId)?.baselineRevision ?? 0);
  const styleRevision = useDocumentEditingStore((state) => state.documents.get(docId)?.styleRevision ?? 0);
  const curri = template ? isCurriTemplate(template, userId) : false;
  // The workspace mounts at once; its controls and the Design tab wait for the template and the user.
  const ready = Boolean(template) && !userLoading;

  // Compose starts with the template request, not after it: by the time the preview mounts it has its answer.
  useEffect(() => {
    Promise.resolve(preload(composedKey(templateId), swrFetcher)).catch(() => undefined);
  }, [templateId]);
  const nameRef = useRef("Untitled template");
  nameRef.current = template?.name || "Untitled template";

  const mountedRef = useRef(false);
  /** Where the styles save: the user's own template, or the copy once made (null before that). */
  const targetRef = useRef<string | null>(null);
  /**
   * Styles not saved yet: waiting for the delay, the copy or a retry. Kept
   * here, not only in the editing store, which empties when the workspace closes.
   */
  const pendingRef = useRef<StyleVariables | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The tail of the save queue: one save at a time. Never rejects. */
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const savingRef = useRef(false);
  const copyingRef = useRef(false);
  /**
   * The styles as the server last had them for this editor (load, a refresh, our last save) and the latest the
   * user made. What differs between them is the user's change the server does not have yet.
   */
  const serverStylesRef = useRef<StyleVariables | null>(null);
  const editedStylesRef = useRef<StyleVariables | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // The user's own template saves to itself; a Curri template only once it is copied.
  useEffect(() => {
    if (template && !userLoading && !isCurriTemplate(template, userId)) targetRef.current = template.id;
  }, [template, userId, userLoading]);

  // Load the template into the editing store. When it changes elsewhere (the
  // chat, another tab), show the new one unless a change of ours is on its way.
  useEffect(() => {
    if (!template) return;
    const store = useDocumentEditingStore.getState();
    const state = store.getDocumentState(docId);
    if (!state) {
      store.initializeDocument(docId, template as unknown as DocumentData, "template");
      serverStylesRef.current = editedStylesRef.current = template.style_variables;
    } else if (
      !pendingRef.current &&
      !savingRef.current &&
      !copyingRef.current &&
      !isEqual((state.current as Template).style_variables, template.style_variables)
    ) {
      store.refreshDocument(docId, template as unknown as DocumentData);
      serverStylesRef.current = editedStylesRef.current = template.style_variables;
    }
  }, [docId, template]);

  // ---- Saving the styles ----

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  /** Queues the save of the pending styles; resolves once they are saved, rejects when the save fails. */
  const save = (keepalive = false): Promise<void> => {
    clearTimer();
    const task = queueRef.current.then(async () => {
      const styles = pendingRef.current;
      const id = targetRef.current;
      if (!styles || !id) return;
      pendingRef.current = null;
      savingRef.current = true;
      setSaveStatus("saving");
      try {
        if (keepalive) await updateTemplate(id, { style_variables: styles }, { keepalive });
        else await updateTemplate(id, { style_variables: styles });
        serverStylesRef.current = styles;
      } catch (saveError) {
        // Kept for the next change, Retry or the next flush, unless newer styles replaced them.
        if (!pendingRef.current) pendingRef.current = styles;
        setSaveStatus("failed");
        throw saveError;
      } finally {
        savingRef.current = false;
      }
      // Only the newest styles go into the cache; newer ones still waiting write it when they save.
      if (!pendingRef.current) {
        setSaveStatus("saved");
        void patchCachedTemplate(id, { style_variables: styles });
      }
      // The CV Design tab's template picker applies a template's styles from the lists.
      void revalidateTemplateLists();
    });
    queueRef.current = task.catch(() => undefined);
    return task;
  };
  // Timers, listeners and the copy call the latest one (the API client changes once the user loads).
  const saveRef = useRef(save);
  saveRef.current = save;

  const reportSaveFailure = () => {
    if (mountedRef.current) showSnackbar(SAVE_FAILED, "error");
  };

  const scheduleSave = () => {
    clearTimer();
    setSaveStatus("saving");
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      saveRef.current().catch(reportSaveFailure);
    }, SAVE_DELAY_MS);
  };

  // Changes still waiting are sent when the page is hidden or unloads (keepalive),
  // and when the workspace closes; then the template leaves the editing store.
  // While the copy is on its way nothing can be sent: the copy saves them itself.
  useEffect(() => {
    const sendNow = () => {
      if (pendingRef.current && targetRef.current) saveRef.current(true).catch(() => undefined);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") sendNow();
    };
    window.addEventListener("pagehide", sendNow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", sendNow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      // The workspace is gone by the time this fails: the global snackbar says so.
      if (pendingRef.current) {
        saveRef.current().catch(() =>
          useUiStore.getState().showSnackbar(`Your last changes to "${nameRef.current}" were not saved.`, "error")
        );
      }
      useDocumentEditingStore.getState().cleanupDocument(docId);
    };
  }, [docId]);

  /**
   * The first change to a Curri template: duplicate it, then save the changes
   * (all of them, made before or during the copy) on the copy and go on there.
   * Once the workspace has closed, the changes are still saved, quietly.
   */
  const makeCopy = async (source: Template) => {
    copyingRef.current = true;
    setCopying(true);
    setSaveStatus("saving");
    let copy: Template;
    try {
      const response = await duplicateTemplate(source.id, { name: `${source.name} (mine)` });
      copy = ((response as { data?: Template })?.data ?? response) as Template;
    } catch {
      copyingRef.current = false;
      setCopying(false);
      setSaveStatus("failed");
      if (mountedRef.current) showSnackbar("Could not make your copy of the template. Try again.", "error");
      return;
    }
    targetRef.current = copy.id;
    copyingRef.current = false;
    setCopying(false);
    // The copy opens with the changed styles; they stay pending until saved, so a failed save is retried.
    await mutate(
      templateKey(copy.id),
      { ...copy, style_variables: pendingRef.current ?? copy.style_variables },
      { revalidate: false }
    );
    void revalidateTemplateLists();
    if (mountedRef.current) {
      setActiveId(copy.id);
      // Not router.replace: the route is keyed by the id, so it would mount a fresh workspace.
      window.history.replaceState(null, "", templatePath(copy.id));
      // A chip for the template now stands for the copy.
      useChatContextStore.getState().replaceInContext(templateChatItem(source).id, templateChatItem(copy));
    }
    try {
      await saveRef.current();
      if (mountedRef.current) showSnackbar(`This is now your copy: "${copy.name}".`, "success");
    } catch {
      if (mountedRef.current) showSnackbar("Made your copy, but your change was not saved. Try again.", "error");
    }
  };

  /** The styles changed (a change, undo, redo or reset): save them shortly, or make the copy first. */
  const queueStyles = (styles: StyleVariables) => {
    pendingRef.current = styles;
    editedStylesRef.current = styles;
    if (targetRef.current) scheduleSave();
    else if (!copyingRef.current && template) void makeCopy(template);
  };

  const queueStylesRef = useRef(queueStyles);
  queueStylesRef.current = queueStyles;

  // Curri replaced the template (the editing store took the new version): a change of the user's still on its
  // way (waiting, in a save or in the copy) is put back over it, key by key, and saves with it. Only the keys
  // the user changed, so Curri's other changes stay; the same key is the user's, the later word.
  useEffect(() => {
    const store = useDocumentEditingStore.getState();
    const fresh = (store.getDocumentState(docId)?.current as Template | undefined)?.style_variables;
    if (!fresh) return;
    const server = serverStylesRef.current;
    const edited = editedStylesRef.current;
    serverStylesRef.current = editedStylesRef.current = fresh;
    const paths = server && edited ? changedPaths(server, edited) : [];
    if (paths.length === 0) return;
    const merged = cloneDeep(fresh);
    for (const path of paths) set(merged, path, get(edited, path));
    store.updateDocument(docId, { style_variables: merged }, { history: false });
    queueStylesRef.current(merged);
  }, [docId, baselineRevision]);

  const handleStylesChange = (styles: StyleVariables, options?: { history: boolean }) => {
    useDocumentEditingStore.getState().updateDocument(docId, { style_variables: styles }, options);
    queueStyles(styles);
  };

  /** Undo, redo or reset in the editing store; the styles it lands on save like any change. */
  const runHistory = (action: (id: string) => void) => {
    const before = storedStyles(docId);
    action(docId);
    const after = storedStyles(docId);
    if (!after || after === before) return;
    queueStyles(after);
  };

  const retrySave = () => {
    if (targetRef.current) saveRef.current().catch(reportSaveFailure);
    else if (template && pendingRef.current && !copyingRef.current) void makeCopy(template);
  };

  // ---- The name, the details and the menu ----

  const rename = async (name: string) => {
    const next = name.trim();
    if (!next) {
      showSnackbar("The name can't be empty.", "error");
      return false;
    }
    if (next === template?.name) return true;
    try {
      await updateTemplate(activeId, { name: next });
      await patchCachedTemplate(activeId, { name: next });
      void revalidateTemplateLists();
      return true;
    } catch (renameError) {
      showSnackbar(serverMessage(renameError) ?? "Could not rename the template. Try again.", "error");
      return false;
    }
  };

  /** The description or the style tags: shown at once, put back if the save fails. */
  const saveDetails = async (changes: TemplateDetails) => {
    const previous = Object.fromEntries(
      Object.keys(changes).map((key) => [key, template?.[key as keyof TemplateDetails]])
    ) as TemplateDetails;
    void patchCachedTemplate(activeId, changes);
    try {
      await updateTemplate(activeId, changes);
      void revalidateTemplateLists();
    } catch (detailsError) {
      void patchCachedTemplate(activeId, previous);
      showSnackbar(serverMessage(detailsError) ?? SAVE_FAILED, "error");
    }
  };

  // A change still waiting is saved first, so the duplicate has it.
  const duplicate = () => {
    saveRef.current().then(() => templateActions.duplicateTemplate(activeId).catch(() => undefined), reportSaveFailure);
  };

  const remove = () => {
    // A deleted template has nothing left to save; if the delete fails, the change saves after all.
    clearTimer();
    const held = pendingRef.current;
    pendingRef.current = null;
    if (held) setSaveStatus("idle");
    // After a save in flight, so it cannot land on the deleted template. The action reports its own failure.
    void queueRef.current.then(() =>
      templateActions.deleteTemplate(activeId).catch(() => {
        if (held && !pendingRef.current) queueStyles(held);
      })
    );
  };

  // The editing document keeps the id the workspace opened with. The page and the Sample tab show the
  // template in use, so after a Curri template's first change they follow the copy, not the source.
  const shown = useMemo(() => (doc ? { ...doc, id: activeId } : null), [doc, activeId]);

  // The canvas around the page follows the theme.
  const canvasCss = useMemo(() => `body{background:${theme.palette.background.default};}`, [theme]);

  if (error && !template) {
    return (
      <EmptyState
        icon={<DashboardOutlinedIcon />}
        title="Template not found"
        description="The template you're looking for doesn't exist or may have been deleted."
        action={{ label: "Back to templates", onClick: () => router.push(SHELL_PATHS.templates) }}
      />
    );
  }

  const note = template
    ? curri
      ? `${template.name} is a Curri template. Your first change makes your own copy.`
      : `Editing ${template.name}. Changes save as you go.`
    : "";

  return (
    <TemplatePreviewProvider config={{ storeId: `template-workspace-${docId}` }}>
      <WorkspaceLayout
        inspector={
          <Inspector tabs={TABS} value={tab} onChange={openTab} label="Template inspector">
            {/* The tabs show at once; their body fades in when the template is there. Both tabs stay
                mounted, so open groups and the variable search survive a switch. */}
            {template && ready && (
              <Box sx={[{ display: "flex", flexDirection: "column", gap: 2 }, fadeIn]}>
            <Box sx={{ display: tab === "design" ? "contents" : "none" }}>
              {doc?.style_variables && (
                <DesignTab
                  styles={doc.style_variables}
                  refreshKey={baselineRevision}
                  onStylesChange={handleStylesChange}
                  note={note}
                  notice={<TemplateCheckNote check={template.check} />}
                />
              )}
            </Box>
            <Box sx={{ display: tab === "sample" ? "contents" : "none" }}>
              {/* The id the preview renders, so the default person here is the one on the page. */}
              {sampleOpened && <TemplateSampleTab templateId={activeId} />}
            </Box>
            <Box sx={{ display: tab === "info" ? "contents" : "none" }}>
              <TemplateInfoTab template={template} curri={curri} onSave={(changes) => void saveDetails(changes)} />
            </Box>
              </Box>
            )}
          </Inspector>
        }
        toolbar={
          <TemplateWorkspaceToolbar
            template={ready ? template : null}
            curri={curri}
            historyId={docId}
            saveStatus={saveStatus}
            copying={copying}
            onRename={rename}
            onUndo={() => runHistory(useDocumentEditingStore.getState().undo)}
            onRedo={() => runHistory(useDocumentEditingStore.getState().redo)}
            onReset={() => runHistory(useDocumentEditingStore.getState().reset)}
            onRetry={retrySave}
            onDuplicate={duplicate}
            onDelete={remove}
          />
        }
      >
        <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: "70vh" }}>
          {/* Mounted at once: the page boots behind the sheet while the template loads. */}
          <LivePreview
            content={shown}
            styles={doc?.style_variables ?? NO_STYLES}
            styleRevision={styleRevision}
            previewType="template"
            isLoading={!doc}
            placeholderSrc={rememberedTemplateImage(activeId)}
            additionalCSS={canvasCss}
          />
        </Box>
      </WorkspaceLayout>
    </TemplatePreviewProvider>
  );
};

export default TemplateWorkspace;
