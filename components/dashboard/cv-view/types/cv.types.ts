import { StyleVariables } from "@/types";

// Corresponds to the CvStatus enum in backend/prisma/schema.prisma
export enum CvStatus {
  DRAFT = "DRAFT",
  PREVIEW_READY = "PREVIEW_READY",
  FINALIZED = "FINALIZED",
  ARCHIVED = "ARCHIVED",
  ERROR = "ERROR",
}

// Corresponds to the DetailedTemplateDto in backend/src/cv/dto/cv.dto.ts
// Note: Backend sends actual database field names, not DTO field names
export interface DetailedTemplate {
  id: string;
  name: string;
  html_template: string;
  base_css: string;
  style_variables: StyleVariables;
}

// Corresponds to the CvMetadataDto in backend/src/cv/dto/cv.dto.ts
export interface CvMetadata {
  id: string;
  auth0_user_id: string;
  cv_name?: string | null | undefined;
  chat_session_id?: string | null;
  status?: CvStatus;
  template_id?: string;
  job_description?: string | null;
  job_title?: string | null;
  company_name?: string | null;
  job_post_url?: string | null;
  preview_content?: Record<string, unknown> | null;
  pdf_storage_location_key?: string | null;
  is_favorite?: boolean;
  style_overrides?: Partial<StyleVariables>;
  error_message?: string | null;
  section_visibility?: Record<string, boolean>;
  section_metadata?: SectionMetadataRecord;
  created_at: Date;
  updated_at: Date;
  // New fields for advanced CV management
  version?: string | null;
  notes?: string | null;
  thumbnail_storage_location_key?: string | null;
  tags?: string[];
  last_downloaded_at?: Date | null;
  application_count?: number;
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
