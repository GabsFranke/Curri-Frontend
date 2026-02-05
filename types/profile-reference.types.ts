/**
 * Type definitions for the CV Profile Reference System (Frontend)
 *
 * These types mirror the backend types and define the structure of JSON fields
 * in the CvMetadata table that implement the reference-based architecture.
 */

/**
 * Profile reference structure for a single item
 */
export interface ProfileReference {
  canonical_id: string;
  order: number;
}

/**
 * Profile references structure mapping sections to their referenced items
 */
export interface ProfileReferences {
  about_me?: { canonical_id: string };
  summary?: { canonical_id: string };
  experience?: ProfileReference[];
  education?: ProfileReference[];
  skills?: { canonical_id: string };
  projects?: ProfileReference[];
  certifications?: ProfileReference[];
  awards?: ProfileReference[];
  publications?: ProfileReference[];
  volunteer_experience?: ProfileReference[];
  languages?: ProfileReference[];
}

/**
 * Item visibility mapping canonical_ids to boolean visibility flags
 */
export interface ItemVisibility {
  [canonical_id: string]: boolean;
}

/**
 * Field visibility mapping canonical_ids and field names to boolean visibility flags
 */
export interface FieldVisibility {
  [canonical_id: string]: {
    [field_name: string]: boolean;
  };
}

/**
 * Section visibility mapping section types to boolean visibility flags
 */
export interface SectionVisibility {
  [section_type: string]: boolean;
}

/**
 * Metadata for content overrides
 */
export interface OverrideMetadata {
  created_by: "agent" | "user";
  created_at: string; // ISO 8601 timestamp
  agent_type?: string; // e.g., "cv_assembler", "job_analyst"
}

/**
 * Content override for a single item
 */
export interface ContentOverride {
  [key: string]: unknown; // Flexible structure matching item data
  metadata: OverrideMetadata;
}

/**
 * Content overrides mapping canonical_ids to override data
 */
export interface ContentOverrides {
  [canonical_id: string]: ContentOverride;
}

/**
 * Section order array defining the display sequence of sections
 */
export type SectionOrder = string[];

/**
 * Default section order for new CVs
 */
export const DEFAULT_SECTION_ORDER: SectionOrder = [
  "about_me",
  "summary",
  "experience",
  "skills",
  "education",
  "projects",
  "certifications",
  "awards",
  "publications",
  "volunteer_experience",
  "languages",
];

/**
 * Essential sections that should be visible by default in new CVs
 */
export const ESSENTIAL_SECTIONS = [
  "about_me",
  "summary",
  "experience",
  "education",
  "skills",
];

/**
 * Default section visibility for new CVs
 */
export const DEFAULT_SECTION_VISIBILITY: SectionVisibility = {
  about_me: true,
  summary: true,
  experience: true,
  education: true,
  skills: true,
  projects: false,
  certifications: false,
  awards: false,
  publications: false,
  volunteer_experience: false,
  languages: false,
};
