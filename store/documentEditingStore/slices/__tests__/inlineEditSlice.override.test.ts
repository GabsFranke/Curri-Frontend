/**
 * Tests for inline edit system with profile reference overrides
 */

import { useDocumentEditingStore } from "../../documentEditingStore";
import type { DocumentData } from "../../types";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import * as cvApi from "@/lib/api/cv";

// Mock the API
jest.mock("@/lib/api/cv", () => ({
  updateCvOverrides: jest.fn(),
}));

describe("InlineEditSlice - Profile Reference Overrides", () => {
  beforeEach(() => {
    // Reset store before each test
    useDocumentEditingStore.setState({ documents: new Map() });
    jest.clearAllMocks();
  });

  describe("saveEdit with profile references", () => {
    it("should call updateCvOverrides API for profile-referenced items", async () => {
      const mockUpdateCvOverrides = cvApi.updateCvOverrides as jest.MockedFunction<
        typeof cvApi.updateCvOverrides
      >;
      mockUpdateCvOverrides.mockResolvedValue({
        data: { id: "cv-1" },
      } as any);

      const store = useDocumentEditingStore.getState();

      // Create a CV with profile references
      const cvData: DocumentData<CvWithTemplate> = {
        id: "cv-1",
        profile_references: {
          experience: [
            { canonical_id: "exp_001", order: 0 },
            { canonical_id: "exp_002", order: 1 },
          ],
        },
        preview_content: {
          experience: [
            {
              canonical_id: "exp_001",
              title: "Software Engineer",
              company: "Tech Corp",
              description: "Original description",
            },
            {
              canonical_id: "exp_002",
              title: "Junior Developer",
              company: "Startup Inc",
              description: "Another description",
            },
          ],
        },
      } as any;

      store.initializeDocument("cv-1", cvData, "cv");

      // Start editing the description of the first experience
      store.startEdit("cv-1", "experience.0.description", "Original description");

      // Save the edit with new content
      await store.saveEdit("cv-1", "experience.0.description", "Updated description");

      // Verify API was called with correct parameters
      expect(mockUpdateCvOverrides).toHaveBeenCalledWith("cv-1", {
        canonical_id: "exp_001",
        override_data: {
          description: "Updated description",
        },
        created_by: "user",
      });

      // Verify edit mode was cleared
      const inlineEditState = store.getInlineEditState("cv-1");
      expect(inlineEditState?.isEditingMode).toBe(false);
      expect(inlineEditState?.currentEditElement).toBeNull();
    });

    it("should extract correct field name for nested fields", async () => {
      const mockUpdateCvOverrides = cvApi.updateCvOverrides as jest.MockedFunction<
        typeof cvApi.updateCvOverrides
      >;
      mockUpdateCvOverrides.mockResolvedValue({
        data: { id: "cv-1" },
      } as any);

      const store = useDocumentEditingStore.getState();

      const cvData: DocumentData<CvWithTemplate> = {
        id: "cv-1",
        profile_references: {
          experience: [{ canonical_id: "exp_001", order: 0 }],
        },
        preview_content: {
          experience: [
            {
              canonical_id: "exp_001",
              title: "Software Engineer",
              highlights: ["Highlight 1", "Highlight 2"],
            },
          ],
        },
      } as any;

      store.initializeDocument("cv-1", cvData, "cv");

      // Edit a nested array field
      store.startEdit("cv-1", "experience.0.highlights.0", "Highlight 1");
      await store.saveEdit("cv-1", "experience.0.highlights.0", "Updated highlight");

      // Verify field name includes the nested path
      expect(mockUpdateCvOverrides).toHaveBeenCalledWith("cv-1", {
        canonical_id: "exp_001",
        override_data: {
          "highlights.0": "Updated highlight",
        },
        created_by: "user",
      });
    });

    it("should handle single-item sections (about_me)", async () => {
      const mockUpdateCvOverrides = cvApi.updateCvOverrides as jest.MockedFunction<
        typeof cvApi.updateCvOverrides
      >;
      mockUpdateCvOverrides.mockResolvedValue({
        data: { id: "cv-1" },
      } as any);

      const store = useDocumentEditingStore.getState();

      const cvData: DocumentData<CvWithTemplate> = {
        id: "cv-1",
        profile_references: {
          about_me: { canonical_id: "about_me_user123" },
        },
        preview_content: {
          about_me: {
            canonical_id: "about_me_user123",
            full_name: "John Doe",
            email: "john@example.com",
          },
        },
      } as any;

      store.initializeDocument("cv-1", cvData, "cv");

      // Edit a field in about_me
      store.startEdit("cv-1", "about_me.full_name", "John Doe");
      await store.saveEdit("cv-1", "about_me.full_name", "Jane Smith");

      expect(mockUpdateCvOverrides).toHaveBeenCalledWith("cv-1", {
        canonical_id: "about_me_user123",
        override_data: {
          full_name: "Jane Smith",
        },
        created_by: "user",
      });
    });

    it("should handle summary section", async () => {
      const mockUpdateCvOverrides = cvApi.updateCvOverrides as jest.MockedFunction<
        typeof cvApi.updateCvOverrides
      >;
      mockUpdateCvOverrides.mockResolvedValue({
        data: { id: "cv-1" },
      } as any);

      const store = useDocumentEditingStore.getState();

      const cvData: DocumentData<CvWithTemplate> = {
        id: "cv-1",
        profile_references: {
          summary: { canonical_id: "summary_user123" },
        },
        preview_content: {
          summary: "Original summary text",
        },
      } as any;

      store.initializeDocument("cv-1", cvData, "cv");

      // Edit summary
      store.startEdit("cv-1", "summary", "Original summary text");
      await store.saveEdit("cv-1", "summary", "Updated summary text");

      expect(mockUpdateCvOverrides).toHaveBeenCalledWith("cv-1", {
        canonical_id: "summary_user123",
        override_data: {
          summary: "Updated summary text",
        },
        created_by: "user",
      });
    });

    it("should apply optimistic update to local store", async () => {
      const mockUpdateCvOverrides = cvApi.updateCvOverrides as jest.MockedFunction<
        typeof cvApi.updateCvOverrides
      >;
      mockUpdateCvOverrides.mockResolvedValue({
        data: { id: "cv-1" },
      } as any);

      const store = useDocumentEditingStore.getState();

      const cvData: DocumentData<CvWithTemplate> = {
        id: "cv-1",
        profile_references: {
          experience: [{ canonical_id: "exp_001", order: 0 }],
        },
        preview_content: {
          experience: [
            {
              canonical_id: "exp_001",
              title: "Software Engineer",
              description: "Original description",
            },
          ],
        },
      } as any;

      store.initializeDocument("cv-1", cvData, "cv");

      // Save edit
      store.startEdit("cv-1", "experience.0.description", "Original description");
      await store.saveEdit("cv-1", "experience.0.description", "Updated description");

      // Verify local store was updated optimistically
      const docState = store.getDocumentState("cv-1");
      const experience = (docState?.current as any).preview_content.experience;
      expect(experience[0].description).toBe("Updated description");
    });

    it("should fall back to legacy path for CVs without profile_references", async () => {
      const mockUpdateCvOverrides = cvApi.updateCvOverrides as jest.MockedFunction<
        typeof cvApi.updateCvOverrides
      >;

      const store = useDocumentEditingStore.getState();

      // Create a legacy CV without profile_references
      const cvData: DocumentData<CvWithTemplate> = {
        id: "cv-1",
        preview_content: {
          experience: [
            {
              title: "Software Engineer",
              description: "Original description",
            },
          ],
        },
      } as any;

      store.initializeDocument("cv-1", cvData, "cv");

      // Save edit
      store.startEdit("cv-1", "experience.0.description", "Original description");
      await store.saveEdit("cv-1", "experience.0.description", "Updated description");

      // Verify API was NOT called (legacy path doesn't use overrides)
      expect(mockUpdateCvOverrides).not.toHaveBeenCalled();

      // Verify local store was still updated
      const docState = store.getDocumentState("cv-1");
      const experience = (docState?.current as any).preview_content.experience;
      expect(experience[0].description).toBe("Updated description");
    });

    it("should handle API errors gracefully", async () => {
      const mockUpdateCvOverrides = cvApi.updateCvOverrides as jest.MockedFunction<
        typeof cvApi.updateCvOverrides
      >;
      mockUpdateCvOverrides.mockRejectedValue(new Error("API Error"));

      const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation();

      const store = useDocumentEditingStore.getState();

      const cvData: DocumentData<CvWithTemplate> = {
        id: "cv-1",
        profile_references: {
          experience: [{ canonical_id: "exp_001", order: 0 }],
        },
        preview_content: {
          experience: [
            {
              canonical_id: "exp_001",
              description: "Original description",
            },
          ],
        },
      } as any;

      store.initializeDocument("cv-1", cvData, "cv");

      // Save edit
      store.startEdit("cv-1", "experience.0.description", "Original description");
      await store.saveEdit("cv-1", "experience.0.description", "Updated description");

      // Verify error was logged
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Failed to save override:",
        expect.any(Error)
      );

      // Verify edit mode was cleared even on error
      const inlineEditState = store.getInlineEditState("cv-1");
      expect(inlineEditState?.isEditingMode).toBe(false);

      consoleErrorSpy.mockRestore();
    });

    it("should not call API if content hasn't changed", async () => {
      const mockUpdateCvOverrides = cvApi.updateCvOverrides as jest.MockedFunction<
        typeof cvApi.updateCvOverrides
      >;

      const store = useDocumentEditingStore.getState();

      const cvData: DocumentData<CvWithTemplate> = {
        id: "cv-1",
        profile_references: {
          experience: [{ canonical_id: "exp_001", order: 0 }],
        },
        preview_content: {
          experience: [
            {
              canonical_id: "exp_001",
              description: "Original description",
            },
          ],
        },
      } as any;

      store.initializeDocument("cv-1", cvData, "cv");

      // Save edit with same content
      store.startEdit("cv-1", "experience.0.description", "Original description");
      await store.saveEdit("cv-1", "experience.0.description", "Original description");

      // Verify API was NOT called
      expect(mockUpdateCvOverrides).not.toHaveBeenCalled();

      // Verify edit mode was cleared
      const inlineEditState = store.getInlineEditState("cv-1");
      expect(inlineEditState?.isEditingMode).toBe(false);
    });
  });
});
