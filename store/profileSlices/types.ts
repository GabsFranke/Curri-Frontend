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

// --- DTOs for API Communication (Experience Section) ---

// Used when sending data to the backend to create a new experience item.
export interface CreateExperienceItemDto {
  job_title: string;
  company_name: string;
  location?: string | null;
  start_date: string;
  end_date?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

// Used when sending data to the backend to update an existing experience item.
// All fields are optional for partial updates.
export interface UpdateExperienceItemDto {
  id: string;
  job_title?: string;
  company_name?: string;
  location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  description?: string | null;
  display_order?: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

// --- DTOs for API Communication (Education Section) ---

// Used when sending data to the backend to create a new education item.
export interface CreateEducationItemDto {
  institution_name: string;
  degree_name?: string | null;
  field_of_study?: string | null;
  start_date?: string | null; // ISO string
  end_date?: string | null; // ISO string
  grade?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

// Used when sending data to the backend to update an existing education item.
// All fields are optional for partial updates.
export interface UpdateEducationItemDto {
  institution_name?: string;
  degree_name?: string | null;
  field_of_study?: string | null;
  start_date?: string | null; // ISO string
  end_date?: string | null; // ISO string
  grade?: string | null;
  description?: string | null;
  display_order?: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

// --- DTOs for API Communication (Skills Section) ---

// Used when sending data to the backend to create a new skill item.
export interface CreateSkillItemDto {
  skill_name: string;
  category?: string | null;
  proficiency?: string | null;
  display_order: number;
}

// Used when sending data to the backend to update an existing skill item.
// All fields are optional for partial updates.
export interface UpdateSkillItemDto {
  skill_name?: string;
  category?: string | null;
  proficiency?: string | null;
  display_order?: number;
}

// --- DTOs for API Communication (Certifications Section) ---

// Used when sending data to the backend to create a new certification item.
export interface CreateCertificationItemDto {
  name: string;
  issuing_organization: string;
  issue_date?: string | null; // ISO string
  expiration_date?: string | null; // ISO string
  credential_id?: string | null;
  credential_url?: string | null;
  display_order: number;
}

// Used when sending data to the backend to update an existing certification item.
// All fields are optional for partial updates.
export interface UpdateCertificationItemDto {
  name?: string;
  issuing_organization?: string;
  issue_date?: string | null; // ISO string
  expiration_date?: string | null; // ISO string
  credential_id?: string | null;
  credential_url?: string | null;
  display_order?: number;
}
// --- DTOs for API Communication (Projects Section) ---

// Used when sending data to the backend to create a new project item.
export interface CreateProjectItemDto {
  project_name: string;
  role?: string | null;
  project_url?: string | null;
  description?: string | null;
  display_order?: number; // Handled by slice for new items, but backend DTO allows it.
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

// Used when sending data to the backend to update an existing project item.
// All fields are optional for partial updates. 'id' is used to identify the item.
export interface UpdateProjectItemDto {
  project_name?: string;
  role?: string | null;
  project_url?: string | null;
  description?: string | null;
  display_order?: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}
// --- DTOs for API Communication (Publications Section) ---

export interface CreatePublicationItemDto {
  title: string;
  publisher?: string | null;
  publication_date?: string | null; // Consider ISO date string
  url?: string | null;
  description?: string | null;
  // display_order will be handled by the slice/backend logic for new items
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}

export interface UpdatePublicationItemDto {
  title?: string;
  publisher?: string | null;
  publication_date?: string | null; // Consider ISO date string
  url?: string | null;
  description?: string | null;
  display_order?: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
}
// --- DTOs for API Communication (Awards Section) ---

// Used when sending data to the backend to create a new award item.
// Corresponds to backend's CreateAwardItemDto
export interface CreateAwardDto {
  title: string;
  awarder?: string | null;
  date?: string | null; // ISO string
  description?: string | null;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null;
  // display_order is handled by backend service if not provided
}

// Used when sending data to the backend to update an existing award item.
// Corresponds to backend's UpdateAwardItemDto
export interface UpdateAwardDto {
  title?: string;
  awarder?: string | null;
  date?: string | null; // ISO string
  description?: string | null;
  display_order?: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null; // Reverted to string[] to align with Prisma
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

// --- DTOs for API Communication (Volunteer Experience Section) ---

// Used when sending data to the backend to create a new volunteer experience item.
// Assuming backend now expects string[] for highlights for this section
export interface CreateVolunteerExperienceItemDto {
  organization: string;
  role: string;
  cause?: string | null;
  start_date?: string | null; // ISO 8601 date string
  end_date?: string | null; // ISO 8601 date string or null
  description?: string | null;
  display_order: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null; // Array of strings
}

// Used when sending data to the backend to update an existing volunteer experience item.
// Assuming backend now expects string[] for highlights for this section
export interface UpdateVolunteerExperienceItemDto {
  organization?: string;
  role?: string;
  cause?: string | null;
  start_date?: string | null; // ISO 8601 date string
  end_date?: string | null; // ISO 8601 date string or null
  description?: string | null;
  display_order?: number;
  metadata?: Record<string, unknown> | null;
  highlights?: string[] | null; // Array of strings
}
