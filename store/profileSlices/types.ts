// Generic state structure for any profile section
export interface ProfileSectionState<T> {
  workingCopy: T; // For single-entry sections or T[] for list-based sections
  persistedSnapshot: T; // For single-entry sections or T[] for list-based sections
  isDirty: boolean;
  isLoading: boolean;
  error?: string | null;
}

// --- Single-Entry Section Data Types ---

export interface AboutMeData {
  description: string;
  metadata?: any | null;
  highlights?: string[] | null;
}

export interface SkillsSummaryData {
  description: string;
  metadata?: any | null;
  highlights?: string[] | null;
}

// --- List-Item Section Data Types ---

export interface ExperienceItem {
  id: string; // UUID
  job_title: string;
  company_name: string;
  location?: string | null;
  startDate?: string | null; // ISO string or formatted date string
  endDate?: string | null; // ISO string, formatted date string, or 'Present'
  description: string; // Changed from description? to description: string based on existing profileStore
  display_order: number; // Renamed from 'order' for consistency with other new types
  metadata?: any | null;
  highlights?: string[] | null;
}

export interface EducationItem {
  id: string;
  institution_name: string;
  degree_name?: string | null;
  fieldOfStudy?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  grade?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: any | null;
  highlights?: string[] | null;
}

export interface SkillItem {
  id: string;
  skillName: string;
  category?: string | null;
  proficiency?: string | null;
  display_order: number;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuingOrganization: string;
  issueDate?: string | null;
  expirationDate?: string | null;
  credentialId?: string | null;
  credentialUrl?: string | null;
  display_order: number;
}

export interface ProjectItem {
  id: string;
  projectName: string;
  role?: string | null;
  projectUrl?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: any | null;
  highlights?: string[] | null;
}

export interface PublicationItem {
  id: string;
  title: string;
  publisher?: string | null;
  publicationDate?: string | null;
  url?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: any | null;
  highlights?: string[] | null;
}

export interface AwardItem {
  id: string;
  title: string;
  awarder?: string | null;
  date?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: any | null;
  highlights?: string[] | null;
}

// --- DTOs for API Communication (Experience Section) ---

// Based on backend/src/profile-data/dto/create-experience-item.dto.ts
// Used when sending data to the backend to create a new experience item.
export interface CreateExperienceItemDto {
  job_title: string;
  company_name: string;
  location?: string | null; // Keep consistent with ExperienceItem for form data
  startDate: string; // Backend requires this as string
  endDate?: string | null; // Keep consistent with ExperienceItem
  description?: string | null; // Backend DTO has this as optional
  display_order: number; // Frontend ExperienceItem requires, backend DTO optional
  metadata?: any | null; // Keep consistent with ExperienceItem
  highlights?: string[] | null; // Keep consistent with ExperienceItem
}

// Based on backend/src/profile-data/dto/update-experience-item.dto.ts
// Used when sending data to the backend to update an existing experience item.
// All fields are optional for partial updates.
export interface UpdateExperienceItemDto {
  job_title?: string;
  company_name?: string;
  location?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  description?: string | null;
  display_order?: number;
  metadata?: any | null;
  highlights?: string[] | null;
}

export interface VolunteerExperienceItem {
  id: string;
  organization: string;
  role: string;
  cause?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: any | null;
  highlights?: string[] | null;
}
