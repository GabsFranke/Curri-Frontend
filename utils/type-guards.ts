import {
  CvPreviewContentType,
  ExperienceItem,
  EducationItem,
  ProjectItem,
  SkillCategory,
  CertificationItem,
  AwardItem,
  PublicationItem,
  VolunteerExperienceItem,
  LanguageItem,
  PersonalDetails,
  Skills,
} from "@/types/cv-content.types";

// Type guard for array sections
export function isArraySectionKey(
  key: keyof CvPreviewContentType
): key is
  | "experience"
  | "education"
  | "projects"
  | "certifications"
  | "awards"
  | "publications"
  | "volunteer_experience"
  | "languages" {
  return [
    "experience",
    "education",
    "projects",
    "certifications",
    "awards",
    "publications",
    "volunteer_experience",
    "languages",
  ].includes(key);
}

// Type guard for object sections
export function isObjectSectionKey(
  key: keyof CvPreviewContentType
): key is "about_me" | "skills" {
  return ["about_me", "skills"].includes(key);
}

// Type guard for primitive sections (direct string properties)
export function isPrimitiveSectionKey(
  key: keyof CvPreviewContentType
): key is "summary" {
  return ["summary"].includes(key);
}

// Type for array item types
export type ArrayItemType =
  | ExperienceItem
  | EducationItem
  | ProjectItem
  | CertificationItem
  | AwardItem
  | PublicationItem
  | VolunteerExperienceItem
  | LanguageItem;

// Type for object item types
export type ObjectItemType = PersonalDetails | Skills;

// Type guard to check if a value is an array of a specific item type
export function isArrayOfType<T>(
  value: unknown,
  check: (item: unknown) => item is T
): value is T[] {
  return Array.isArray(value) && value.every(check);
}

// Individual item type guards
export function isExperienceItem(item: unknown): item is ExperienceItem {
  return (
    typeof item === "object" &&
    item !== null &&
    ("job_title" in item || "company_name" in item)
  );
}

export function isEducationItem(item: unknown): item is EducationItem {
  return (
    typeof item === "object" &&
    item !== null &&
    ("institution_name" in item || "degree_name" in item)
  );
}

export function isProjectItem(item: unknown): item is ProjectItem {
  return (
    typeof item === "object" &&
    item !== null &&
    ("project_name" in item || "role" in item)
  );
}

export function isSkillCategory(item: unknown): item is SkillCategory {
  return (
    typeof item === "object" &&
    item !== null &&
    ("category_name" in item || "skill_list" in item)
  );
}

export function isCertificationItem(item: unknown): item is CertificationItem {
  return (
    typeof item === "object" &&
    item !== null &&
    ("name" in item || "issuing_organization" in item)
  );
}

export function isAwardItem(item: unknown): item is AwardItem {
  return (
    typeof item === "object" &&
    item !== null &&
    ("name" in item || "awarding_body" in item)
  );
}

export function isPublicationItem(item: unknown): item is PublicationItem {
  return (
    typeof item === "object" &&
    item !== null &&
    ("title" in item || "publisher_or_conference" in item)
  );
}

export function isVolunteerExperienceItem(
  item: unknown
): item is VolunteerExperienceItem {
  return (
    typeof item === "object" &&
    item !== null &&
    ("organization_name" in item || "role" in item)
  );
}

export function isLanguageItem(item: unknown): item is LanguageItem {
  return (
    typeof item === "object" &&
    item !== null &&
    ("language_name" in item || "proficiency" in item)
  );
}

// Helper function for type-safe property setting
export function setProperty<T extends object, K extends keyof T>(
  obj: T,
  key: K,
  value: unknown
) {
  const targetType = typeof obj[key];
  if (targetType === "number") {
    obj[key] = Number(value) as T[K];
  } else if (targetType === "boolean") {
    obj[key] = (value === "true") as T[K];
  } else if (targetType === "string") {
    obj[key] = String(value) as T[K];
  } else {
    obj[key] = value as T[K];
  }
}

// Generic type guards
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isString(value: unknown): value is string {
  return typeof value === "string";
}
