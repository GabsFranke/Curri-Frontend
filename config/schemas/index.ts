/**
 * Schema Barrel Export
 * 
 * Central export point for all profile section schemas.
 * Import schemas from here to ensure consistency across the application.
 * 
 * @example
 * import { experienceSchema } from '@/config/schemas';
 * 
 */

// Experience (list type)
export { experienceSchema } from './experience.schema';
export type { ExperienceItem } from '@/types/cv-content.types';

// About Me (single type)
export { aboutMeSchema } from './aboutMe.schema';
export type { AboutMeItem } from './aboutMe.schema';

// Education (list type)
export { educationSchema } from './education.schema';
export type { EducationItem } from './education.schema';

// Skills (list type)
export { skillsSchema } from './skills.schema';
export type { SkillItem } from './skills.schema';

// Skills Summary (single type)
export { skillsSummarySchema } from './skillsSummary.schema';
export type { SkillsSummaryItem } from './skillsSummary.schema';

// Certifications (list type)
export { certificationsSchema } from './certifications.schema';
export type { CertificationItem } from './certifications.schema';

// Projects (list type)
export { projectsSchema } from './projects.schema';
export type { ProjectItem } from './projects.schema';

// Publications (list type)
export { publicationsSchema } from './publications.schema';
export type { PublicationItem } from './publications.schema';

// Awards (list type)
export { awardsSchema } from './awards.schema';
export type { AwardItem } from './awards.schema';

// Volunteer Experience (list type)
export { volunteerExperienceSchema } from './volunteerExperience.schema';
export type { VolunteerExperienceItem } from './volunteerExperience.schema';

/**
 * Schema registry
 * 
 * Map of section IDs to their schemas.
 * Used for dynamic schema lookup.
 */
export const schemaRegistry = {
  aboutMe: () => import('./aboutMe.schema').then((m) => m.aboutMeSchema),
  experience: () => import('./experience.schema').then((m) => m.experienceSchema),
  education: () => import('./education.schema').then((m) => m.educationSchema),
  skills: () => import('./skills.schema').then((m) => m.skillsSchema),
  skillsSummary: () => import('./skillsSummary.schema').then((m) => m.skillsSummarySchema),
  certifications: () => import('./certifications.schema').then((m) => m.certificationsSchema),
  projects: () => import('./projects.schema').then((m) => m.projectsSchema),
  publications: () => import('./publications.schema').then((m) => m.publicationsSchema),
  awards: () => import('./awards.schema').then((m) => m.awardsSchema),
  volunteerExperience: () => import('./volunteerExperience.schema').then((m) => m.volunteerExperienceSchema),
};

/**
 * Get schema by section ID
 * 
 * @param sectionId - Section identifier
 * @returns Promise resolving to the schema
 */
export async function getSchema(sectionId: string) {
  const loader = schemaRegistry[sectionId as keyof typeof schemaRegistry];
  if (!loader) {
    throw new Error(`Schema not found for section: ${sectionId}`);
  }
  return loader();
}

/**
 * Get all available schema IDs
 * 
 * @returns Array of section IDs
 */
export function getAvailableSchemas(): string[] {
  return Object.keys(schemaRegistry);
}
