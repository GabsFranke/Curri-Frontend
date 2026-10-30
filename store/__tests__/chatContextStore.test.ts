import { renderHook, act } from "@testing-library/react";
import { MAX_CONTEXT_ITEMS, templateChatItem, toInvokeContext, useChatContextStore } from "../chatContextStore";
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
    it("should set CV as active context", () => {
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

      expect(result.current.activeContext).not.toBeNull();
      expect(result.current.activeContext?.type).toBe("cv");
      expect(result.current.activeContext?.label).toBe("Software Engineer CV");
      expect(result.current.activeContext?.data.cvId).toBe("cv-123");
      expect(result.current.activeContext?.data.jobTitle).toBe(
        "Senior Engineer"
      );
    });

    it("keeps both CVs, the latest as the active context", () => {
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
        id: "cv-456",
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

      expect(result.current.items.map((item) => item.id)).toEqual(["cv-cv-123", "cv-cv-456"]);
      expect(result.current.activeContext?.label).toBe("CV Version 2");
      expect(result.current.activeContext?.data.cvId).toBe("cv-456");
    });
  });

  describe("addToContext", () => {
    it("sets any entity as the active context, stamped with the time", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addToContext({
          id: "profile-exp-1",
          type: "profile",
          label: "Frontend Developer at Bloom Health Tech",
          data: { section: "experience", itemId: "exp-1" },
        });
      });

      expect(result.current.activeContext).toMatchObject({
        id: "profile-exp-1",
        type: "profile",
        label: "Frontend Developer at Bloom Health Tech",
        data: { section: "experience", itemId: "exp-1" },
      });
      expect(typeof result.current.activeContext?.timestamp).toBe("number");
    });
  });

  describe("the cap", () => {
    const job = (n: number) => ({ id: `job-${n}`, type: "job" as const, label: `Job ${n}`, data: { jobDescription: `Job ${n}` } });

    it("holds 20 items, and a new one past them adds nothing and returns false", () => {
      expect(MAX_CONTEXT_ITEMS).toBe(20);
      const store = useChatContextStore.getState();
      act(() => {
        for (let n = 1; n <= 20; n++) expect(store.addToContext(job(n))).toBe(true);
      });

      let added = true;
      act(() => {
        added = useChatContextStore.getState().addJobToContext({ jobTitle: "Designer", jobDescription: "Design things." });
      });

      expect(added).toBe(false);
      expect(useChatContextStore.getState().items).toHaveLength(20);
      expect(useChatContextStore.getState().activeContext?.id).toBe("job-20");
    });

    it("still moves an item already in a full list to the end", () => {
      act(() => {
        for (let n = 1; n <= 20; n++) useChatContextStore.getState().addToContext(job(n));
      });

      let added = false;
      act(() => {
        added = useChatContextStore.getState().addToContext(job(3));
      });

      expect(added).toBe(true);
      const ids = useChatContextStore.getState().items.map((item) => item.id);
      expect(ids).toHaveLength(20);
      expect(ids[19]).toBe("job-3");
    });
  });

  describe("addJobToContext", () => {
    it("should set job details as active context", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addJobToContext({
          jobTitle: "Senior Developer",
          companyName: "Tech Corp",
          jobDescription: "Build great products",
          jobPostUrl: "https://example.com/job",
        });
      });

      expect(result.current.activeContext).not.toBeNull();
      expect(result.current.activeContext?.type).toBe("job");
      expect(result.current.activeContext?.label).toBe("Senior Developer");
      expect(result.current.activeContext?.data.jobTitle).toBe(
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

      expect(result.current.activeContext?.label).toBe("Tech Corp");
    });

    it("keeps both jobs, the latest as the active context", () => {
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

      expect(result.current.items.map((item) => item.label)).toEqual(["Job 1", "Job 2"]);
      expect(result.current.activeContext?.label).toBe("Job 2");
    });
  });

  describe("addLineToContext", () => {
    it("sets one CV line as the active context, labelled with its text", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addLineToContext({
          cvId: "cv-1",
          cvName: "Frontend Developer",
          lineText: "Cut page load time by 40% with code splitting",
        });
      });

      expect(result.current.activeContext).toEqual(
        expect.objectContaining({
          type: "line",
          label: "Cut page load time by 40% with code splitting",
          data: {
            type: "line",
            cvId: "cv-1",
            cvName: "Frontend Developer",
            lineText: "Cut page load time by 40% with code splitting",
          },
        })
      );
      expect(result.current.activeContext?.id).toMatch(/^line-cv-1-/);
    });
  });

  describe("requestMessage", () => {
    it("holds one message until the chat takes it", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => result.current.requestMessage("Rewrite this line: Built dashboards"));
      expect(result.current.pendingMessage).toBe("Rewrite this line: Built dashboards");

      let taken: string | null = null;
      act(() => {
        taken = result.current.consumePendingMessage();
      });
      expect(taken).toBe("Rewrite this line: Built dashboards");
      expect(result.current.pendingMessage).toBeNull();
    });
  });

  describe("clearActiveContext", () => {
    it("should clear active context", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addJobToContext({
          jobTitle: "Job 1",
          jobDescription: "Description 1",
        });
      });

      expect(result.current.activeContext).not.toBeNull();

      act(() => {
        result.current.clearActiveContext();
      });

      expect(result.current.activeContext).toBeNull();
    });

    it("should handle clearing when no context is active", () => {
      const { result } = renderHook(() => useChatContextStore());

      expect(result.current.activeContext).toBeNull();

      act(() => {
        result.current.clearActiveContext();
      });

      expect(result.current.activeContext).toBeNull();
    });
  });

  describe("markContextAsSent", () => {
    it("moves the items to lastSentItems and clears them", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addJobToContext({
          jobTitle: "Senior Developer",
          jobDescription: "Build great products",
        });
      });

      const activeItem = result.current.activeContext;

      act(() => {
        result.current.markContextAsSent();
      });

      expect(result.current.activeContext).toBeNull();
      expect(result.current.items).toEqual([]);
      expect(result.current.lastSentItems).toEqual([activeItem]);
    });

    it("should handle empty active context", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.markContextAsSent();
      });

      expect(result.current.activeContext).toBeNull();
      expect(result.current.lastSentItems).toEqual([]);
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

      expect(result.current.activeContext).toBeNull();
      expect(result.current.lastSentItems).toHaveLength(1);

      act(() => {
        result.current.reset();
      });

      expect(result.current.activeContext).toBeNull();
      expect(result.current.lastSentItems).toEqual([]);
    });
  });

  describe("several items", () => {
    const line = { cvId: "cv-1", cvName: "Frontend Developer", lineText: "Cut page load time by 40%" };
    const cv = {
      id: "cv-1",
      auth0_user_id: "user-1",
      cv_name: "Frontend Developer",
      template_id: "template-1",
      status: CvStatus.DRAFT,
      created_at: new Date(),
      updated_at: new Date(),
    } as CvMetadata;

    it("keeps a CV line next to its CV instead of replacing it", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addCvToContext(cv);
        result.current.addLineToContext(line);
      });

      expect(result.current.items.map((item) => item.type)).toEqual(["cv", "line"]);
      expect(result.current.activeContext?.type).toBe("line");
    });

    it("adds the same item once, moving it to the end", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addLineToContext(line);
        result.current.addCvToContext(cv);
        result.current.addLineToContext(line);
        result.current.addJobToContext({ jobTitle: "Designer", jobDescription: "Design things." });
        result.current.addJobToContext({ jobTitle: "Designer", jobDescription: "Design things." });
      });

      expect(result.current.items.map((item) => item.type)).toEqual(["cv", "line", "job"]);
    });

    it("removes one item and keeps the others", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addCvToContext(cv);
        result.current.addLineToContext(line);
      });
      act(() => result.current.removeFromContext("cv-cv-1"));

      expect(result.current.items.map((item) => item.type)).toEqual(["line"]);
      expect(result.current.activeContext?.type).toBe("line");
    });

    it("replaces an item in place, and only when it is there", () => {
      const { result } = renderHook(() => useChatContextStore());
      const source = templateChatItem({ id: "tpl-1", name: "Curri" });
      const copy = templateChatItem({ id: "tpl-2", name: "Curri (copy)" });

      act(() => result.current.replaceInContext(source.id, copy));
      expect(result.current.items).toEqual([]);

      act(() => {
        result.current.addToContext(source);
        result.current.addCvToContext(cv);
      });
      act(() => result.current.replaceInContext(source.id, copy));

      expect(result.current.items.map((item) => item.id)).toEqual(["template-tpl-2", "cv-cv-1"]);
    });

    it("sends every item with its type and label", () => {
      const { result } = renderHook(() => useChatContextStore());

      act(() => {
        result.current.addCvToContext(cv);
        result.current.addLineToContext(line);
      });

      expect(toInvokeContext(result.current.items)).toEqual({
        items: [
          expect.objectContaining({ type: "cv", label: "Frontend Developer", cvId: "cv-1" }),
          { type: "line", label: "Cut page load time by 40%", cvId: "cv-1", cvName: "Frontend Developer", lineText: "Cut page load time by 40%" },
        ],
      });
      expect(toInvokeContext([])).toBeUndefined();
    });
  });
});
