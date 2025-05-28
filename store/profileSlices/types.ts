// Common type for highlighted items within a profile section
export interface HighlightItem {
  id: string; // UUID for the highlight itself
  text: string;
  metadata?: any; // Optional AI-generated metadata for the highlight
}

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
  highlights?: HighlightItem[] | null;
}

export interface SkillsSummaryData {
  description: string;
  metadata?: any | null;
  highlights?: HighlightItem[] | null;
}

// --- List-Item Section Data Types ---

export interface ExperienceItem {
  id: string; // UUID
  jobTitle: string;
  companyName: string;
  location?: string | null;
  startDate?: string | null; // ISO string or formatted date string
  endDate?: string | null; // ISO string, formatted date string, or 'Present'
  description: string; // Changed from description? to description: string based on existing profileStore
  display_order: number; // Renamed from 'order' for consistency with other new types
  metadata?: any | null;
  highlights?: HighlightItem[] | null;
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
  highlights?: HighlightItem[] | null;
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
  highlights?: HighlightItem[] | null;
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
  highlights?: HighlightItem[] | null;
}

export interface AwardItem {
  id: string;
  title: string;
  awarder?: string | null;
  date?: string | null;
  description?: string | null;
  display_order: number;
  metadata?: any | null;
  highlights?: HighlightItem[] | null;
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
  highlights?: HighlightItem[] | null;
}
