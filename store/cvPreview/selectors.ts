/**
 * CV Preview Store Selectors
 * 
 * Optimized selectors for common store subscriptions.
 * These prevent unnecessary re-renders by selecting only specific state slices.
 * 
 * IMPORTANT: When using Zustand with useSyncExternalStore (React 18+), 
 * selectors that return new objects/arrays on every call cause infinite re-renders.
 * Always prefer primitive selectors (returning strings, numbers, booleans) over
 * object selectors. Use shallow equality or pre-memoized selectors for objects.
 * 
 * See: store/SELECTOR_BEST_PRACTICES.md
 */

import { shallow } from 'zustand/shallow';
import type { 
  CVPreviewStore, 
  ZoomSelectors, 
  PageSelectors, 
  UIToggleSelectors, 
  ActionStateSelectors,
  ZoomLevel 
} from './types';
import { MAX_ZOOM, MIN_ZOOM } from './types';

// ==================== ZOOM SELECTORS ====================

/**
 * Selects zoom-related state and derived values
 */
export const selectZoomState = (state: CVPreviewStore): ZoomSelectors => ({
  zoom: state.zoom,
  canZoomIn: state.zoom < state.maxZoom,
  canZoomOut: state.zoom > state.minZoom,
  zoomPercent: Math.round(state.zoom * 100),
});

/**
 * Selects only the current zoom level
 */
export const selectZoom = (state: CVPreviewStore): ZoomLevel => state.zoom;

/** Whether the page follows the canvas width (the zoom is the fit zoom). */
export const selectZoomFit = (state: CVPreviewStore): boolean => state.zoomFit;

/**
 * Selects zoom actions
 */
export const selectZoomActions = (state: CVPreviewStore) => ({
  setZoom: state.setZoom,
  zoomIn: state.zoomIn,
  zoomOut: state.zoomOut,
  resetZoom: state.resetZoom,
});

/**
 * Derived selector: Can zoom in
 */
export const selectCanZoomIn = (state: CVPreviewStore): boolean => state.zoom < MAX_ZOOM;

/**
 * Derived selector: Can zoom out
 */
export const selectCanZoomOut = (state: CVPreviewStore): boolean => state.zoom > MIN_ZOOM;

// ==================== PAGE SELECTORS ====================

/**
 * Selects page-related state and derived values
 */
export const selectPageState = (state: CVPreviewStore): PageSelectors => ({
  currentPage: state.currentPage,
  totalPages: state.totalPages,
  canPrevPage: state.currentPage > 1,
  canNextPage: state.currentPage < state.totalPages,
});

/**
 * Selects only current page info
 */
export const selectCurrentPageInfo = (state: CVPreviewStore) => ({
  currentPage: state.currentPage,
  totalPages: state.totalPages,
});

/**
 * Selects page actions
 */
export const selectPageActions = (state: CVPreviewStore) => ({
  setCurrentPage: state.setCurrentPage,
  setTotalPages: state.setTotalPages,
  nextPage: state.nextPage,
  prevPage: state.prevPage,
});

// ==================== UI TOGGLE SELECTORS ====================

/**
 * Selects UI toggle state
 */
export const selectUIToggles = (state: CVPreviewStore): UIToggleSelectors => ({
  showToolbar: state.showToolbar,
  showPageBreaks: state.showPageBreaks,
  enableInlineEdit: state.enableInlineEdit,
});

/**
 * Selects UI toggle actions
 */
export const selectUIToggleActions = (state: CVPreviewStore) => ({
  setShowToolbar: state.setShowToolbar,
  setShowPageBreaks: state.setShowPageBreaks,
  setEnableInlineEdit: state.setEnableInlineEdit,
  togglePageBreaks: state.togglePageBreaks,
  toggleInlineEdit: state.toggleInlineEdit,
});

/**
 * Selects only toolbar visibility
 */
export const selectShowToolbar = (state: CVPreviewStore): boolean => state.showToolbar;

/**
 * Selects only inline edit state
 */
export const selectEnableInlineEdit = (state: CVPreviewStore): boolean => state.enableInlineEdit;

/**
 * Selects only page breaks visibility
 */
export const selectShowPageBreaks = (state: CVPreviewStore): boolean => state.showPageBreaks;

/**
 * Selects only current page
 */
export const selectCurrentPage = (state: CVPreviewStore): number => state.currentPage;

/**
 * Selects only total pages
 */
export const selectTotalPages = (state: CVPreviewStore): number => state.totalPages;

// ==================== ACTION STATE SELECTORS ====================

/**
 * Selects action state (loading, errors, etc.)
 */
export const selectActionState = (state: CVPreviewStore): ActionStateSelectors => ({
  isFinalizing: state.isFinalizing,
  isPerformingAction: state.isPerformingAction,
  isSaving: state.isSaving,
  hasError: state.error !== null,
  error: state.error,
});

/**
 * Selects loading states only
 */
export const selectLoadingState = (state: CVPreviewStore) => ({
  isFinalizing: state.isFinalizing,
  isPerformingAction: state.isPerformingAction,
  isSaving: state.isSaving,
});

/**
 * Selects error state only
 */
export const selectErrorState = (state: CVPreviewStore) => ({
  error: state.error,
  hasError: state.error !== null,
});

/**
 * Selects error actions
 */
export const selectErrorActions = (state: CVPreviewStore) => ({
  setError: state.setError,
  clearError: state.clearError,
});

/**
 * Selects only finalizing state
 */
export const selectIsFinalizing = (state: CVPreviewStore): boolean => state.isFinalizing;

/**
 * Selects only performing action state
 */
export const selectIsPerformingAction = (state: CVPreviewStore): boolean => state.isPerformingAction;

// ==================== DOMAIN ACTION SELECTORS ====================

/**
 * Selects all domain actions (CV operations)
 */
export const selectDomainActions = (state: CVPreviewStore) => ({
  finalize: state.finalize,
  download: state.download,
  toggleFavorite: state.toggleFavorite,
  duplicate: state.duplicate,
  archive: state.archive,
  delete: state.delete,
  save: state.save,
});

/**
 * Selects CV action subset (most common actions)
 */
export const selectCVActions = (state: CVPreviewStore) => ({
  finalize: state.finalize,
  download: state.download,
  save: state.save,
});

/**
 * Selects CV management actions
 */
export const selectCVManagementActions = (state: CVPreviewStore) => ({
  toggleFavorite: state.toggleFavorite,
  duplicate: state.duplicate,
  archive: state.archive,
  delete: state.delete,
});

// ==================== COMBINED SELECTORS ====================

/**
 * Selects toolbar-specific state (for PreviewToolbar component)
 */
export const selectToolbarState = (state: CVPreviewStore) => ({
  // Zoom state
  zoom: state.zoom,
  canZoomIn: selectCanZoomIn(state),
  canZoomOut: selectCanZoomOut(state),
  
  // Page state
  currentPage: state.currentPage,
  totalPages: state.totalPages,
  canPrevPage: state.currentPage > 1,
  canNextPage: state.currentPage < state.totalPages,
  
  // UI toggles
  showToolbar: state.showToolbar,
  showPageBreaks: state.showPageBreaks,
  enableInlineEdit: state.enableInlineEdit,
  
  // Action states
  isFinalizing: state.isFinalizing,
  isPerformingAction: state.isPerformingAction,
});

/**
 * Selects all toolbar actions
 */
export const selectToolbarActions = (state: CVPreviewStore) => ({
  // Zoom actions
  setZoom: state.setZoom,
  zoomIn: state.zoomIn,
  zoomOut: state.zoomOut,
  resetZoom: state.resetZoom,
  
  // Page actions
  setCurrentPage: state.setCurrentPage,
  nextPage: state.nextPage,
  prevPage: state.prevPage,
  
  // Toggle actions
  togglePageBreaks: state.togglePageBreaks,
  toggleInlineEdit: state.toggleInlineEdit,
  
  // Domain actions
  finalize: state.finalize,
  download: state.download,
  toggleFavorite: state.toggleFavorite,
  duplicate: state.duplicate,
  archive: state.archive,
  delete: state.delete,
});

/**
 * Selects container-specific state (for PreviewContainer component)
 */
export const selectContainerState = (state: CVPreviewStore) => ({
  zoom: state.zoom,
  currentPage: state.currentPage,
  totalPages: state.totalPages,
  showPageBreaks: state.showPageBreaks,
  enableInlineEdit: state.enableInlineEdit,
});

/**
 * Equality functions for shallow comparison
 */
export const shallowEqual = shallow;
