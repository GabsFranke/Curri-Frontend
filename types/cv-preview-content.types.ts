import { z } from "zod";

export const SectionMetadataSchema = z.object({
  title: z.string(),
});

export type SectionMetadataType = z.infer<typeof SectionMetadataSchema>;

export const SectionMetadataRecordSchema = z.object({
  about_me: SectionMetadataSchema.optional(),
  summary: SectionMetadataSchema.optional(),
  experience: SectionMetadataSchema.optional(),
  education: SectionMetadataSchema.optional(),
  projects: SectionMetadataSchema.optional(),
  skills: SectionMetadataSchema.optional(),
  certifications: SectionMetadataSchema.optional(),
  awards: SectionMetadataSchema.optional(),
  publications: SectionMetadataSchema.optional(),
  volunteer_experience: SectionMetadataSchema.optional(),
  languages: SectionMetadataSchema.optional(),
});

export type SectionMetadataRecord = z.infer<typeof SectionMetadataRecordSchema>;

export const AboutMeSchema = z.object({
  full_name: z.string(),
  target_job_title: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  links: z
    .array(z.object({ key: z.string(), value: z.string() }))
    .optional()
    .describe("A list of social or professional links."),
});

export const ExperienceItemSchema = z.object({
  id: z.string().optional(),
  job_title: z.string(),
  company_name: z.string(),
  location: z.string().optional(),
  start_date: z.string(), // Consider more specific date validation if needed
  end_date: z.string(), // e.g., "YYYY-MM", "Month YYYY", or "Present"
  description: z.string(),
  highlights: z.array(z.string()).optional(),
});

export const EducationItemSchema = z.object({
  id: z.string().optional(),
  institution_name: z.string(),
  degree_name: z.string(),
  field_of_study: z.string().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  gpa: z.string().optional(),
  description: z.string().optional(),
});

export const ProjectItemSchema = z.object({
  id: z.string().optional(),
  project_name: z.string(),
  role: z.string().optional(),
  project_url: z.string().optional(),
  repository_url: z.string().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  description: z.string(),
  technologies_used: z.array(z.string()).optional(),
  highlights: z.array(z.string()).optional(),
});

export const SkillCategorySchema = z.object({
  id: z.string().optional(),
  category_name: z.string(),
  skill_list: z.array(z.string()),
});

export const SkillsSchema = z.object({
  summary_text: z.string().optional(),
  categorized: z.array(SkillCategorySchema).optional(),
});

export const CertificationItemSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  issuing_organization: z.string(),
  credential_id: z.string().optional(),
  credential_url: z.string().optional(),
  date_obtained: z.string().optional(),
  expiration_date: z.string().optional(),
});

export const AwardItemSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  awarding_body: z.string(),
  date_awarded: z.string().optional(),
  description: z.string().optional(),
});

export const PublicationItemSchema = z.object({
  id: z.string().optional(),
  title: z.string(),
  publisher_or_conference: z.string(),
  publication_date: z.string(),
  url: z.string().optional(),
  description: z.string().optional(),
});

export const VolunteerExperienceItemSchema = z.object({
  id: z.string().optional(),
  organization_name: z.string(),
  role: z.string(),
  cause: z.string().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  description: z.string(),
  highlights: z.array(z.string()).optional(),
});

export const LanguageItemSchema = z.object({
  id: z.string().optional(),
  language_name: z.string(),
  proficiency: z.string(), // e.g., "Native", "Fluent", "Conversational"
});

export const CvPreviewContentSchema = z.object({
  about_me: AboutMeSchema,
  summary: z.string(),
  experience: z.array(ExperienceItemSchema),
  education: z.array(EducationItemSchema),
  projects: z.array(ProjectItemSchema).optional(),
  skills: SkillsSchema,
  certifications: z.array(CertificationItemSchema).optional(),
  awards: z.array(AwardItemSchema).optional(),
  publications: z.array(PublicationItemSchema).optional(),
  volunteer_experience: z.array(VolunteerExperienceItemSchema).optional(),
  languages: z.array(LanguageItemSchema).optional(),
});

export type CvPreviewContentType = z.infer<typeof CvPreviewContentSchema>;
