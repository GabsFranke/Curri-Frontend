import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { enableMapSet } from "immer";
import type {
  DocumentEditingStore,
  DocumentData,
  DocumentState,
} from "../../types";
import {
  CvWithTemplate,
  CvStatus,
} from "@/components/dashboard/cv-view/types/cv.types";
import { createManagementSlice } from "../managementSlice";
import { createHistorySlice } from "../historySlice";
import { createInlineEditSlice } from "../inlineEditSlice";
import { createDocumentStateSlice } from "../documentStateSlice";
import { createSelectorSlice } from "../selectorSlice";

// Enable MapSet plugin for Immer to work with Map/Set in tests
enableMapSet();

// Mock document data for testing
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
        job_title: "Software Engineer",
        company: "Tech Corp",
        start_date: "2020-01",
        end_date: "2023-12",
        description: "Developed software applications",
      },
    ],
    skills: {
      categorized: [
        {
          category: "Programming",
          skills: ["JavaScript", "TypeScript", "React"],
        },
      ],
    },
  },
  section_metadata: {
    summary: { title: "Summary" },
    experience: { title: "Experience" },
    skills: { title: "Skills" },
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

describe("History and Inline Edit Integration Tests", () => {
  let store: ReturnType<typeof createTestStore>;
  const docId = "integration-test-doc";

  beforeEach(() => {
    store = createTestStore();
    // Initialize a document for testing
    store.getState().initializeDocument(docId, mockDocumentData, "cv");
  });

  describe("Complete Editing Workflows", () => {
    it("should handle complete edit-save-undo-redo workflow", () => {
      const { startEdit, saveEdit, undo, redo } = store.getState();

      // Initial state
      let docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
      expect(docState?.history.past.length).toBe(0);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);

      // Start editing
      startEdit(docId, "summary", "Original summary");
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);
      expect(docState?.inlineEdit.currentEditElement).toBe("summary");
      expect(docState?.inlineEdit.originalContent).toBe("Original summary");

      // Save edit
      saveEdit(docId, "summary", "Updated summary");
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Updated summary"
      );
      expect(docState?.history.past.length).toBe(1);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
      expect(docState?.isDirty).toBe(true);

      // Undo the change
      undo(docId);
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
      expect(docState?.history.past.length).toBe(0);
      expect(docState?.history.future.length).toBe(1);

      // Redo the change
      redo(docId);
      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Updated summary"
      );
      expect(docState?.history.past.length).toBe(1);
      expect(docState?.history.future.length).toBe(0);
    });

    it("should handle edit cancellation properly", () => {
      const { startEdit, cancelEdit } = store.getState();

      // Start editing
      startEdit(docId, "summary", "Original summary");
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);

      // Cancel edit
      cancelEdit(docId);
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
      expect(docState?.inlineEdit.currentEditElement).toBe(null);
      expect(docState?.inlineEdit.originalContent).toBe(null);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
      expect(docState?.history.past.length).toBe(0); // No history should be created
    });

    it("should handle toolbar visibility during editing workflow", () => {
      const { showToolbar, hideToolbar, startEdit, saveEdit } =
        store.getState();

      // Show toolbar
      showToolbar(docId, "summary", { x: 100, y: 100 });
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.toolbarVisible).toBe(true);
      expect(docState?.inlineEdit.targetElementId).toBe("summary");

      // Start editing (toolbar should remain visible)
      startEdit(docId, "summary", "Original summary");
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.toolbarVisible).toBe(true);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);

      // Save edit (toolbar state should be preserved)
      saveEdit(docId, "summary", "Updated summary");
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.toolbarVisible).toBe(true);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);

      // Hide toolbar
      hideToolbar(docId);
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.toolbarVisible).toBe(false);
      expect(docState?.inlineEdit.targetElementId).toBe(null);
    });
  });

  describe("Complex Editing Scenarios", () => {
    it("should handle nested object editing", () => {
      const { startEdit, saveEdit } = store.getState();

      // Edit nested experience field
      startEdit(docId, "experience.0.job_title", "Software Engineer");
      saveEdit(docId, "experience.0.job_title", "Senior Software Engineer");

      let docState = getCvDocumentState(store, docId);
      expect(
        (
          docState?.current.preview_content as {
            experience: { job_title: string }[];
          }
        )?.experience?.[0]?.job_title
      ).toBe("Senior Software Engineer");
      expect(docState?.history.past.length).toBe(1);

      // Edit another nested field
      startEdit(docId, "experience.0.company", "Tech Corp");
      saveEdit(docId, "experience.0.company", "Big Tech Corp");

      docState = getCvDocumentState(store, docId);
      expect(
        (
          docState?.current.preview_content as {
            experience: { company: string }[];
          }
        )?.experience?.[0]?.company
      ).toBe("Big Tech Corp");
      expect(docState?.history.past.length).toBe(2);
    });

    it("should handle array item editing", () => {
      const { startEdit, saveEdit } = store.getState();

      // Edit array item in skills
      startEdit(docId, "skills.categorized.0.skills.0", "JavaScript");
      saveEdit(docId, "skills.categorized.0.skills.0", "Advanced JavaScript");

      const docState = getCvDocumentState(store, docId);
      expect(
        (
          docState?.current.preview_content as {
            skills: { categorized: { skills: string[] }[] };
          }
        )?.skills?.categorized?.[0]?.skills?.[0]
      ).toBe("Advanced JavaScript");
      expect(docState?.history.past.length).toBe(1);
    });

    it("should handle section metadata editing", () => {
      const { startEdit, saveEdit } = store.getState();

      // Edit section title
      startEdit(docId, "section_metadata.summary.title", "Summary");
      saveEdit(docId, "section_metadata.summary.title", "Professional Summary");

      const docState = getCvDocumentState(store, docId);
      expect(docState?.current.section_metadata?.summary?.title).toBe(
        "Professional Summary"
      );
      expect(docState?.history.past.length).toBe(1);
    });
  });

  describe("History Operations During Active Editing", () => {
    it("should cancel active editing when undo is performed", () => {
      const { startEdit, saveEdit, undo } = store.getState();

      // Make a change and save it
      startEdit(docId, "summary", "Original summary");
      saveEdit(docId, "summary", "First change");

      // Start editing again
      startEdit(docId, "summary", "First change");

      // Verify editing is active
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);
      expect(docState?.inlineEdit.currentEditElement).toBe("summary");

      // Perform undo - should cancel editing
      undo(docId);

      // Verify editing was cancelled and undo worked
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
      expect(docState?.inlineEdit.currentEditElement).toBe(null);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
    });

    it("should cancel active editing when redo is performed", () => {
      const { startEdit, saveEdit, undo, redo } = store.getState();

      // Make a change, save it, and undo it
      startEdit(docId, "summary", "Original summary");
      saveEdit(docId, "summary", "Changed summary");
      undo(docId);

      // Start editing again
      startEdit(docId, "summary", "Original summary");

      // Verify editing is active
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);

      // Perform redo - should cancel editing
      redo(docId);

      // Verify editing was cancelled and redo worked
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
      expect(docState?.current.preview_content?.summary).toBe(
        "Changed summary"
      );
    });

    it("should cancel active editing when reset is performed", () => {
      const { startEdit, saveEdit, reset } = store.getState();

      // Make multiple changes
      startEdit(docId, "summary", "Original summary");
      saveEdit(docId, "summary", "First change");
      startEdit(docId, "summary", "First change");
      saveEdit(docId, "summary", "Second change");

      // Start editing again
      startEdit(docId, "summary", "Second change");

      // Verify editing is active
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);

      // Perform reset - should cancel editing
      reset(docId);

      // Verify editing was cancelled and reset worked
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
      expect(docState?.isDirty).toBe(false);
    });
  });

  describe("Delete Operations Integration", () => {
    it("should handle element deletion with history", () => {
      const { deleteElement, undo } = store.getState();

      // Delete summary section
      deleteElement(docId, "summary");

      let docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBeUndefined();
      expect(docState?.history.past.length).toBe(1);

      // Undo deletion
      undo(docId);

      docState = getCvDocumentState(store, docId);
      expect(docState?.current.preview_content?.summary).toBe(
        "Original summary"
      );
    });

    it("should cancel editing when deleting the element being edited", () => {
      const { startEdit, deleteElement } = store.getState();

      // Start editing summary
      startEdit(docId, "summary", "Original summary");

      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);
      expect(docState?.inlineEdit.currentEditElement).toBe("summary");

      // Delete the summary element
      deleteElement(docId, "summary");

      // Verify editing was cancelled
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
      expect(docState?.inlineEdit.currentEditElement).toBe(null);
      expect(docState?.current.preview_content?.summary).toBeUndefined();
    });

    it("should hide toolbar when deleting the targeted element", () => {
      const { showToolbar, deleteElement } = store.getState();

      // Show toolbar for summary
      showToolbar(docId, "summary", { x: 100, y: 100 });

      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.toolbarVisible).toBe(true);
      expect(docState?.inlineEdit.targetElementId).toBe("summary");

      // Delete the summary element
      deleteElement(docId, "summary");

      // Verify toolbar was hidden
      docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.toolbarVisible).toBe(false);
      expect(docState?.inlineEdit.targetElementId).toBe(null);
    });
  });

  describe("Document Cleanup Integration", () => {
    it("should properly clean up all inline edit state when document is removed", () => {
      const { startEdit, showToolbar, cleanupDocument } = store.getState();

      // Set up various inline edit states
      showToolbar(docId, "summary", { x: 100, y: 100 });
      startEdit(docId, "summary", "Original summary");

      // Verify states are set
      let docState = getCvDocumentState(store, docId);
      expect(docState?.inlineEdit.toolbarVisible).toBe(true);
      expect(docState?.inlineEdit.isEditingMode).toBe(true);

      // Cleanup document
      cleanupDocument(docId);

      // Verify document is completely removed
      docState = getCvDocumentState(store, docId);
      expect(docState).toBeUndefined();
    });
  });

  describe("Error Handling and Edge Cases", () => {
    it("should handle saving edit with unchanged content", () => {
      const { startEdit, saveEdit } = store.getState();

      // Start editing and save with same content
      startEdit(docId, "summary", "Original summary");
      saveEdit(docId, "summary", "Original summary");

      // Should not create history entry for unchanged content
      const docState = getCvDocumentState(store, docId);
      expect(docState?.history.past.length).toBe(0);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
    });

    it("should handle saving edit with only whitespace changes", () => {
      const { startEdit, saveEdit } = store.getState();

      // Start editing and save with whitespace-only changes
      startEdit(docId, "summary", "Original summary");
      saveEdit(docId, "summary", "  Original summary  ");

      // Should not create history entry for whitespace-only changes
      const docState = getCvDocumentState(store, docId);
      expect(docState?.history.past.length).toBe(0);
      expect(docState?.inlineEdit.isEditingMode).toBe(false);
    });

    it("should handle operations gracefully without throwing errors", () => {
      const { startEdit, saveEdit, deleteElement, cancelEdit } =
        store.getState();

      // These operations should not throw errors even with edge cases
      expect(() => {
        // Try to start edit without proper setup
        startEdit(docId, "", "content");

        // Try to save edit when not in editing mode
        saveEdit(docId, "summary", "new content");

        // Try to cancel edit when not in editing mode
        cancelEdit(docId);

        // Try to delete non-existent element
        deleteElement(docId, "non.existent.element");
      }).not.toThrow();
    });
  });
});
