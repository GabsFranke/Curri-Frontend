"use client";

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import { useTheme } from "@mui/material/styles";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import EmptyState from "@/components/ui/EmptyState";
import Inspector from "@/components/ui/Inspector";
import WorkspaceLayout from "@/components/ui/patterns/WorkspaceLayout";
import LivePreview from "@/components/dashboard/preview/LivePreview";
import DesignTab from "@/components/dashboard/cv-workspace/DesignTab";
import { useTemplateData } from "@/hooks/useTemplateData";
import { useTemplateActions } from "@/hooks/useTemplateActions";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { selectDocument } from "@/store/documentEditingStore/selectors";
import type { DocumentData } from "@/store/documentEditingStore/types";
import { TemplatePreviewProvider } from "@/store/templatePreview/TemplatePreviewProvider";
import type { StyleVariables, Template } from "@/types/style.types";
import TemplateWorkspaceToolbar from "./TemplateWorkspaceToolbar";
import { TEMPLATES_PATH, isCurriTemplate, templatePath } from "./TemplateCard";

const TABS = [{ value: "design", label: "Design" }];

/** How long after the last change the template saves. */
const SAVE_DELAY_MS = 800;

const templateKey = (templateId: string) => `/api/v1/templates/${templateId}`;

/** Refreshes the template lists (the gallery, the CV Design tab's picker) without emptying them first. */
const revalidateTemplateLists = () => mutate((key) => typeof key === "string" && key.startsWith("/api/v1/templates?"));

/** Updates the cached template (the toolbar, the breadcrumb, a later visit) without fetching it again. */
const patchCachedTemplate = (templateId: string, changes: Partial<Template>) =>
  mutate(templateKey(templateId), (current?: Template) => (current ? { ...current, ...changes } : current), {
    revalidate: false,
  });

/** The server's reason for a failed request, when it gave one. */
const serverMessage = (error: unknown) => {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  return typeof message === "string" ? message : null;
};

export interface TemplateWorkspaceProps {
  templateId: string;
}

/**
 * The template workspace: the Design tab beside the template's preview. The
 * user's own templates save shortly after each change. A Curri template is
 * shared, so the first change makes the user's own copy, opens it and goes on
 * there.
 */
const TemplateWorkspace: React.FC<TemplateWorkspaceProps> = ({ templateId }) => {
  const theme = useTheme();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { duplicateTemplate, updateTemplate } = useApiClient();
  const templateActions = useTemplateActions();

  // The template as saved (name, owner), and the copy being edited (styles) in the editing store.
  const { template, error } = useTemplateData(templateId);
  const doc = useDocumentEditingStore(selectDocument(templateId)) as Template | null;
  const styleRevision = useDocumentEditingStore((state) => state.documents.get(templateId)?.styleRevision ?? 0);

  // Load the template into the editing store once fetched.
  useEffect(() => {
    const store = useDocumentEditingStore.getState();
    if (template && !store.getDocumentState(templateId)) {
      store.initializeDocument(templateId, template as unknown as DocumentData, "template");
    }
  }, [templateId, template]);

  // ---- Saving the user's own template ----

  const pendingStylesRef = useRef<StyleVariables | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const saveStyles = useCallback(async () => {
    saveTimerRef.current = null;
    const styles = pendingStylesRef.current;
    pendingStylesRef.current = null;
    if (!styles) return;
    try {
      await updateTemplate(templateId, { style_variables: styles });
      void patchCachedTemplate(templateId, { style_variables: styles });
    } catch {
      showSnackbar("Could not save your change to the template. Try again.", "error");
    }
  }, [templateId, updateTemplate, showSnackbar]);

  // On leave, a change still waiting is saved, then the template leaves the editing store.
  const saveStylesRef = useRef(saveStyles);
  saveStylesRef.current = saveStyles;
  useEffect(() => {
    const timers = saveTimerRef;
    return () => {
      if (timers.current) {
        clearTimeout(timers.current);
        void saveStylesRef.current();
      }
      useDocumentEditingStore.getState().cleanupDocument(templateId);
    };
  }, [templateId]);

  // ---- The first change to a Curri template makes the user's copy ----

  const copyingRef = useRef(false);
  const currentStyles = () =>
    (useDocumentEditingStore.getState().getDocumentState(templateId)?.current as Template | undefined)?.style_variables;

  const makeCopy = async (source: Template) => {
    copyingRef.current = true;
    let copy: Template | null = null;
    try {
      const response = await duplicateTemplate(source.id, { name: `${source.name} (mine)` });
      copy = ((response as { data?: Template })?.data ?? response) as Template;
      // Changes made while the copy was on its way go with it.
      let styles: StyleVariables | undefined;
      do {
        styles = currentStyles();
        await updateTemplate(copy.id, { style_variables: styles });
      } while (currentStyles() !== styles);
      await mutate(templateKey(copy.id), { ...copy, style_variables: styles }, { revalidate: false });
      showSnackbar(`This is now your copy: "${copy.name}".`, "success");
    } catch {
      showSnackbar(
        copy
          ? "Made your copy, but your change was not saved. Try again."
          : "Could not make your copy of the template. Try again.",
        "error"
      );
    }
    if (!copy) {
      copyingRef.current = false;
      return;
    }
    void revalidateTemplateLists();
    router.replace(templatePath(copy.id));
  };

  const handleStylesChange = (styles: StyleVariables) => {
    if (!template) return;
    useDocumentEditingStore.getState().updateDocument(templateId, { style_variables: styles });
    if (isCurriTemplate(template)) {
      if (!copyingRef.current) void makeCopy(template);
      return;
    }
    pendingStylesRef.current = styles;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => void saveStyles(), SAVE_DELAY_MS);
  };

  // ---- The toolbar's actions ----

  const rename = async (name: string) => {
    const next = name.trim();
    if (!next) return false;
    if (next === template?.name) return true;
    try {
      await updateTemplate(templateId, { name: next });
      await patchCachedTemplate(templateId, { name: next });
      void revalidateTemplateLists();
      return true;
    } catch (renameError) {
      showSnackbar(serverMessage(renameError) ?? "Could not rename the template. Try again.", "error");
      return false;
    }
  };

  const remove = () => {
    if (!template) return;
    // A deleted template has nothing left to save.
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    pendingStylesRef.current = null;
    // The action reports its own failure.
    templateActions.deleteTemplate(templateId, template).catch(() => undefined);
  };

  // The canvas around the page follows the theme.
  const canvasCss = useMemo(() => `body{background:${theme.palette.background.default};}`, [theme]);

  if (!template) {
    return error ? (
      <EmptyState
        icon={<DashboardOutlinedIcon />}
        title="Template not found"
        description="The template you're looking for doesn't exist or may have been deleted."
        action={{ label: "Back to templates", onClick: () => router.push(TEMPLATES_PATH) }}
      />
    ) : (
      <Box sx={{ p: 2 }}>
        <Skeleton variant="rectangular" height="70vh" />
      </Box>
    );
  }

  const note = isCurriTemplate(template)
    ? `${template.name} is a Curri template. Your first change makes your own copy.`
    : `Editing ${template.name}. Changes save as you go.`;

  return (
    <TemplatePreviewProvider config={{ storeId: `template-workspace-${templateId}` }}>
      <WorkspaceLayout
        inspector={
          <Inspector tabs={TABS} value="design" onChange={() => undefined} label="Template inspector">
            {doc?.style_variables && (
              <DesignTab styles={doc.style_variables} onStylesChange={handleStylesChange} note={note} />
            )}
          </Inspector>
        }
        toolbar={
          <TemplateWorkspaceToolbar
            template={template}
            onRename={rename}
            onDuplicate={() => void templateActions.duplicateTemplate(templateId).catch(() => undefined)}
            onDelete={remove}
          />
        }
      >
        <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: "70vh" }}>
          {doc ? (
            <LivePreview
              content={doc}
              styles={doc.style_variables}
              styleRevision={styleRevision}
              previewType="template"
              additionalCSS={canvasCss}
            />
          ) : (
            <Skeleton variant="rectangular" height="100%" />
          )}
        </Box>
      </WorkspaceLayout>
    </TemplatePreviewProvider>
  );
};

export default TemplateWorkspace;
