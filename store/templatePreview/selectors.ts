/**
 * Template Preview Store Selectors
 * 
 * Optimized selectors for template preview store subscriptions.
 * These prevent unnecessary re-renders by selecting only specific state slices.
 */

import { shallow } from 'zustand/shallow';
import type { TemplatePreviewStore } from './templatePreviewStore';

// ==================== UI STATE SELECTORS ====================

/**
 * Selects UI-related state for the template preview
 */
export const selectUIState = (state: TemplatePreviewStore) => ({
  zoom: state.zoom,
  showToolbar: state.showToolbar,
});

/**
 * Selects only the zoom level
 */
export const selectZoom = (state: TemplatePreviewStore) => state.zoom;

/** Selects whether the page follows the canvas width (the zoom is the fit zoom) */
export const selectZoomFit = (state: TemplatePreviewStore) => state.zoomFit;

/** Selects what the sample CV shows */
export const selectSample = (state: TemplatePreviewStore) => state.sample;

/**
 * Selects only the toolbar visibility
 */
export const selectShowToolbar = (state: TemplatePreviewStore) => state.showToolbar;

// ==================== ACTION SELECTORS ====================

/**
 * Selects zoom actions
 */
export const selectZoomActions = (state: TemplatePreviewStore) => ({
  setZoom: state.setZoom,
  zoomIn: state.zoomIn,
  zoomOut: state.zoomOut,
  resetZoom: state.resetZoom,
});

/**
 * Selects UI toggle actions
 */
export const selectUIActions = (state: TemplatePreviewStore) => ({
  setShowToolbar: state.setShowToolbar,
});

// ==================== COMBINED SELECTORS ====================

/**
 * Selects all zoom-related state and actions
 */
export const selectZoomState = (state: TemplatePreviewStore) => ({
  zoom: state.zoom,
  minZoom: state.minZoom,
  maxZoom: state.maxZoom,
  setZoom: state.setZoom,
  zoomIn: state.zoomIn,
  zoomOut: state.zoomOut,
  resetZoom: state.resetZoom,
});

/**
 * Selects all UI-related state and actions
 */
export const selectFullUIState = (state: TemplatePreviewStore) => ({
  zoom: state.zoom,
  showToolbar: state.showToolbar,
  setShowToolbar: state.setShowToolbar,
});

// ==================== HELPER FUNCTIONS ====================

/**
 * Helper to create a stable selector for UI state
 * Use this when you need both zoom and showToolbar to avoid object creation on each render
 */
export const createUIStateSelector = () => selectUIState;

/**
 * Helper to create memoized selectors for multiple values
 * Example: const selector = useMemo(() => createUIStateSelector(), []);
 */
export const createStableUISelector = () => {
  let lastResult: ReturnType<typeof selectUIState> | undefined;
  return (state: TemplatePreviewStore) => {
    const newResult = selectUIState(state);
    if (lastResult && 
        lastResult.zoom === newResult.zoom && 
        lastResult.showToolbar === newResult.showToolbar) {
      return lastResult;
    }
    lastResult = newResult;
    return newResult;
  };
};

// ==================== SHALLOW EQUALITY ====================

/**
 * Re-export shallow equality function for convenience
 */
export const shallowEqual = shallow;

/**
 * Helper for stable object selectors - use this pattern to avoid infinite loops:
 * 
 * @example
 * ```tsx
 * // Instead of:
 * const { zoom, showToolbar } = useTemplatePreviewStore(s => ({ zoom: s.zoom, showToolbar: s.showToolbar }))
 * 
 * // Use separate selectors:
 * const zoom = useTemplatePreviewStore(selectZoom)
 * const showToolbar = useTemplatePreviewStore(selectShowToolbar)
 * 
 * // Or use the pre-built selector:
 * const uiState = useTemplatePreviewStore(selectUIState)
 * ```
 */
export const SELECTOR_BEST_PRACTICES = {
  'Use separate selectors for primitives': 'Prevents object creation on each render',
  'Use predefined selectors when available': 'Optimized and tested selectors',
  'Avoid inline object/array selectors': 'Creates new objects causing infinite re-renders',
  'Memoize complex selectors': 'Use useMemo or useCallback for complex logic'
} as const;
