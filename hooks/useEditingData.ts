/**
 * useEditingData Hook
 *
 * This hook serves as the primary interface for components to interact with
 * the document editing store. It abstracts away the details of data fetching (SWR)
 * and state management (Zustand), providing a simple and consistent API for
 * editing documents like CVs and Templates.
 */

import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { DocumentData, DocumentType } from "@/store/documentEditingStore/types";
import { useApiClient } from "./useApiClient";

/**
 * Props for the useEditingData hook.
 */
interface UseEditingDataProps {
  documentId: string | null;
  documentType: DocumentType;
}

/**
 * The return type of the useEditingData hook.
 */
interface UseEditingDataReturn<T> {
  document: T | null | undefined;
  isDirty: boolean;
  isSaving: boolean;
  lastSaved: Date | null;
  error: string | null;
  canUndo: boolean;
  canRedo: boolean;
  styleRevision: number;
  contentRevision: number;
  updateDocument: (updates: Partial<T>) => void;
  saveDocument: (revalidate?: boolean) => Promise<void>;
  undo: () => void;
  redo: () => void;
  reset: () => void;
}

export const useEditingData = <T extends DocumentData>({
  documentId,
  documentType,
}: UseEditingDataProps): UseEditingDataReturn<T> => {
  const {
    getDocumentState,
    updateDocument,
    saveDocument,
    undo,
    redo,
    reset,
    canUndo,
    canRedo,
  } = useDocumentEditingStore();

  const docState = documentId ? getDocumentState(documentId) : undefined;
  const apiClient = useApiClient();

  return {
    document: docState?.current as T | null | undefined,
    isDirty: docState?.isDirty ?? false,
    isSaving: docState?.isSaving ?? false,
    lastSaved: docState?.lastSaved ?? null,
    error: docState?.error ?? null,
    canUndo: documentId ? canUndo(documentId) : false,
    canRedo: documentId ? canRedo(documentId) : false,
    styleRevision: docState?.styleRevision ?? 0,
    contentRevision: docState?.contentRevision ?? 0,
    updateDocument: (updates) => {
      if (documentId) {
        updateDocument(documentId, updates);
      } else {
        console.error(`[useEditingData] No documentId available for update!`);
      }
    },
    saveDocument: async (revalidate = true) => {
      if (documentId) {
        await saveDocument(documentId, documentType, apiClient, revalidate);
      }
    },
    undo: () => {
      if (documentId) undo(documentId);
    },
    redo: () => {
      if (documentId) redo(documentId);
    },
    reset: () => {
      if (documentId) reset(documentId);
    },
  };
};
