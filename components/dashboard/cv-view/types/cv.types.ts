import { StyleVariables } from "@/types";
import type { Seniority } from "@/types/jobs.types";

// Corresponds to the CvStatus enum in backend/prisma/schema.prisma
export enum CvStatus {
  DRAFT = "DRAFT",
  PREVIEW_READY = "PREVIEW_READY",
  FINALIZED = "FINALIZED",
  ARCHIVED = "ARCHIVED",
  ERROR = "ERROR",
}

// The backend's ROLE_CATEGORIES (job-requirements.types.ts)
export type CvRoleCategory =
  | "frontend"
  | "backend"
  | "fullstack"
  | "mobile"
  | "data"
  | "ml_ai"
  | "devops_platform"
  | "security"
  | "qa"
  | "design"
  | "product"
  | "engineering_management"
  | "other";

// Corresponds to the DetailedTemplateDto in backend/src/cv/dto/cv.dto.ts
// Note: Backend sends actual database field names, not DTO field names
export interface DetailedTemplate {
  id: string;
  name: string;
  style_variables: StyleVariables;
}

// Corresponds to the CvMetadataDto in backend/src/cv/dto/cv.dto.ts
export interface CvMetadata {
  id: string;
  auth0_user_id: string;
  cv_name?: string;
  chat_session_id?: string;
  status?: CvStatus;
  template_id?: string;
  job_description?: string;
  job_title?: string;
  company_name?: string;
  job_post_url?: string;
  preview_content?: Record<string, unknown>;
  pdf_storage_location_key?: string;
  is_favorite?: boolean;
  style_overrides?: Partial<StyleVariables>;
  error_message?: string;
  section_visibility?: Record<string, boolean>;
  /** Section keys in the order the user put them; the others follow in the template's order. */
  section_order?: string[];
  section_metadata?: SectionMetadataRecord;
  created_at: Date;
  updated_at: Date;
  // New fields for advanced CV management
  version?: string;
  notes?: string;
  thumbnail_storage_location_key?: string;
  thumbnailUrl?: string; // Signed URL included in list responses
  tags?: string[];
  last_downloaded_at?: Date;
  application_count?: number;
  // Target role facets, set when the CV is created or its job title changes.
  // Null (or absent, from an older backend) means not classified.
  seniority?: Seniority | null;
  role_category?: CvRoleCategory | null;
}

// Define the valid section keys
type ValidSectionKey =
  | "about_me"
  | "summary"
  | "experience"
  | "education"
  | "projects"
  | "skills"
  | "certifications"
  | "awards"
  | "publications"
  | "volunteer_experience"
  | "languages";

// Define the structure for individual section metadata
export interface SectionMetadata {
  title: string;
}

// Define the section metadata object with restricted keys
export type SectionMetadataRecord = {
  [key in ValidSectionKey]?: SectionMetadata;
} & {
  [key: string]: SectionMetadata | undefined; // Allow indexing with any string for runtime flexibility
};

// Corresponds to the CvWithTemplateDto in backend/src/cv/dto/cv.dto.ts
export type CvWithTemplate = CvMetadata & {
  template?: DetailedTemplate;
  /** The Jobs posting the CV was tailored for (or sent to, when it was sent to just one); null when none. */
  posting_id?: string | null;
};

// Corresponds to the PaginatedCvMetadataListDto in backend/src/cv/dto/cv.dto.ts
export interface PaginatedCvList {
  data: CvMetadata[];
  total: number;
  limit: number;
  page: number;
  totalPages: number;
}

import { DocumentData } from "@/store/documentEditingStore/types";
export function isCvWithTemplate(
  document: DocumentData | null | undefined
): document is DocumentData<CvWithTemplate> {
  return (
    document !== null &&
    typeof document === "object" &&
    "template" in document &&
    "style_overrides" in document &&
    "section_visibility" in document &&
    "status" in document &&
    document.status !== undefined
  );
}
