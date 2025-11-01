import { renderHook, act } from "@testing-library/react";
import { useChatContextStore } from "../chatContextStore";
import {
  CvMetadata,
  CvStatus,
} from "@/components/dashboard/cv-view/types/cv.types";

describe("chatContextStore", () => {
  beforeEach(() => {
    // Reset store before each test
    const { result } = renderHook(() => useChatContextStore());
    act(() => {
      result.current.reset();
    });
  });

  describe("addCvToContext", () => {
    it("should add CV to pending context", () => {
      const { result } = renderHook(() => useChatContextStore());

      const mockCv: CvMetadata = {
        id: "cv-123",
        auth0_user_id: "user-1",
        cv_name: "Software Engineer CV",
        job_title: "Senior Engineer",
        company_name: "Acme Corp",
        job_description: "Build amazing software",
        job_post_url: "https://example.com/job",
        template_id: "template-1",
        status: CvStatus.DRAFT,
        created_at: new Date(),
        updated_at: new Date(),
      };

      act(() => {
        result.current.addCvToContext(mockCv);
      });

      expect(result.current.pendingContext).toHaveLength(1);
      expect(result.current.pendingContext[0].type).toBe("cv");
      expect(result.current.pendingContext[0].label).toBe(
        "Software Engineer CV"
      );
      expect(result.current.pendingContext[0].data.cvId).toBe("cv-123");
      expect(result.current.pendingContext[0].data.jobTitle).toBe(
        "Senior Engineer"
      );
    });

    it("should replace existing CV context with same ID", () => {
      const { result } = renderHook(() => useChatContextStore());

      const mockCv1: CvMetadata = {
        id: "cv-123",
        auth0_user_id: "user-1",
        cv_name: "CV Version 1",
        template_id: "template-1",
        status: CvStatus.DRAFT,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const mockCv2: CvMetadata = {
        id: "cv-123",
        auth0_user_id: "user-1",
        cv_name: "CV Version 2",
        template_id: "template-1",
        status: CvStatus.DRAFT,
        created_at: new Date(),
        updated_at: new Date(),
      };

      act(() => {
        result.current.addCvToContext(mockCv1);
        result.current.addCvToContext(mockCv2);
      });

      expect(result.current.pendingContext).toHaveLength(1);
      expect(result.current.pendingContext[0].label).toBe("CV Version 2");
    });
  });

  describe("addJobToContext", () => {
    it("should add job details to pending context", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addJobToContext({
          jobTitle: "Senior Developer",
          companyName: "Tech Corp",
          jobDescription: "Build great products",
          jobPostUrl: "https://example.com/job",
        });
      });

      expect(result.current.pendingContext).toHaveLength(1);
      expect(result.current.pendingContext[0].type).toBe("job");
      expect(result.current.pendingContext[0].label).toBe("Senior Developer");
      expect(result.current.pendingContext[0].data.jobTitle).toBe(
        "Senior Developer"
      );
    });

    it("should use company name as label if no job title", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addJobToContext({
          companyName: "Tech Corp",
          jobDescription: "Build great products",
        });
      });

      expect(result.current.pendingContext[0].label).toBe("Tech Corp");
    });
  });

  describe("removeFromContext", () => {
    it("should remove specific context item", () => {
      const { result } = renderHook(() => useChatContextStore());

      // Mock Date.now to ensure unique timestamps
      const originalDateNow = Date.now;
      let mockTime = 1000000;
      Date.now = jest.fn(() => mockTime++);

      act(() => {
        result.current.addJobToContext({
          jobTitle: "Job 1",
          jobDescription: "Description 1",
        });
      });

      act(() => {
        result.current.addJobToContext({
          jobTitle: "Job 2",
          jobDescription: "Description 2",
        });
      });

      expect(result.current.pendingContext).toHaveLength(2);

      const firstItemId = result.current.pendingContext[0].id;

      act(() => {
        result.current.removeFromContext(firstItemId);
      });

      expect(result.current.pendingContext).toHaveLength(1);
      expect(result.current.pendingContext[0].label).toBe("Job 2");

      // Restore Date.now
      Date.now = originalDateNow;
    });
  });

  describe("clearPendingContext", () => {
    it("should clear all pending context", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addJobToContext({
          jobTitle: "Job 1",
          jobDescription: "Description 1",
        });
        result.current.addJobToContext({
          jobTitle: "Job 2",
          jobDescription: "Description 2",
        });
      });

      expect(result.current.pendingContext).toHaveLength(2);

      act(() => {
        result.current.clearPendingContext();
      });

      expect(result.current.pendingContext).toHaveLength(0);
    });
  });

  describe("markContextAsSent", () => {
    it("should move pending context to lastSentContext and clear pending", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addJobToContext({
          jobTitle: "Senior Developer",
          jobDescription: "Build great products",
        });
      });

      const pendingItem = result.current.pendingContext[0];

      act(() => {
        result.current.markContextAsSent();
      });

      expect(result.current.pendingContext).toHaveLength(0);
      expect(result.current.lastSentContext).toEqual(pendingItem);
    });

    it("should handle empty pending context", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.markContextAsSent();
      });

      expect(result.current.pendingContext).toHaveLength(0);
      expect(result.current.lastSentContext).toBeNull();
    });
  });

  describe("reset", () => {
    it("should reset all state", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addJobToContext({
          jobTitle: "Job 1",
          jobDescription: "Description 1",
        });
        result.current.markContextAsSent();
      });

      expect(result.current.pendingContext).toHaveLength(0);
      expect(result.current.lastSentContext).not.toBeNull();

      act(() => {
        result.current.reset();
      });

      expect(result.current.pendingContext).toHaveLength(0);
      expect(result.current.lastSentContext).toBeNull();
    });
  });
});
