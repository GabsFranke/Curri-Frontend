/**
 * Configuration for available CV sections
 * 
 * This file defines all available CV sections with their display properties,
 * descriptions, and requirements. This centralized configuration makes it easy
 * to modify section definitions and ensures consistency across the application.
 */

export interface CVSectionConfig {
  key: string;
  label: string;
  description: string;
  required: boolean;
}

/**
 * Available CV sections with their display labels and descriptions
 */
export const CV_SECTIONS: CVSectionConfig[] = [
  {
    key: "about_me",
    label: "About Me / Personal Details",
    description: "Contact information and personal details",
    required: true,
  },
  {
    key: "summary",
    label: "Professional Summary",
    description: "Brief overview of professional background",
    required: false,
  },
  {
    key: "experience",
    label: "Work Experience",
    description: "Professional work history",
    required: true,
  },
  {
    key: "education",
    label: "Education",
    description: "Educational background and qualifications",
    required: false,
  },
  {
    key: "projects",
    label: "Projects",
    description: "Professional and personal projects",
    required: false,
  },
  {
    key: "skills",
    label: "Skills",
    description: "Technical and soft skills",
    required: false,
  },
  {
    key: "certifications",
    label: "Certifications",
    description: "Professional certifications and licenses",
    required: false,
  },
  {
    key: "awards",
    label: "Awards & Honors",
    description: "Professional awards and recognition",
    required: false,
  },
  {
    key: "publications",
    label: "Publications",
    description: "Research papers, articles, and publications",
    required: false,
  },
  {
    key: "volunteer_experience",
    label: "Volunteer Experience",
    description: "Volunteer work and community service",
    required: false,
  },
  {
    key: "languages",
    label: "Languages",
    description: "Language proficiency",
    required: false,
  },
];

/**
 * Helper function to get section by key
 */
export const getSectionByKey = (key: string): CVSectionConfig | undefined => {
  return CV_SECTIONS.find(section => section.key === key);
};

/**
 * Helper function to get required sections
 */
export const getRequiredSections = (): CVSectionConfig[] => {
  return CV_SECTIONS.filter(section => section.required);
};

/**
 * Helper function to get optional sections
 */
export const getOptionalSections = (): CVSectionConfig[] => {
  return CV_SECTIONS.filter(section => !section.required);
};
