import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { enableMapSet } from "immer";
import type { DocumentEditingStore } from "../../types";
import { createManagementSlice } from "../managementSlice";
import { createDocumentStateSlice } from "../documentStateSlice";
import { createHistorySlice } from "../historySlice";
import { createPersistenceSlice } from "../persistenceSlice";
import { createSelectorSlice } from "../selectorSlice";
import { createInlineEditSlice } from "../inlineEditSlice";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";

// Enable MapSet plugin for Immer
enableMapSet();

// Create a test store factory
const createTestStore = () =>
  create<DocumentEditingStore>()(
    immer((set, get) => ({
      documents: new Map(),
      ...createManagementSlice(set, get),
      ...createDocumentStateSlice(set, get),
      ...createHistorySlice(set, get),
      ...createPersistenceSlice(set, get),
      ...createSelectorSlice(set, get),
      ...createInlineEditSlice(set, get),
    }))
  );

// Mock CV data for testing
const mockCvData: CvWithTemplate = {
  id: "test-cv-1",
  auth0_user_id: "test-user",
  created_at: new Date(),
  updated_at: new Date(),
  template_id: "template-1",
  preview_content: {
    summary: "Test summary",
    experience: [
      {
        id: "exp-1",
        job_title: "Software Engineer",
        company_name: "Test Company",
        description: "Test description",
      },
      {
        id: "exp-2",
        job_title: "Senior Developer",
        company_name: "Another Company",
        description: "Another description",
      },
    ],
    skills: {
      summary_text: "Test skills summary",
      categorized: [
        {
          id: "cat-1",
          category_name: "Programming",
          skill_list: ["JavaScript", "TypeScript"],
        },
      ],
    },
  },
  section_metadata: {
    experience: { title: "Work Experience" },
    skills: { title: "Skills" },
  },
};

describe("InlineEditSlice - Delete Functionality", () => {
  let store: ReturnType<typeof createTestStore>;

  beforeEach(() => {
    store = createTestStore();
    // Initialize document in store
    store.getState().initializeDocument("test-cv-1", mockCvData, "cv");
  });

  describe("deleteElement", () => {
    it("should delete an array item by index", () => {
      const { deleteElement, getDocumentState } = store.getState();

      // Delete the first experience item (index 0)
      deleteElement("test-cv-1", "experience.0");

      const docState = getDocumentState("test-cv-1");
      const cvData = docState?.current as CvWithTemplate;
      expect(cvData?.preview_content?.experience).toHaveLength(1);
      expect(
        (
          cvData?.preview_content?.experience as {
            job_title: string;
          }[]
        )?.[0]?.job_title
      ).toBe("Senior Developer");
    });

    it("should delete an object property", () => {
      const { deleteElement, getDocumentState } = store.getState();

      // Delete the summary field
      deleteElement("test-cv-1", "summary");

      const docState = getDocumentState("test-cv-1");
      const cvData = docState?.current as CvWithTemplate;
      expect(cvData?.preview_content?.summary).toBeUndefined();
    });

    it("should delete nested array items", () => {
      const { deleteElement, getDocumentState } = store.getState();

      // Delete the first skill category
      deleteElement("test-cv-1", "skills.categorized.0");

      const docState = getDocumentState("test-cv-1");
      const cvData = docState?.current as CvWithTemplate;
      expect(
        (
          cvData?.preview_content?.skills as {
            categorized: unknown[];
          }
        )?.categorized
      ).toHaveLength(0);
    });

    it("should clear edit mode when deleting the currently edited element", () => {
      const { startEdit, deleteElement, getInlineEditState } = store.getState();

      // Start editing an element
      startEdit("test-cv-1", "experience.0.job_title", "Software Engineer");

      // Verify edit mode is active
      let editState = getInlineEditState("test-cv-1");
      expect(editState?.isEditingMode).toBe(true);
      expect(editState?.currentEditElement).toBe("experience.0.job_title");

      // Delete the experience item
      deleteElement("test-cv-1", "experience.0");

      // Verify edit mode is cleared
      editState = getInlineEditState("test-cv-1");
      expect(editState?.isEditingMode).toBe(false);
      expect(editState?.currentEditElement).toBeNull();
    });

    it("should hide toolbar when deleting an element", () => {
      const { showToolbar, deleteElement, getInlineEditState } =
        store.getState();

      // Show toolbar for an element
      showToolbar("test-cv-1", "experience.0", { x: 100, y: 100 });

      // Verify toolbar is visible
      let editState = getInlineEditState("test-cv-1");
      expect(editState?.toolbarVisible).toBe(true);
      expect(editState?.targetElementId).toBe("experience.0");

      // Delete the element
      deleteElement("test-cv-1", "experience.0");

      // Verify toolbar is hidden
      editState = getInlineEditState("test-cv-1");
      expect(editState?.toolbarVisible).toBe(false);
      expect(editState?.targetElementId).toBeNull();
    });

    it("should handle invalid element IDs gracefully", () => {
      const { deleteElement, getDocumentState } = store.getState();

      const originalState = getDocumentState("test-cv-1");

      // Try to delete with invalid element ID
      deleteElement("test-cv-1", "invalid.path.here");

      // State should remain unchanged
      const newState = getDocumentState("test-cv-1");
      expect(newState?.current).toEqual(originalState?.current);
    });

    it("should handle out-of-bounds array indices gracefully", () => {
      const { deleteElement, getDocumentState } = store.getState();

      const originalState = getDocumentState("test-cv-1");

      // Try to delete with out-of-bounds index
      deleteElement("test-cv-1", "experience.10");

      // State should remain unchanged
      const newState = getDocumentState("test-cv-1");
      expect(newState?.current).toEqual(originalState?.current);
    });
  });
});
