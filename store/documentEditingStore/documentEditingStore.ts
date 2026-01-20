/**
 * Document Editing Store
 *
 * This Zustand store centralizes the editing state for various document types (CVs, Templates).
 * It's built with a sliced architecture for better organization and maintainability.
 */

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { devtools } from "zustand/middleware";
import { enableMapSet } from "immer";

import type { DocumentEditingStore } from "./types";

// Enable Immer support for Map and Set
enableMapSet();

// Import slice creators
import { createManagementSlice } from "./slices/managementSlice";
import { createDocumentStateSlice } from "./slices/documentStateSlice";
import { createHistorySlice } from "./slices/historySlice";
import { createPersistenceSlice } from "./slices/persistenceSlice";
import { createSelectorSlice } from "./slices/selectorSlice";
import { createInlineEditSlice } from "./slices/inlineEditSlice";

export const useDocumentEditingStore = create<DocumentEditingStore>()(
  devtools(
    immer((set, get) => ({
      // ==================== STATE ====================
      documents: new Map(),

      // ==================== SLICES ====================
      ...createManagementSlice(set, get),
      ...createDocumentStateSlice(set, get),
      ...createHistorySlice(set, get),
      ...createPersistenceSlice(set, get),
      ...createSelectorSlice(set, get),
      ...createInlineEditSlice(set, get),
    })),
    {
      name: "document-editing-store",
    }
  )
);

export default useDocumentEditingStore;

export * from "./selectors";
