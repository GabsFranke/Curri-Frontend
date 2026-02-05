/**
 * Tests for parseSections utility functions
 */

import { parseSectionsFromDocument, extractCanonicalIdFromElementId } from "../parseSections";
import { CvWithTemplate } from "../../../types/cv.types";
import { SectionData } from "../../SectionList";

describe("parseSectionsFromDocument", () => {
  it("should return empty array when document is null", () => {
    const result = parseSectionsFromDocument(null);
    expect(result).toEqual([]);
  });

  it("should return empty array when profile_references is undefined", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = parseSectionsFromDocument(document);
    expect(result).toEqual([]);
  });

  it("should parse array sections correctly", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        experience: [
          { canonical_id: "exp_001", order: 0 },
          { canonical_id: "exp_002", order: 1 },
        ],
      },
      item_visibility: {
        exp_001: true,
        exp_002: false,
      },
      section_visibility: {
        experience: true,
      },
      content_overrides: {
        exp_001: {
          description: "Tailored description",
          metadata: {
            created_by: "agent",
            created_at: "2024-01-15T10:00:00Z",
          },
        },
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const resolvedContent = {
      experience: [
        { job_title: "Senior Developer", company_name: "Tech Corp" },
        { job_title: "Developer", company_name: "StartupCo" },
      ],
    };

    const result = parseSectionsFromDocument(document, resolvedContent);

    expect(result).toHaveLength(1);
    expect(result[0].sectionType).toBe("experience");
    expect(result[0].visible).toBe(true);
    expect(result[0].items).toHaveLength(2);
    
    // First item
    expect(result[0].items[0].canonical_id).toBe("exp_001");
    expect(result[0].items[0].visible).toBe(true);
    expect(result[0].items[0].hasOverride).toBe(true);
    expect(result[0].items[0].overrideMetadata?.created_by).toBe("agent");
    expect(result[0].items[0].displayName).toBe("Senior Developer at Tech Corp");
    expect(result[0].items[0].data).toEqual({ job_title: "Senior Developer", company_name: "Tech Corp" });
    
    // Second item
    expect(result[0].items[1].canonical_id).toBe("exp_002");
    expect(result[0].items[1].visible).toBe(false);
    expect(result[0].items[1].hasOverride).toBe(false);
    expect(result[0].items[1].displayName).toBe("Developer at StartupCo");
  });

  it("should parse single-item sections correctly", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        about_me: { canonical_id: "about_me_user123" },
      },
      item_visibility: {
        about_me_user123: true,
      },
      section_visibility: {
        about_me: true,
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const resolvedContent = {
      about_me: {
        name: "John",
        lastName: "Doe",
        email: "john@example.com",
      },
    };

    const result = parseSectionsFromDocument(document, resolvedContent);

    expect(result).toHaveLength(1);
    expect(result[0].sectionType).toBe("about_me");
    expect(result[0].visible).toBe(true);
    expect(result[0].items).toHaveLength(1);
    expect(result[0].items[0].canonical_id).toBe("about_me_user123");
    expect(result[0].items[0].displayName).toBe("John Doe");
    expect(result[0].items[0].data).toEqual({
      name: "John",
      lastName: "Doe",
      email: "john@example.com",
    });
  });

  it("should respect section_order when provided", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        experience: [{ canonical_id: "exp_001", order: 0 }],
        education: [{ canonical_id: "edu_001", order: 0 }],
        skills: { canonical_id: "skills_001" },
      },
      section_order: ["skills", "education", "experience"],
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = parseSectionsFromDocument(document);

    expect(result).toHaveLength(3);
    expect(result[0].sectionType).toBe("skills");
    expect(result[1].sectionType).toBe("education");
    expect(result[2].sectionType).toBe("experience");
  });

  it("should work without resolved content (backward compatibility)", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        experience: [{ canonical_id: "exp_001", order: 0 }],
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = parseSectionsFromDocument(document);

    expect(result).toHaveLength(1);
    expect(result[0].items[0].data).toEqual({});
    expect(result[0].items[0].displayName).toBe("Untitled at Unknown Company");
  });

  it("should default visibility to true when not specified", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        experience: [{ canonical_id: "exp_001", order: 0 }],
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = parseSectionsFromDocument(document);

    expect(result[0].visible).toBe(true);
    expect(result[0].items[0].visible).toBe(true);
  });

  it("should parse field visibility correctly", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        experience: [{ canonical_id: "exp_001", order: 0 }],
      },
      field_visibility: {
        exp_001: {
          job_title: true,
          company_name: true,
          end_date: false,
        },
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = parseSectionsFromDocument(document);

    const fields = result[0].items[0].fields || [];
    const endDateField = fields.find((f) => f.name === "end_date");
    const jobTitleField = fields.find((f) => f.name === "job_title");

    expect(endDateField?.visible).toBe(false);
    expect(jobTitleField?.visible).toBe(true);
  });
});

describe("extractCanonicalIdFromElementId", () => {
  it("should return nulls when document is null", () => {
    const result = extractCanonicalIdFromElementId("experience.0.description", null);
    expect(result).toEqual({
      canonicalId: null,
      fieldName: null,
      sectionType: null,
    });
  });

  it("should extract canonical_id from array section element ID", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        experience: [
          { canonical_id: "exp_001", order: 0 },
          { canonical_id: "exp_002", order: 1 },
        ],
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = extractCanonicalIdFromElementId("experience.0.description", document);

    expect(result.canonicalId).toBe("exp_001");
    expect(result.fieldName).toBe("description");
    expect(result.sectionType).toBe("experience");
  });

  it("should extract canonical_id from single-item section element ID", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        about_me: { canonical_id: "about_me_user123" },
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = extractCanonicalIdFromElementId("about_me.description", document);

    expect(result.canonicalId).toBe("about_me_user123");
    expect(result.fieldName).toBe("description");
    expect(result.sectionType).toBe("about_me");
  });

  it("should handle nested field names", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        experience: [{ canonical_id: "exp_001", order: 0 }],
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = extractCanonicalIdFromElementId("experience.0.metadata.custom_field", document);

    expect(result.canonicalId).toBe("exp_001");
    expect(result.fieldName).toBe("metadata.custom_field");
    expect(result.sectionType).toBe("experience");
  });

  it("should return null canonical_id for invalid index", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        experience: [{ canonical_id: "exp_001", order: 0 }],
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = extractCanonicalIdFromElementId("experience.5.description", document);

    expect(result.canonicalId).toBe(null);
    expect(result.fieldName).toBe("description");
    expect(result.sectionType).toBe("experience");
  });

  it("should return null for malformed element ID", () => {
    const document = {
      id: "cv_123",
      auth0_user_id: "user_123",
      profile_references: {
        experience: [{ canonical_id: "exp_001", order: 0 }],
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as CvWithTemplate;

    const result = extractCanonicalIdFromElementId("invalid", document);

    expect(result.canonicalId).toBe(null);
    expect(result.fieldName).toBe(null);
    expect(result.sectionType).toBe(null);
  });
});
