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

import type { CVPreviewStore, ZoomLevel } from './types';

/**
 * Selects only the current zoom level
 */
export const selectZoom = (state: CVPreviewStore): ZoomLevel => state.zoom;

/** Whether the page follows the canvas width (the zoom is the fit zoom). */
export const selectZoomFit = (state: CVPreviewStore): boolean => state.zoomFit;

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

/**
 * Selects only finalizing state
 */
export const selectIsFinalizing = (state: CVPreviewStore): boolean => state.isFinalizing;

/**
 * Selects only performing action state
 */
export const selectIsPerformingAction = (state: CVPreviewStore): boolean => state.isPerformingAction;
