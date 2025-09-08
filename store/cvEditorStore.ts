/**
 * CV Editor Store - Backward Compatibility Export
 * 
 * This file maintains backward compatibility by re-exporting everything
 * from the refactored CV Editor store.
 * 
 * The actual implementation has been moved to store/cvEditor/ directory
 * and organized into focused slices with the withActiveCV helper pattern.
 */

// Re-export everything from the refactored store
export {
  useCVEditorStore,
  useCVEditor,
  useCVEditorUI,
  useCVEditorSaveState,
  default
} from './cvEditor/cvEditorStore';

// Re-export types for backward compatibility
export type {
  CVId,
  CVState
} from './cvEditor/types';
