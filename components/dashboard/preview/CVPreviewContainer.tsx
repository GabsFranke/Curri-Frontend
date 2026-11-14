"use client";

import { useTranslations } from "next-intl";
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Box, Typography, Alert, Button } from "@mui/material";
import { Error as ErrorIcon } from "@mui/icons-material";
import { StyleVariables, Template } from "@/types/style.types";
import { IframeRenderer } from "@/components/dashboard/preview/IframeRenderer";
import PagePlaceholder from "@/components/dashboard/preview/PagePlaceholder";
import type { PreviewContent } from "@/components/dashboard/preview/LivePreview";
import {
  useCVPreviewStore,
  useCVPreviewStoreInstance,
} from "@/store/cvPreview/CVPreviewProvider";
import * as selectors from "@/store/cvPreview/selectors";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { useComposedTemplate } from "@/hooks/useComposedTemplate";
import { listLengths, useRenderedHtml } from "@/hooks/useRenderedHtml";
import type { ElementClickCallback, PhotoClickCallback } from "@/hooks/useIframeBridge";
import { usePhotoStore } from "@/store/photoStore";
import { useScenePictures } from "@/hooks/useScenePictures";

/** How long styles must stay unchanged before the server renders a template with 3D that the browser cannot draw. */
const STYLE_SETTLE_MS = 400;

/** How long a frame may take to start its controller (its READY message) before the preview is called failed. */
const CONTROLLER_WAIT_MS = 15000;

export interface CVPreviewContainerProps {
  content: PreviewContent | null;
  styles: StyleVariables;
  styleRevision?: number;
  onContentChange?: (content: Partial<PreviewContent>) => void;
  onStyleChange?: (styles: Partial<StyleVariables>) => void;
  isLoading?: boolean;
  error?: Error | null;
  additionalCSS?: string;
  /** Iframe event handlers for inline editing */
  onElementHover?: (
    elementId: string,
    bounds: { x: number; y: number; width: number; height: number },
    viewport?: {
      width: number;
      height: number;
      scrollX: number;
      scrollY: number;
    },
    isDeletable?: boolean,
    deletableElementId?: string
  ) => void;
  onElementLeave?: () => void;
  onElementDoubleClick?: (elementId: string) => void;
  onElementClick?: ElementClickCallback;
  onPhotoClick?: PhotoClickCallback;
  onEditSave?: (elementId: string, content: string, unchanged?: boolean) => void;
  onEditCancel?: (elementId: string) => void;
}

export const CVPreviewContainer: React.FC<CVPreviewContainerProps> = ({
  content,
  styles,
  styleRevision,
  onContentChange,
  onStyleChange,
  isLoading = false,
  error = null,
  additionalCSS = "",
  onElementHover,
  onElementLeave,
  onElementDoubleClick,
  onElementClick,
  onPhotoClick,
  onEditSave,
  onEditCancel,
}) => {
  const t = useTranslations("cv.preview");
  // Local state for rendering
  // Errors the iframe reports; the server's render error comes from the hook
  const [iframeError, setIframeError] = useState<string | null>(null);
  const [isIframeReady, setIsIframeReady] = useState(false);
  const [currentTemplateId, setCurrentTemplateId] = useState<string | null>(
    null
  );
  // Moves when a frame is replaced by another template's. The first template does not count: the frame
  // mounted before the CV arrived keeps booting.
  const [frameEpoch, setFrameEpoch] = useState(0);
  // The frame's controller said READY, and how often the frame was mounted again for a
  // navigation or a retry. A frame whose controller never starts shows nothing.
  const [controllerSeen, setControllerSeen] = useState(false);
  const [controllerMissing, setControllerMissing] = useState(false);
  const [frameAttempt, setFrameAttempt] = useState(0);
  const frameLoads = useRef(0);

  // Get UI state from the CVPreviewStore using individual selectors
  const zoomLevel = useCVPreviewStore(selectors.selectZoom);
  const zoomFit = useCVPreviewStore(selectors.selectZoomFit);
  const currentPage = useCVPreviewStore(selectors.selectCurrentPage);
  const showPageBreaks = useCVPreviewStore(selectors.selectShowPageBreaks);
  const inlineEditMode = useCVPreviewStore(selectors.selectEnableInlineEdit);
  const storeInstance = useCVPreviewStoreInstance();
  const { setTotalPages, setError, setFitZoom } = storeInstance.getState();

  // Get template ID from CV content
  const templateId = useMemo(() => {
    if (!content) return null;
    const cvContent = content as CvWithTemplate;
    return cvContent.template?.id || null;
  }, [content]);

  // Fetch composed template using the new hook
  const {
    composedTemplate,
    error: composeFailure,
    mutate: reloadComposed,
  } = useComposedTemplate(templateId);
  // A failed refetch keeps the template in hand (SWR retries on its own): the error replaces the page
  // only when there is nothing to show.
  const compositionError = composedTemplate ? undefined : composeFailure;

  // The CV's data as the server renders it
  const previewData = useMemo(() => {
    if (!composedTemplate || !content) return {};
    const cv = content as CvWithTemplate;
    return {
      ...(cv.preview_content || {}),
      section_metadata: cv.section_metadata,
      section_visibility: cv.section_visibility,
      section_order: cv.section_order,
      cv_language: cv.language ?? null,
    };
  }, [composedTemplate, content]);

  // Detect template changes to update the key for iframe remount
  useEffect(() => {
    const templateId =
      (content as CvWithTemplate)?.template?.id ??
      (content as Template)?.id ??
      "";

    if (templateId && templateId !== currentTemplateId) {
      setCurrentTemplateId(templateId);
      if (currentTemplateId) {
        // Another template replaces the one shown: the iframe is remounted (the key moves) and starts over
        setFrameEpoch((epoch) => epoch + 1);
        setIsIframeReady(false);
        setControllerSeen(false);
        setControllerMissing(false);
        frameLoads.current = 0;
      }
    }
  }, [content, currentTemplateId]);

  // The server renders. The key is what the page shows, so every way of changing
  // it (an edit, a reorder, hiding a section, undo) renders once, and a style
  // change, which only needs CSS, never reaches the server. The 3D pictures of a template are
  // drawn by the browser from the style variables on every style change, so they never reach
  // the server either, and the render asks for none (`scenes: false`).
  // When the browser cannot draw them (no WebGL2, a scene error, or a backend that does not send
  // the scene), the server bakes them from the style variables: a style change then renders once,
  // 400 ms after the last one (a slider drag is one render).
  const styleJson = useMemo(() => JSON.stringify(styles), [styles]);
  const [settledStyleJson, setSettledStyleJson] = useState(styleJson);
  useEffect(() => {
    const timer = setTimeout(() => setSettledStyleJson(styleJson), STYLE_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [styleJson]);
  const hasScenes = Boolean(composedTemplate?.has_scenes);
  const { browserScenes, pictures: scenePictures } = useScenePictures(templateId, composedTemplate, styles);
  const serverScenes = hasScenes && !browserScenes;
  const previewContent = (content as CvWithTemplate | null)?.preview_content;
  const sectionMetadata = (content as CvWithTemplate | null)?.section_metadata;
  const sectionVisibility = (content as CvWithTemplate | null)?.section_visibility;
  const sectionOrder = (content as CvWithTemplate | null)?.section_order;
  const cvLanguage = (content as CvWithTemplate | null)?.language;
  const contentSignature = useMemo(
    () => JSON.stringify([previewContent, sectionMetadata, sectionVisibility, sectionOrder, cvLanguage]),
    [previewContent, sectionMetadata, sectionVisibility, sectionOrder, cvLanguage]
  );
  // The server puts the user's photo in the page, so a new photo renders it again.
  const photoRevision = usePhotoStore((state) => state.photoRevision);
  const {
    html: renderedHtml,
    error: serverError,
    renderedLists,
    retry,
  } = useRenderedHtml(
    composedTemplate ? templateId : null,
    previewData,
    `${composedTemplate?.html ?? ""}|${contentSignature}|${photoRevision}${serverScenes ? `|${settledStyleJson}` : ""}`,
    (content as CvWithTemplate | null)?.id,
    undefined,
    serverScenes ? styles : undefined,
    browserScenes ? false : undefined
  );
  const renderError =
    serverError ?? iframeError ?? (controllerMissing ? t("notLoaded") : null);

  // The paths in the page on screen count from the lists it was rendered from. While
  // the store's lists differ (a line deleted, a render not landed or failed), a click
  // would edit the line at that path in the store, which is another line.
  const pageIsBehind = useMemo(
    () => renderedLists !== listLengths(previewData),
    [renderedLists, previewData]
  );
  const pageIsBehindRef = useRef(pageIsBehind);
  pageIsBehindRef.current = pageIsBehind;
  const handleElementClick = useCallback<ElementClickCallback>(
    (payload) => {
      if (!pageIsBehindRef.current) onElementClick?.(payload);
    },
    [onElementClick]
  );

  // Every render starts clean: an iframe error belongs to the page it reported on
  useEffect(() => {
    setIframeError(null);
  }, [renderedHtml, serverError]);

  useEffect(() => {
    setError(renderError);
  }, [renderError, setError]);

  const handleIframeReady = useCallback(() => {
    setControllerSeen(true);
    setIsIframeReady(true);
  }, []);

  const handleError = useCallback(
    (errorMessage: string) => setIframeError(errorMessage),
    []
  );

  const handlePageCountChange = useCallback(
    (pages: number) => setTotalPages(pages),
    [setTotalPages]
  );

  const handleContentChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onContentChange) {
        onContentChange(changes);
      } else {
        console.error(
          "[CVPreviewContainer] No onContentChange handler available!"
        );
      }
    },
    [onContentChange]
  );

  const handleStyleChange = useCallback(
    (changes: Partial<Record<string, unknown>>) => {
      if (onStyleChange) onStyleChange(changes as Partial<StyleVariables>);
    },
    [onStyleChange]
  );

  const handleIframeReset = useCallback(() => {
    setIsIframeReady(false);
  }, []);

  const handleIframeLoad = useCallback(() => {
    // A srcdoc frame loads once. A second load means it navigated away (and the
    // controller with it), so it is mounted again from the document.
    frameLoads.current += 1;
    if (frameLoads.current > 1) {
      frameLoads.current = 0;
      setIsIframeReady(false);
      setControllerSeen(false);
      setFrameAttempt((attempt) => attempt + 1);
      return;
    }
    // Kept: the frame's READY can arrive before its load event, and the load resets readiness
    // (`onIframeReset`), so nothing would set it again.
    setTimeout(() => {
      setIsIframeReady(true);
    }, 100);
  }, []);

  const reloadFrame = useCallback(() => {
    frameLoads.current = 0;
    setControllerMissing(false);
    setFrameAttempt((attempt) => attempt + 1);
  }, []);

  // The frame mounts at once behind the sheet and the page fades in over it; after that a
  // re-render keeps the page on screen, so it never flashes and the caret stays while editing
  const showsError = Boolean(error || compositionError || renderError);
  const showsFrame = !showsError && (Boolean(content) || isLoading);

  // A new frame starts counting its loads again
  useEffect(() => {
    if (!showsFrame) {
      frameLoads.current = 0;
      setControllerSeen(false);
    }
  }, [showsFrame]);

  useEffect(() => {
    if (!showsFrame || controllerSeen) return;
    const timer = setTimeout(() => setControllerMissing(true), CONTROLLER_WAIT_MS);
    return () => clearTimeout(timer);
  }, [showsFrame, controllerSeen, currentTemplateId, frameAttempt]);

  // Show error state for any errors
  if (showsError) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
          height: "100%",
        }}
      >
        <ErrorIcon fontSize="large" sx={{ color: "error.main", mb: 2 }} />
        <Alert
          severity="error"
          sx={{ maxWidth: 600 }}
          action={
            <Button color="inherit" size="small" onClick={compositionError ? reloadComposed : controllerMissing && !serverError && !iframeError && !error ? reloadFrame : retry}>
              {t("tryAgain")}
            </Button>
          }
        >
          <Typography variant="h6" gutterBottom>
            {t("errorTitle")}
          </Typography>
          <Typography variant="body2">
            {error?.message ||
              compositionError?.message ||
              renderError ||
              t("unexpected")}
          </Typography>
        </Alert>
      </Box>
    );
  }

  if (!content && !isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          p: 3,
          textAlign: "center",
          height: "100%",
        }}
      >
        <Typography variant="h5" gutterBottom sx={{ color: "text.secondary" }}>
          {t("noCvTitle")}
        </Typography>
        <Typography variant="body1" sx={{ color: "text.secondary" }}>
          {t("noCvText")}
        </Typography>
      </Box>
    );
  }

  return (
    <IframeRenderer
      key={`${frameEpoch}:${frameAttempt}`} // Force remount when template changes or the frame navigated
      renderedHtml={renderedHtml}
      scenePictures={scenePictures}
      styles={styles}
      styleRevision={styleRevision}
      baseCSS={composedTemplate?.css ?? ""}
      additionalCSS={additionalCSS}
      zoomLevel={zoomLevel}
      currentPage={currentPage}
      showPageBreaks={showPageBreaks}
      enableInlineEdit={inlineEditMode}
      isTemplate={false}
      // The blank sheet only: the CV's thumbnail is too small to stretch to a page
      placeholder={<PagePlaceholder zoom={zoomFit ? null : zoomLevel} />}
      isIframeReady={isIframeReady}
      onIframeReady={handleIframeReady}
      onContentChange={handleContentChange}
      onStyleChange={handleStyleChange}
      onPageCountChange={handlePageCountChange}
      onError={handleError}
      onIframeReset={handleIframeReset}
      onIframeLoad={handleIframeLoad}
      onFitZoom={setFitZoom}
      onElementHover={onElementHover}
      onElementLeave={onElementLeave}
      onElementDoubleClick={onElementDoubleClick}
      onElementClick={handleElementClick}
      onPhotoClick={onPhotoClick}
      onEditSave={onEditSave}
      onEditCancel={onEditCancel}
    />
  );
};

export default CVPreviewContainer;
