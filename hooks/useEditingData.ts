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
interface UseEditingDataReturn {
  document: DocumentData | null | undefined;
  isDirty: boolean;
  isSaving: boolean;
  error: string | null;
  canUndo: boolean;
  canRedo: boolean;
  updateDocument: (updates: Partial<DocumentData>) => void;
  saveDocument: (revalidate?: boolean) => Promise<void>;
  undo: () => void;
  redo: () => void;
  reset: () => void;
}

export const useEditingData = ({
  documentId,
}: Omit<UseEditingDataProps, "documentType">): UseEditingDataReturn => {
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
    document: docState?.current,
    isDirty: docState?.isDirty ?? false,
    isSaving: docState?.isSaving ?? false,
    error: docState?.error ?? null,
    canUndo: documentId ? canUndo(documentId) : false,
    canRedo: documentId ? canRedo(documentId) : false,
    updateDocument: (updates) => {
      if (documentId) updateDocument(documentId, updates);
    },
    saveDocument: async (revalidate = true) => {
      if (documentId) await saveDocument(documentId, apiClient, revalidate);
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
