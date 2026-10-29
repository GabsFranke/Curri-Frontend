/**
 * CV Preview Store Types
 *
 * This file defines the complete contract for the CV Preview action store.
 * The store manages UI state and actions for the preview components,
 * while domain data (cvData, content, styles) remains as props.
 */

import { StyleVariables } from "@/types/style.types";
import { PreviewContent } from "@/components/dashboard/preview/TemplateRenderer";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

/** The page's scale: 1 is A4 at its real size, from MIN_ZOOM to MAX_ZOOM. */
export type ZoomLevel = number;

/**
 * Core state managed by the store
 */
export interface CVPreviewState {
  // Zoom and viewport
  /** The scale the page shows at. */
  zoom: ZoomLevel;
  /** The page follows the canvas width (the default); zooming in or out ends it, Reset zoom brings it back. */
  zoomFit: boolean;
  /** The scale that fits the page to the canvas width, as the page last measured it. */
  fitZoom: ZoomLevel;
  readonly minZoom: ZoomLevel;
  readonly maxZoom: ZoomLevel;

  // Page navigation
  currentPage: number;
  totalPages: number;

  // UI toggles
  showToolbar: boolean;
  showPageBreaks: boolean;
  enableInlineEdit: boolean;

  // Action states
  isFinalizing: boolean;
  isPerformingAction: boolean;
  isSaving: boolean;

  // Error handling
  error: string | null;
}

/**
 * Derived state (computed via selectors, not stored)
 */
export interface CVPreviewDerived {
  canZoomIn: boolean;
  canZoomOut: boolean;
  canPrevPage: boolean;
  canNextPage: boolean;
  zoomPercent: number;
}

/**
 * Domain action callbacks that will be injected into the store
 * These handle business logic and API calls
 */
export interface CVPreviewDomainActions {
  onFinalize: () => Promise<void>;
  onDownload: () => Promise<void>;
  onToggleFavorite: () => Promise<void>;
  onDuplicate: () => Promise<void>;
  onArchive: () => Promise<void>;
  onDelete: () => Promise<void>;
  onSave: () => Promise<void>;
}

/**
 * UI actions managed by the store
 */
export interface CVPreviewActions {
  // Zoom controls
  setZoom: (zoom: ZoomLevel) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  /** Back to fitting the canvas width. */
  resetZoom: () => void;
  /** The page measured the scale that fits the canvas width. */
  setFitZoom: (zoom: ZoomLevel) => void;

  // Page controls
  setCurrentPage: (page: number) => void;
  setTotalPages: (pages: number) => void;
  nextPage: () => void;
  prevPage: () => void;

  // UI toggles
  setShowToolbar: (show: boolean) => void;
  setShowPageBreaks: (show: boolean) => void;
  setEnableInlineEdit: (enable: boolean) => void;
  togglePageBreaks: () => void;
  toggleInlineEdit: () => void;

  // Action state management
  setFinalizing: (finalizing: boolean) => void;
  setPerformingAction: (performing: boolean) => void;
  setSaving: (saving: boolean) => void;

  // Error handling
  setError: (error: string | null) => void;
  clearError: () => void;

  // Domain actions (injected from a hook)
  finalize: () => Promise<void>;
  download: () => Promise<void>;
  toggleFavorite: () => Promise<void>;
  duplicate: () => Promise<void>;
  archive: () => Promise<void>;
  delete: () => Promise<void>;
  save: () => Promise<void>;
}

/**
 * Complete store interface
 */
export interface CVPreviewStore extends CVPreviewState, CVPreviewActions {}

/**
 * Store initialization configuration
 */
export interface CVPreviewStoreConfig {
  // Initial state overrides
  initialZoom?: ZoomLevel;
  initialPage?: number;
  initialShowToolbar?: boolean;
  initialShowPageBreaks?: boolean;
  initialEnableInlineEdit?: boolean;

  // Domain action injection
  domainActions: CVPreviewDomainActions;

  // Store instance identifier for devtools
  storeId?: string;
}

/**
 * Props that remain as direct prop passing (domain data)
 */
export interface CVPreviewDomainProps {
  cvData: CvWithTemplate | null;
  content: PreviewContent; // PreviewContent from LivePreview
  styles: StyleVariables;
  styleRevision?: number;
  isTemplate?: boolean;
  onContentChange?: (content: Partial<PreviewContent>) => void;
  isLoading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
}

/**
 * Selector return types for optimized subscriptions
 */
export interface ZoomSelectors {
  zoom: ZoomLevel;
  canZoomIn: boolean;
  canZoomOut: boolean;
  zoomPercent: number;
}

export interface PageSelectors {
  currentPage: number;
  totalPages: number;
  canPrevPage: boolean;
  canNextPage: boolean;
}

export interface UIToggleSelectors {
  showToolbar: boolean;
  showPageBreaks: boolean;
  enableInlineEdit: boolean;
}

export interface ActionStateSelectors {
  isFinalizing: boolean;
  isPerformingAction: boolean;
  isSaving: boolean;
  hasError: boolean;
  error: string | null;
}

/**
 * Constants
 */
export const DEFAULT_ZOOM: ZoomLevel = 1;
export const MIN_ZOOM: ZoomLevel = 0.4;
export const MAX_ZOOM: ZoomLevel = 1.5;
/** Zoom in and out move by this much. */
export const ZOOM_STEP = 0.1;

/** `zoom` moved by `steps` zoom steps, kept between MIN_ZOOM and MAX_ZOOM. */
export const stepZoom = (zoom: ZoomLevel, steps: number): ZoomLevel =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((zoom + steps * ZOOM_STEP) * 10) / 10));
