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
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import {
  ExperienceItem,
  PersonalDetails,
  Skills,
} from "@/types/cv-content.types";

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

// Mock complex CV data for testing
const mockCvData: CvWithTemplate = {
  id: "test-cv-1",
  auth0_user_id: "test-user",
  created_at: new Date(),
  updated_at: new Date(),
  template_id: "template-1",
  preview_content: {
    summary:
      "DevOps-focused Software Developer with hands-on experience in Infrastructure as Code, CI/CD pipelines, and automated deployment systems. Proficient in SaltStack, Ansible, AWS services, and containerization with Docker. Strong foundation in full-stack development (Node.js, React, TypeScript) with proven ability to migrate from Ansible to SaltStack, implement scalable configuration management, and optimize deployment workflows. Seeking to leverage automation skills and technical versatility in a DevOps Junior role.",
    about_me: {
      email: "frankegabriel@gmail.com",
      links: [
        { key: "LinkedIn", value: "linkedin.com/in/gabriel-franke" },
        { key: "GitHub", value: "github.com/GabsFrankeasdasd" },
      ],
      phone: "+543412709797",
      address: "Tanti, Córdoba, Argentina",
      full_name: "Gabriel Franke",
      target_job_title: "DevOps Junior",
    },
    experience: [
      {
        id: "3e7c66fc-cd9e-424e-85fd-e208f5a13d79",
        end_date: "2025-02-01",
        location: "Remoto",
        job_title: "Desarrollador de Software",
        highlights: [],
        start_date: "2023-11-01",
        description:
          "DevOps-focused Software Developer responsible for infrastructure management and deployment automation in a collaborative environment.",
        company_name: "Vertex Studio",
      },
      {
        id: "3b58fd6d-f198-4e86-9bdd-7df0ad394b3a",
        end_date: "2022-07-01",
        location: "Rosario, Santa Fe, Argentina",
        job_title: "Desarrollador de front-end",
        highlights: [
          "Developed responsive interfaces using React, HTML5, and CSS3 for seamless cross-device compatibility",
          "Implemented API integration between frontend and backend services, ensuring efficient data flow",
          "Designed and executed unit tests using Jest to ensure code quality and reliability",
        ],
        start_date: "2022-05-01",
        description:
          "Front-end Developer role in an integrated project as part of the Certified Tech Developer program at Digital House.",
        company_name: "DH Booking",
      },
    ],
    education: [
      {
        id: "cc1238e3-db3a-4b05-917d-d2720881d31b",
        end_date: "2023-07-01",
        start_date: "2021-07-01",
        degree_name: "Certified Tech Developer",
        field_of_study: "Software Development",
        institution_name: "Digital House",
      },
    ],
    skills: {
      categorized: [
        {
          id: "cf6d5a32-5944-4eb9-80e9-6f8fca96a92b",
          skill_list: [
            "SaltStack",
            "Ansible",
            "CI/CD",
            "GitHub Actions",
            "Docker",
            "AWS (IaC)",
            "Git (Avanzado: Rebase, Merge, PRs)",
          ],
          category_name: "DevOps & Infrastructure",
        },
        {
          id: "915a4d82-e82b-45f2-867a-69c0c1e89ddc",
          skill_list: ["Node.js", "Express", "REST APIs", "Rust"],
          category_name: "Backend Development",
        },
      ],
    },
    certifications: [
      {
        id: "e8d87e8a-16ad-42b2-b06e-a597a91b93cb",
        name: "English Certificate 77/100 (C2 Proficient)",
        issuing_organization: "EF SET",
      },
    ],
  },
  section_metadata: {
    awards: { title: "Awards" },
    skills: { title: "Skills" },
    summary: { title: "Summary" },
    about_me: { title: "About Me" },
    projects: { title: "Projects" },
    education: { title: "Education" },
    languages: { title: "Languages" },
    experience: { title: "Experience" },
    publications: { title: "Publications" },
    certifications: { title: "Certifications" },
    volunteer_experience: { title: "Volunteer Experience" },
  },
};

describe("InlineEditSlice - Refactored", () => {
  let store: ReturnType<typeof createTestStore>;

  beforeEach(() => {
    store = createTestStore();
    store.getState().initializeDocument("test-cv-1", mockCvData, "cv");
  });

  describe("extractContentFromDocument", () => {
    it("should extract content from a top-level primitive", () => {
      const { getDocumentState } = store.getState();
      const doc = getDocumentState("test-cv-1")?.current as CvWithTemplate;
      // A better way would be to export it, but for now we test its effect via startEdit
      store.getState().startEdit("test-cv-1", "summary");
      const editState = store.getState().getInlineEditState("test-cv-1");
      expect(editState?.originalContent).toBe(doc.preview_content?.summary);
    });

    it("should extract content from a nested object", () => {
      const { getDocumentState } = store.getState();
      const doc = getDocumentState("test-cv-1")?.current as CvWithTemplate;
      store.getState().startEdit("test-cv-1", "about_me.full_name");
      const editState = store.getState().getInlineEditState("test-cv-1");
      expect(editState?.originalContent).toBe(
        ((doc as CvWithTemplate).preview_content?.about_me as PersonalDetails)
          .full_name
      );
    });

    it("should extract content from an item in a nested array", () => {
      const { getDocumentState } = store.getState();
      const doc = getDocumentState("test-cv-1")?.current as CvWithTemplate;
      store.getState().startEdit("test-cv-1", "experience.0.job_title");
      const editState = store.getState().getInlineEditState("test-cv-1");
      expect(editState?.originalContent).toBe(
        (
          (doc as CvWithTemplate).preview_content
            ?.experience as ExperienceItem[]
        )[0].job_title
      );
    });

    it("should extract content from a deeply nested skill", () => {
      const { getDocumentState } = store.getState();
      const doc = getDocumentState("test-cv-1")?.current as CvWithTemplate;
      store
        .getState()
        .startEdit("test-cv-1", "skills.categorized.0.skill_list.0");
      const editState = store.getState().getInlineEditState("test-cv-1");
      expect(editState?.originalContent).toBe(
        (((doc as CvWithTemplate).preview_content?.skills as Skills)
          .categorized || [])[0].skill_list![0]
      );
    });

    it("should extract a section_metadata title", () => {
      const { getDocumentState } = store.getState();
      const doc = getDocumentState("test-cv-1")?.current as CvWithTemplate;
      store
        .getState()
        .startEdit("test-cv-1", "section_metadata.experience.title");
      const editState = store.getState().getInlineEditState("test-cv-1");
      expect(editState?.originalContent).toBe(
        (doc as CvWithTemplate).section_metadata?.experience?.title
      );
    });
  });

  describe("deleteElement", () => {
    it("should delete a top-level optional property", () => {
      const { deleteElement, getDocumentState, initializeDocument } =
        store.getState();
      const mutableCvData = JSON.parse(JSON.stringify(mockCvData));
      mutableCvData.preview_content.projects = [
        { id: "proj-1", name: "Test Proj" },
      ];
      initializeDocument("test-cv-1", mutableCvData, "cv");

      deleteElement("test-cv-1", "projects");

      const cvData = getDocumentState("test-cv-1")?.current as CvWithTemplate;
      expect(cvData?.preview_content?.projects).toBeUndefined();
    });

    it("should delete an item from a top-level array", () => {
      const { deleteElement, getDocumentState } = store.getState();
      deleteElement("test-cv-1", "experience.0");

      const cvData = getDocumentState("test-cv-1")?.current as CvWithTemplate;
      expect(cvData?.preview_content?.experience).toHaveLength(1);
      expect(
        (
          (cvData as CvWithTemplate).preview_content
            ?.experience as ExperienceItem[]
        )[0].company_name
      ).toBe("DH Booking");
    });

    it("should delete an item from a deeply nested array", () => {
      const { deleteElement, getDocumentState } = store.getState();
      deleteElement("test-cv-1", "skills.categorized.0.skill_list.1");

      const cvData = getDocumentState("test-cv-1")?.current as CvWithTemplate;
      const skillList = ((
        (cvData as CvWithTemplate).preview_content?.skills as Skills
      ).categorized || [])[0].skill_list;
      expect(skillList).toHaveLength(6);
      expect(skillList![1]).toBe("CI/CD");
    });

    it("should not delete anything for an invalid path", () => {
      const { deleteElement, getDocumentState } = store.getState();
      const originalState = JSON.stringify(
        getDocumentState("test-cv-1")?.current
      );

      deleteElement("test-cv-1", "nonexistent.path.0");

      const newState = JSON.stringify(getDocumentState("test-cv-1")?.current);
      expect(newState).toEqual(originalState);
    });

    it("should not delete section_metadata", () => {
      const { deleteElement, getDocumentState } = store.getState();
      const originalState = JSON.stringify(
        (getDocumentState("test-cv-1")?.current as CvWithTemplate)
          .section_metadata
      );

      deleteElement("test-cv-1", "section_metadata.experience.title");

      const newState = JSON.stringify(
        (getDocumentState("test-cv-1")?.current as CvWithTemplate)
          .section_metadata
      );
      expect(newState).toEqual(originalState);
    });
  });

  describe("saveEdit", () => {
    it("should not wipe other content when editing a single field", () => {
      const { startEdit, saveEdit, getDocumentState } = store.getState();
      const docId = "test-cv-1";
      const originalContent = (
        getDocumentState(docId)?.current as CvWithTemplate
      )?.preview_content;
      expect(originalContent).toBeDefined();
      if (!originalContent) return;

      // Start editing the summary
      startEdit(docId, "summary", originalContent.summary as string);

      // Save a new summary
      const newSummary = "A new summary content.";
      saveEdit(docId, "summary", newSummary);

      // Get the updated state
      const updatedDocState = getDocumentState(docId);
      const updatedContent = (updatedDocState?.current as CvWithTemplate)
        ?.preview_content;
      expect(updatedContent).toBeDefined();
      if (!updatedContent) return;

      // Check that the summary was updated
      expect(updatedContent.summary).toBe(newSummary);

      // CRITICAL: Check that other content was NOT wiped
      // Check a nested primitive
      expect((updatedContent.about_me as PersonalDetails)?.full_name).toBe(
        "Gabriel Franke"
      );
      // Check an array
      expect(updatedContent.experience).toHaveLength(2);
      if (!updatedContent.experience) return;
      expect(
        (updatedContent.experience as ExperienceItem[])?.[0]?.company_name
      ).toBe("Vertex Studio");
      // Check a deeply nested value
      expect(
        (
          (updatedContent.skills as Skills)?.categorized?.[0] as {
            skill_list: string[];
          }
        )?.skill_list[0]
      ).toBe("SaltStack");
    });

    it("should correctly update a field within an object in a nested array (e.g., links)", () => {
      const { startEdit, saveEdit, getDocumentState } = store.getState();
      const docId = "test-cv-1";
      const newLinkValue = "https://new.linkedin.com/in/gabriel-franke";

      // Start and save an edit to a link's value
      startEdit(docId, "about_me.links.0.value");
      saveEdit(docId, "about_me.links.0.value", newLinkValue);

      const updatedContent = (
        getDocumentState(docId)?.current as CvWithTemplate
      )?.preview_content;

      // Check that the link was updated
      expect(
        (updatedContent?.about_me as PersonalDetails)?.links?.[0]?.value
      ).toBe(newLinkValue);

      // CRITICAL: Check that other links were NOT wiped
      expect((updatedContent?.about_me as PersonalDetails)?.links).toHaveLength(
        2
      );
      expect(
        (updatedContent?.about_me as PersonalDetails)?.links?.[1]?.key
      ).toBe("GitHub");
    });

    it("should correctly update a simple nested field without duplication (e.g., full_name)", () => {
      const { startEdit, saveEdit, getDocumentState } = store.getState();
      const docId = "test-cv-1";
      const newFullName = "Gabriel M. Franke";

      // Start and save an edit to the full name
      startEdit(docId, "about_me.full_name");
      saveEdit(docId, "about_me.full_name", newFullName);

      const updatedContent = (
        getDocumentState(docId)?.current as CvWithTemplate
      )?.preview_content;

      // Check that the name was updated
      expect((updatedContent?.about_me as PersonalDetails)?.full_name).toBe(
        newFullName
      );

      // CRITICAL: Check that other about_me fields are intact
      expect((updatedContent?.about_me as PersonalDetails)?.email).toBe(
        "frankegabriel@gmail.com"
      );
      expect((updatedContent?.about_me as PersonalDetails)?.links).toHaveLength(
        2
      );
    });
    describe("prototype-polluting paths (the id can come from the preview frame)", () => {
      const snapshot = () =>
        JSON.stringify(store.getState().getDocumentState("test-cv-1")?.current);

      afterEach(() => {
        delete (Object.prototype as Record<string, unknown>).polluted;
      });

      it.each([
        "about_me.__proto__.polluted",
        "about_me.constructor.prototype.polluted",
        "experience.0.__proto__.polluted",
        "about_me.links.0.__proto__.polluted",
        "about_me.prototype.polluted",
        "section_metadata.summary.__proto__.polluted",
      ])("saveEdit changes nothing for %s", (path) => {
        const before = snapshot();
        // The frame starts the edit and then saves it, both with its own id.
        store.getState().startEdit("test-cv-1", path);
        store.getState().saveEdit("test-cv-1", path, "yes");

        expect(({} as Record<string, unknown>).polluted).toBeUndefined();
        expect(snapshot()).toBe(before);
      });

      it("saveEdit does not write onto a built-in function reached through an inherited name", () => {
        const path = "experience.0.hasOwnProperty.call";
        const builtIn = Object.prototype.hasOwnProperty.call;
        const before = snapshot();
        try {
          store.getState().startEdit("test-cv-1", path);
          store.getState().saveEdit("test-cv-1", path, "yes");

          expect(Object.prototype.hasOwnProperty.call).toBe(builtIn);
          expect(snapshot()).toBe(before);
        } finally {
          // Without the guard the write would outlive this test.
          Object.prototype.hasOwnProperty.call = builtIn;
        }
      });

      it("saveEdit does not set an inherited name on the document either", () => {
        const before = snapshot();
        store.getState().startEdit("test-cv-1", "experience.0.toString");
        store.getState().saveEdit("test-cv-1", "experience.0.toString", "yes");

        expect(snapshot()).toBe(before);
      });

      it("saveEdit still saves a field the entry does not hold yet", () => {
        store.getState().startEdit("test-cv-1", "experience.0.company_url");
        store.getState().saveEdit("test-cv-1", "experience.0.company_url", "https://example.com");

        const content = (store.getState().getDocumentState("test-cv-1")?.current as CvWithTemplate).preview_content;
        expect(((content?.experience as unknown as Record<string, unknown>[])[0]).company_url).toBe("https://example.com");
      });

      it("deleteElement changes nothing for a __proto__ path", () => {
        const before = snapshot();
        store.getState().deleteElement("test-cv-1", "about_me.__proto__.polluted");

        expect(({} as Record<string, unknown>).polluted).toBeUndefined();
        expect(snapshot()).toBe(before);
      });
    });
  });
});
