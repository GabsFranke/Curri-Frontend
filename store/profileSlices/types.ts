/**
 * Generic state structure for any profile section.
 * @template T The type of the data held by the section.
 */
export interface ImportSuggestions<T> {
  newItems: T[];
  updatedItems: T[];
}

export interface ProfileSectionState<T> {
  workingCopy: T;
  persistedSnapshot: T;
  persistedSuggestions?: T | null; // DEPRECATED: To be replaced by importSuggestions
  importSuggestions: ImportSuggestions<T extends (infer U)[] ? U : T>;
  isLoading: boolean;
  error?: string | null;
  isDirty: boolean;
  hasActiveSuggestions: boolean;
  isItemModalOpen?: boolean;
  editingItemId?: string | null;
}

export interface ProfileLink {
  key: string;
  value: string;
}

export interface AboutMeData {
  name: string;
  lastName: string;
  location?: string | null;
  email?: string | null;
  phone?: string | null;
  description: string;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
  links?: ProfileLink[] | null;
}

export interface SkillsSummaryData {
  description: string;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

export interface ExperienceItem {
  id: string; // UUID
  job_title: string;
  company_name: string;
  location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  description: string;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

export interface EducationItem {
  id: string;
  institution_name: string;
  degree_name?: string | null;
  field_of_study?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  grade?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

export interface SkillItem {
  id: string;
  skill_name: string;
  category?: string | null;
  proficiency?: string | null;
  display_order: number;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuing_organization: string;
  issue_date?: string | null;
  expiration_date?: string | null;
  credential_id?: string | null;
  credential_url?: string | null;
  display_order: number;
}

export interface ProjectItem {
  id: string;
  project_name: string;
  role?: string | null;
  project_url?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

export interface PublicationItem {
  id: string;
  title: string;
  publisher?: string | null;
  publication_date?: string | null;
  url?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

export interface AwardItem {
  id: string;
  title: string;
  awarder?: string | null;
  date?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

export interface VolunteerExperienceItem {
  id: string;
  organization: string;
  role: string;
  cause?: string | null;
  start_date?: string | null; // ISO 8601 string or null
  end_date?: string | null; // ISO 8601 string or null
  description?: string | null;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null; // Reverted to string[] to align with Prisma
}

import {
  CreateAwardDto,
  UpdateAwardDto,
} from "@/lib/validation/schemas/awardSchema";
import {
  CreateCertificationItemDto,
  UpdateCertificationItemDto,
} from "@/lib/validation/schemas/certificationSchema";
import {
  CreateEducationItemDto,
  UpdateEducationItemDto,
} from "@/lib/validation/schemas/educationSchema";
import {
  CreateExperienceItemDto,
  UpdateExperienceItemDto,
} from "@/lib/validation/schemas/experienceSchema";
import {
  CreateProjectItemDto,
  UpdateProjectItemDto,
} from "@/lib/validation/schemas/projectSchema";
import {
  CreatePublicationItemDto,
  UpdatePublicationItemDto,
} from "@/lib/validation/schemas/publicationSchema";
import {
  CreateSkillItemDto,
  UpdateSkillItemDto,
} from "@/lib/validation/schemas/skillSchema";
import {
  CreateVolunteerExperienceItemDto,
  UpdateVolunteerExperienceItemDto,
} from "@/lib/validation/schemas/volunteerExperienceSchema";

export interface BulkUpdateAwardsPayload {
  itemsToCreate: CreateAwardDto[];
  itemsToUpdate: UpdateAwardDto[];
  itemIdsToDelete: string[];
}

export interface BulkUpdateCertificationsPayload {
  itemsToCreate: CreateCertificationItemDto[];
  itemsToUpdate: UpdateCertificationItemDto[];
  itemIdsToDelete: string[];
}

export interface BulkUpdateEducationPayload {
  itemsToCreate: CreateEducationItemDto[];
  itemsToUpdate: UpdateEducationItemDto[];
  itemIdsToDelete: string[];
}

export interface BulkUpdateExperiencePayload {
  itemsToCreate: CreateExperienceItemDto[];
  itemsToUpdate: UpdateExperienceItemDto[];
  itemIdsToDelete: string[];
}

export interface BulkUpdateProjectsPayload {
  itemsToCreate: CreateProjectItemDto[];
  itemsToUpdate: UpdateProjectItemDto[];
  itemIdsToDelete: string[];
}

export interface BulkUpdatePublicationsPayload {
  itemsToCreate: CreatePublicationItemDto[];
  itemsToUpdate: UpdatePublicationItemDto[];
  itemIdsToDelete: string[];
}

export interface BulkUpdateSkillsPayload {
  itemsToCreate: CreateSkillItemDto[];
  itemsToUpdate: UpdateSkillItemDto[];
  itemIdsToDelete: string[];
}

export interface BulkUpdateVolunteerExperiencePayload {
  itemsToCreate: CreateVolunteerExperienceItemDto[];
  itemsToUpdate: UpdateVolunteerExperienceItemDto[];
  itemIdsToDelete: string[];
}
