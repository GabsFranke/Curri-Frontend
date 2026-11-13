import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { enableMapSet } from "immer";
import type {
  DocumentEditingStore,
  DocumentState,
  DocumentData,
} from "../../types";
import {
  CvWithTemplate,
  CvStatus,
} from "@/components/dashboard/cv-view/types/cv.types";

// Enable MapSet plugin for Immer to work with Map/Set in tests
enableMapSet();
import { createManagementSlice } from "../managementSlice";
import { createHistorySlice } from "../historySlice";
import { createInlineEditSlice } from "../inlineEditSlice";
import { createDocumentStateSlice } from "../documentStateSlice";
import { createSelectorSlice } from "../selectorSlice";

// Mock document data for testing - using CvWithTemplate specifically
const mockDocumentData: DocumentData<CvWithTemplate> = {
  id: "test-doc",
  auth0_user_id: "test-user",
  created_at: new Date(),
  updated_at: new Date(),
  cv_name: "Test CV",
  status: CvStatus.DRAFT,
  preview_content: {
    summary: "Original summary",
    experience: [
      {
        job_title: "Original Job Title",
        company: "Original Company",
      },
    ],
  },
  section_metadata: {
    summary: { title: "Summary" },
    experience: { title: "Experience" },
  },
};

const createTestStore = () => {
  return create<DocumentEditingStore>()(
    immer((set, get) => ({
      documents: new Map(),
      ...createManagementSlice(set, get),
      ...createHistorySlice(set, get),
      ...createInlineEditSlice(set, get),
      ...createDocumentStateSlice(set, get),
      ...createSelectorSlice(set, get),
      // Add missing methods to satisfy DocumentEditingStore interface
      saveDocument: async () => {},
      setError: () => {},
    }))
  );
};

// Helper function to get document state with proper typing
const getCvDocumentState = (
  store: ReturnType<typeof createTestStore>,
  docId: string
) => {
  return store.getState().getDocumentState(docId) as
    | DocumentState<CvWithTemplate>
    | undefined;
};

describe("History Slice with Inline Edit Integration", () => {
  let store: ReturnType<typeof createTestStore>;
  const docId = "test-doc-1";

  beforeEach(() => {
    store = createTestStore();
    // Initialize a document for testing
    store.getState().initializeDocument(docId, mockDocumentData, "cv");
  });

  describe("Undo Operations", () => {
    it("should cancel active editing mode before undo", () => {
      const { startEdit, updateDocument, undo } = store.getState();

      // Start editing mode
      startEdit(docId, "summary", "Original summary");

      // Verify editing mode is active
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);
      expect(docState?.inlineEdit.currentEditElement).toBe("summary");

      // Make a change to create history
      updateDocument(docId, {
        preview_content: {
          ...mockDocumentData.preview_content,
          summary: "Updated summary",
        },
      });

      // Verify we can undo
      docState = getCvDocumentState(store, docId);
      expect(docState?.history.past.length).toBeGreaterThan(0);

      // Perform undo - should cancel editing mode
      undo(docId);

      // Verify editing mode was cancelled
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
      expect(docState?.inlineEdit.currentEditElement).toBe(null);
      expect(docState?.inlineEdit.originalContent).toBe(null);

      // Verify undo worked
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
    });

    it("should not affect undo when no editing mode is active", () => {
      const { updateDocument, undo } = store.getState();

      // Make a change to create history
      updateDocument(docId, {
        preview_content: {
          ...mockDocumentData.preview_content,
          summary: "Updated summary",
        },
      });

      // Perform undo without active editing
      undo(docId);

      // Verify undo worked normally
      const docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
    });

    it("should handle undo when no history exists", () => {
      const { undo } = store.getState();

      // Try to undo with no history
      undo(docId);

      // Verify document state is unchanged
      const docState = getCvDocumentState(store, docId);
      expect(docState?.current).toEqual(mockDocumentData);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
    });
  });

  describe("Redo Operations", () => {
    it("should cancel active editing mode before redo", () => {
      const { startEdit, updateDocument, undo, redo } = store.getState();

      // Make a change and undo it to create redo history
      updateDocument(docId, {
        preview_content: {
          ...mockDocumentData.preview_content,
          summary: "Updated summary",
        },
      });
      undo(docId);

      // Start editing mode
      startEdit(docId, "summary", "Original summary");

      // Verify editing mode is active
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);

      // Perform redo - should cancel editing mode
      redo(docId);

      // Verify editing mode was cancelled
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
      expect(docState?.inlineEdit.currentEditElement).toBe(null);
      expect(docState?.inlineEdit.originalContent).toBe(null);

      // Verify redo worked
      expect(docState?.current.preview_content?.summary).toBe(
        "Updated summary"
      );
    });

    it("should handle redo when no future history exists", () => {
      const { redo } = store.getState();

      // Try to redo with no future history
      redo(docId);

      // Verify document state is unchanged
      const docState = getCvDocumentState(store, docId);
      expect(docState?.current).toEqual(mockDocumentData);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
    });
  });

  describe("Reset Operations", () => {
    it("should cancel active editing mode before reset", () => {
      const { startEdit, updateDocument, reset } = store.getState();

      // Make multiple changes
      updateDocument(docId, {
        preview_content: {
          ...mockDocumentData.preview_content,
          summary: "First update",
        },
      });
      updateDocument(docId, {
        preview_content: {
          ...mockDocumentData.preview_content,
          summary: "Second update",
        },
      });

      // Start editing mode
      startEdit(docId, "summary", "Second update");

      // Verify editing mode is active
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);

      // Perform reset - should cancel editing mode
      reset(docId);

      // Verify editing mode was cancelled
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
      expect(docState?.inlineEdit.currentEditElement).toBe(null);
      expect(docState?.inlineEdit.originalContent).toBe(null);

      // Verify reset worked - document should be back to original
      expect(docState?.current).toEqual(mockDocumentData);
      expect(docState?.isDirty).toBe(false);
    });

    it("should clear future history after reset", () => {
      const { updateDocument, undo, reset } = store.getState();

      // Make changes and undo to create future history
      updateDocument(docId, {
        preview_content: {
          ...mockDocumentData.preview_content,
          summary: "Updated summary",
        },
      });
      undo(docId);

      // Verify we have future history
      let docState = getCvDocumentState(store, docId);
      expect(docState?.history.future.length).toBeGreaterThan(0);

      // Reset
      reset(docId);

      // Verify future history is cleared
      docState = getCvDocumentState(store, docId);
      expect(docState?.history.future.length).toBe(0);
    });
  });

  describe("Updates that continue a gesture", () => {
    it("update the document without a history entry of their own, so one undo goes back before the gesture", () => {
      const { updateDocument, undo } = store.getState();
      const summary = (text: string) => ({
        preview_content: { ...mockDocumentData.preview_content, summary: text },
      });

      updateDocument(docId, summary("Step 1"));
      updateDocument(docId, summary("Step 2"), { history: false });
      updateDocument(docId, summary("Step 3"), { history: false });

      let docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe("Step 3");
      expect(docState?.history.past).toHaveLength(1);

      undo(docId);
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe("Original summary");
    });
  });

  describe("Dirty flag", () => {
    const withSummary = (summary: string) => ({
      preview_content: { ...mockDocumentData.preview_content, summary },
    });

    it("follows the document through an edit, setting it back, undo and redo", () => {
      const { updateDocument, undo, redo } = store.getState();
      const dirty = () => getCvDocumentState(store, docId)?.isDirty;
      expect(dirty()).toBe(false);

      updateDocument(docId, withSummary("Changed"));
      expect(dirty()).toBe(true);

      updateDocument(docId, withSummary("Original summary"));
      expect(dirty()).toBe(false);

      undo(docId);
      expect(dirty()).toBe(true);

      undo(docId);
      expect(dirty()).toBe(false);

      redo(docId);
      expect(dirty()).toBe(true);

      redo(docId);
      expect(dirty()).toBe(false);
    });
  });

  describe("Style revision", () => {
    const revision = () => getCvDocumentState(store, docId)?.styleRevision ?? 0;
    const blue = { colors: { primary: "#1d4ed8" } };

    it("moves on when undo, redo or reset changes the styles", () => {
      const { updateDocument, undo, redo, reset } = store.getState();
      updateDocument(docId, { style_overrides: blue });
      const changed = revision();

      undo(docId);
      expect(revision()).toBe(changed + 1);

      redo(docId);
      expect(revision()).toBe(changed + 2);

      reset(docId);
      expect(getCvDocumentState(store, docId)?.current.style_overrides).toBeUndefined();
      expect(revision()).toBe(changed + 3);
    });

    it("stays when undo, redo or reset leaves the styles as they were", () => {
      const { updateDocument, undo, redo, reset } = store.getState();
      updateDocument(docId, {
        preview_content: { ...mockDocumentData.preview_content, summary: "Updated summary" },
      });
      const before = revision();

      undo(docId);
      redo(docId);
      reset(docId);

      expect(revision()).toBe(before);
    });
  });

  describe("Refresh revision", () => {
    const refreshes = () => getCvDocumentState(store, docId)?.refreshRevision;
    const blue = { colors: { primary: "#1d4ed8" } };

    it("moves on only when the document is replaced from the server", () => {
      const { refreshDocument, updateDocument, undo, redo, reset } = store.getState();
      expect(refreshes()).toBe(0);

      refreshDocument(docId, mockDocumentData);
      expect(refreshes()).toBe(1);

      updateDocument(docId, { style_overrides: blue });
      undo(docId);
      redo(docId);
      reset(docId);
      expect(refreshes()).toBe(1);

      refreshDocument(docId, mockDocumentData);
      expect(refreshes()).toBe(2);
    });
  });

  describe("Document Cleanup", () => {
    it("should cancel editing mode when cleaning up document", () => {
      const { startEdit, cleanupDocument } = store.getState();

      // Start editing mode
      startEdit(docId, "summary", "Original summary");

      // Verify editing mode is active
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);

      // Cleanup document
      cleanupDocument(docId);

      // Verify document is removed
      docState = getCvDocumentState(store, docId);
      expect(docState).toBeUndefined();
    });

    it("should hide toolbar when cleaning up document", () => {
      const { showToolbar, cleanupDocument } = store.getState();

      // Show toolbar
      showToolbar(docId, "summary", { x: 100, y: 100 });

      // Verify toolbar is visible
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.toolbarVisible).toBe(true);

      // Cleanup document
      cleanupDocument(docId);

      // Verify document is removed
      docState = getCvDocumentState(store, docId);
      expect(docState).toBeUndefined();
    });

    it("should handle cleanup of non-existent document gracefully", () => {
      const { cleanupDocument } = store.getState();

      // Try to cleanup non-existent document
      expect(() => cleanupDocument("non-existent")).not.toThrow();
    });
  });

  describe("History Integration with Inline Edits", () => {
    it("should properly track inline edit changes in history", () => {
      const { startEdit, saveEdit } = store.getState();

      // Start editing mode first
      startEdit(docId, "summary", "Original summary");

      // Perform an inline edit save
      saveEdit(docId, "summary", "Inline edited summary");

      // Verify change is in history
      const docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Inline edited summary"
      );
      expect(docState?.history.past.length).toBeGreaterThan(0);
      expect(docState?.isDirty).toBe(true);
    });

    it("should handle undo after inline edit", () => {
      const { startEdit, saveEdit, undo } = store.getState();

      // Start editing mode and perform inline edit
      startEdit(docId, "summary", "Original summary");
      saveEdit(docId, "summary", "Inline edited summary");

      // Verify change was made
      let docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Inline edited summary"
      );

      // Undo the change
      undo(docId);

      // Verify undo worked
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
    });

    it("should handle multiple inline edits and history operations", () => {
      const { undo, redo, updateDocument } = store.getState();

      // Make first edit using updateDocument directly
      updateDocument(docId, {
        preview_content: {
          ...mockDocumentData.preview_content,
          summary: "First edit",
        },
      });

      // Verify the first change was applied
      let docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe("First edit");

      // Make second edit using updateDocument directly
      updateDocument(docId, {
        preview_content: {
          ...docState?.current.preview_content,
          experience: [
            {
              job_title: "New Job Title",
              company: "Original Company",
            },
          ],
        },
      });

      // Verify both changes
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe("First edit");
      expect(
        (
          docState?.current.preview_content as {
            experience: { job_title: string }[];
          }
        )?.experience?.[0]?.job_title
      ).toBe("New Job Title");
      expect(docState?.history.past.length).toBe(2);

      // Undo once
      undo(docId);
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe("First edit");
      expect(
        (
          docState?.current.preview_content as {
            experience: { job_title: string }[];
          }
        )?.experience?.[0]?.job_title
      ).toBe("Original Job Title");

      // Undo again
      undo(docId);
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );

      // Redo
      redo(docId);
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe("First edit");
    });

    it("should handle delete operations in history", () => {
      const { deleteElement, undo } = store.getState();

      // Delete an element
      deleteElement(docId, "summary");

      // Verify deletion
      let docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBeUndefined();
      expect(docState?.history.past.length).toBeGreaterThan(0);

      // Undo deletion
      undo(docId);

      // Verify restoration
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
    });
  });

  describe("Error Handling", () => {
    it("should handle history operations on non-existent document", () => {
      const { undo, redo, reset } = store.getState();

      // These should not throw errors
      expect(() => undo("non-existent")).not.toThrow();
      expect(() => redo("non-existent")).not.toThrow();
      expect(() => reset("non-existent")).not.toThrow();
    });

    it("should handle inline edit operations on non-existent document", () => {
      const { startEdit, saveEdit, cancelEdit, deleteElement } =
        store.getState();

      // These should not throw errors but should log warnings
      const consoleSpy = jest.spyOn(console, "warn").mockImplementation();

      startEdit("non-existent", "summary");
      saveEdit("non-existent", "summary", "new content");
      cancelEdit("non-existent");
      deleteElement("non-existent", "summary");

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });
});
