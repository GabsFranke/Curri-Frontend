// This file mirrors the backend schema at backend/src/agent/schemas/cv-preview-content.schema.ts
import { SectionMetadataRecord } from "@/components/features/cv-view/types/cv.types";

export interface PersonalDetails {
  full_name?: string;
  target_job_title?: string;
  email?: string;
  phone?: string;
  address?: string;
  linkedin_url?: string;
  github_url?: string;
  portfolio_url?: string;
  website_url?: string;
}

export interface ExperienceItem {
  id?: string;
  job_title?: string;
  company_name?: string;
  location?: string;
  start_date?: string;
  end_date?: string;
  description?: string;
  highlights?: string[];
}

export interface EducationItem {
  id?: string;
  institution_name?: string;
  degree_name?: string;
  field_of_study?: string;
  start_date?: string;
  end_date?: string;
  gpa?: string;
  description?: string;
}

export interface ProjectItem {
  id?: string;
  project_name?: string;
  role?: string;
  project_url?: string;
  repository_url?: string;
  start_date?: string;
  end_date?: string;
  description?: string;
  technologies_used?: string[];
  highlights?: string[];
}

export interface SkillCategory {
  id?: string;
  category_name?: string;
  skill_list?: string[];
}

export interface Skills {
  summary_text?: string;
  categorized?: SkillCategory[];
}

export interface CertificationItem {
  id?: string;
  name?: string;
  issuing_organization?: string;
  credential_id?: string;
  credential_url?: string;
  date_obtained?: string;
  expiration_date?: string;
}

export interface AwardItem {
  id?: string;
  name?: string;
  awarding_body?: string;
  date_awarded?: string;
  description?: string;
}

export interface PublicationItem {
  id?: string;
  title?: string;
  publisher_or_conference?: string;
  publication_date?: string;
  url?: string;
  description?: string;
}

export interface VolunteerExperienceItem {
  id?: string;
  organization_name?: string;
  role?: string;
  cause?: string;
  start_date?: string;
  end_date?: string;
  description?: string;
  highlights?: string[];
}

export interface LanguageItem {
  id?: string;
  language_name?: string;
  proficiency?: string;
}

export interface CustomSectionObject {
  title?: string;
  description?: string;
  date?: string;
}

export interface CustomSection {
  id?: string;
  section_title?: string;
  section_content_type?: "text" | "list_of_strings" | "list_of_objects";
  content_text?: string;
  content_list?: string[];
  content_objects?: CustomSectionObject[];
}

export interface CvPreviewContentType {
  about_me?: PersonalDetails;
  summary?: string;
  experience?: ExperienceItem[];
  education?: EducationItem[];
  projects?: ProjectItem[];
  skills?: Skills;
  certifications?: CertificationItem[];
  awards?: AwardItem[];
  publications?: PublicationItem[];
  volunteer_experience?: VolunteerExperienceItem[];
  languages?: LanguageItem[];
  section_metadata?: SectionMetadataRecord; // Added for editable section titles
}
