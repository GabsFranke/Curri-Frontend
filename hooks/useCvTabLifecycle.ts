"use client";

import { useEffect, useRef } from "react";
import { useCvViewStore } from "@/store/cvViewStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";

/**
 * Custom hook that manages the lifecycle of CV tabs and cleans up
 * editor state when tabs are closed
 */
export const useCvTabLifecycle = () => {
  const { openCvIds } = useCvViewStore();
  const { cleanupDocument, getDocumentState } = useDocumentEditingStore();

  // Keep track of previously open CV IDs to detect closures
  const previousCvIds = useRef<string[]>([]);

  useEffect(() => {
    const previousIds = previousCvIds.current;
    const currentIds = openCvIds;

    // Find CVs that were previously open but are now closed
    const closedCvIds = previousIds.filter((id) => !currentIds.includes(id));

    // Cleanup closed CVs
    closedCvIds.forEach((cvId) => {
      const cvState = getDocumentState(cvId);

      if (cvState) {
        // TODO: In a production app, you might want to show a dialog asking
        // if the user wants to save unsaved changes before cleanup
        if (cvState.isDirty) {
          console.warn(
            `CV ${cvId} has unsaved changes but tab was closed. Changes will be lost.`
          );
          // You could implement a confirmation dialog here or auto-save
        }

        // Clean up the CV state from the editor store
        cleanupDocument(cvId);
        console.log(`Cleaned up editor state for CV: ${cvId}`);
      }
    });

    // Update the reference for the next render
    previousCvIds.current = [...currentIds];
  }, [openCvIds, cleanupDocument, getDocumentState]);

  // Return utility functions for managing unsaved changes
  return {
    /**
    // This function is no longer available in the new store.
    // It can be re-implemented if needed by iterating over the documents map.
    getCVsWithUnsavedChanges: () => {
      console.warn(
        "getCVsWithUnsavedChanges is not implemented in the new store yet."
      );
      return [];
    },
    
    /**
    /**
     * Check if a specific CV has unsaved changes
     */
    hasUnsavedChanges: (cvId: string) => {
      const cvState = getDocumentState(cvId);
      return cvState ? cvState.isDirty : false;
    },

    /**
    /**
     * Manually cleanup a CV state (useful for explicit cleanup)
     */
    cleanupCV: cleanupDocument,
  };
};
