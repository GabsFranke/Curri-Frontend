import { renderHook, act } from "@testing-library/react";
import { useCVManagementStore } from "../cvManagementStore";
import { CvMetadata, CvStatus } from "@/components/dashboard/cv-view/types/cv.types";

describe("cvManagementStore - Active Chat Context", () => {
  beforeEach(() => {
    // Reset store before each test
    const { result } = renderHook(() => useCVManagementStore());
    act(() => {
      result.current.clearActiveChatContext();
    });
  });

  describe("initial state", () => {
    it("should have default active chat context", () => {
      const { result } = renderHook(() => useCVManagementStore());

      expect(result.current.activeChatContext).toEqual({
        cvName: null,
        jobTitle: null,
        companyName: null,
        jobDescription: null,
        jobPostUrl: null,
      });
    });
  });

  describe("setActiveChatContext", () => {
    it("should set partial context", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setActiveChatContext({
          cvName: "Software Engineer CV",
          jobTitle: "Senior Engineer",
        });
      });

      expect(result.current.activeChatContext.cvName).toBe("Software Engineer CV");
      expect(result.current.activeChatContext.jobTitle).toBe("Senior Engineer");
      expect(result.current.activeChatContext.companyName).toBeNull();
    });

    it("should update existing context", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setActiveChatContext({
          cvName: "Software Engineer CV",
        });
      });

      act(() => {
        result.current.setActiveChatContext({
          jobTitle: "Senior Developer",
          companyName: "Tech Corp",
        });
      });

      expect(result.current.activeChatContext).toEqual({
        cvName: "Software Engineer CV",
        jobTitle: "Senior Developer",
        companyName: "Tech Corp",
        jobDescription: null,
        jobPostUrl: null,
      });
    });

    it("should set full context", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setActiveChatContext({
          cvName: "Full Stack Developer CV",
          jobTitle: "Full Stack Engineer",
          companyName: "Startup Inc",
          jobDescription: "Build amazing web applications",
          jobPostUrl: "https://example.com/job/123",
        });
      });

      expect(result.current.activeChatContext).toEqual({
        cvName: "Full Stack Developer CV",
        jobTitle: "Full Stack Engineer",
        companyName: "Startup Inc",
        jobDescription: "Build amazing web applications",
        jobPostUrl: "https://example.com/job/123",
      });
    });
  });

  describe("clearActiveChatContext", () => {
    it("should reset context to default values", () => {
      const { result } = renderHook(() => useCVManagementStore());

      act(() => {
        result.current.setActiveChatContext({
          cvName: "Test CV",
          jobTitle: "Test Job",
          companyName: "Test Company",
          jobDescription: "Test description",
          jobPostUrl: "https://test.com",
        });
      });

      expect(result.current.activeChatContext.cvName).toBe("Test CV");

      act(() => {
        result.current.clearActiveChatContext();
      });

      expect(result.current.activeChatContext).toEqual({
        cvName: null,
        jobTitle: null,
        companyName: null,
        jobDescription: null,
        jobPostUrl: null,
      });
    });
  });

  describe("updateContextFromCv", () => {
    it("should extract context from CV metadata", () => {
      const { result } = renderHook(() => useCVManagementStore());

      const cvMetadata: CvMetadata = {
        id: "cv-abc",
        auth0_user_id: "user-123",
        cv_name: "My Professional CV",
        job_title: "Software Architect",
        company_name: "Big Tech Co",
        job_description: "Lead architecture decisions for cloud platform",
        job_post_url: "https://careers.bigtech.com/job/456",
        status: CvStatus.DRAFT,
        created_at: new Date(),
        updated_at: new Date(),
      };

      act(() => {
        result.current.updateContextFromCv(cvMetadata);
      });

      expect(result.current.selectedCvId).toBe("cv-abc");
      expect(result.current.activeChatContext).toEqual({
        cvName: "My Professional CV",
        jobTitle: "Software Architect",
        companyName: "Big Tech Co",
        jobDescription: "Lead architecture decisions for cloud platform",
        jobPostUrl: "https://careers.bigtech.com/job/456",
      });
    });

    it("should handle CV metadata with null optional fields", () => {
      const { result } = renderHook(() => useCVManagementStore());

      const cvMetadata: CvMetadata = {
        id: "cv-def",
        auth0_user_id: "user-456",
        cv_name: null,
        job_title: null,
        company_name: null,
        job_description: null,
        job_post_url: null,
        status: CvStatus.DRAFT,
        created_at: new Date(),
        updated_at: new Date(),
      };

      act(() => {
        result.current.updateContextFromCv(cvMetadata);
      });

      expect(result.current.selectedCvId).toBe("cv-def");
      expect(result.current.activeChatContext).toEqual({
        cvName: null,
        jobTitle: null,
        companyName: null,
        jobDescription: null,
        jobPostUrl: null,
      });
    });

    it("should handle CV metadata with undefined optional fields", () => {
      const { result } = renderHook(() => useCVManagementStore());

      const cvMetadata: CvMetadata = {
        id: "cv-ghi",
        auth0_user_id: "user-789",
        status: CvStatus.DRAFT,
        created_at: new Date(),
        updated_at: new Date(),
      };

      act(() => {
        result.current.updateContextFromCv(cvMetadata);
      });

      expect(result.current.selectedCvId).toBe("cv-ghi");
      expect(result.current.activeChatContext).toEqual({
        cvName: null,
        jobTitle: null,
        companyName: null,
        jobDescription: null,
        jobPostUrl: null,
      });
    });

    it("should overwrite existing context", () => {
      const { result } = renderHook(() => useCVManagementStore());

      // Set initial context
      act(() => {
        result.current.setActiveChatContext({
          cvName: "Old CV",
          jobTitle: "Old Job",
        });
      });

      // Update from CV metadata
      const cvMetadata: CvMetadata = {
        id: "cv-new",
        auth0_user_id: "user-123",
        cv_name: "New CV",
        job_title: "New Job",
        company_name: "New Company",
        status: CvStatus.DRAFT,
        created_at: new Date(),
        updated_at: new Date(),
      };

      act(() => {
        result.current.updateContextFromCv(cvMetadata);
      });

      // updateContextFromCv also sets selectedCvId
      expect(result.current.selectedCvId).toBe("cv-new");
      expect(result.current.activeChatContext).toEqual({
        cvName: "New CV",
        jobTitle: "New Job",
        companyName: "New Company",
        jobDescription: null,
        jobPostUrl: null,
      });
    });
  });
});
