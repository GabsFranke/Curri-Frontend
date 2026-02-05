/**
 * Utility functions for parsing CV structure data into SectionData format
 * for the CV Structure Editor
 */

import { SectionData, ItemData, FieldData } from "../SectionList";
import { CvWithTemplate } from "../../types/cv.types";
import type {
  ProfileReference,
  ProfileReferences,
  ItemVisibility,
  FieldVisibility,
  SectionVisibility,
  ContentOverrides,
  OverrideMetadata,
} from "../../../../../types/profile-reference.types";

/**
 * Field definitions for each section type
 * Maps section types to their field names for visibility control
 * Note: metadata is excluded as it's internal data
 */
const SECTION_FIELD_DEFINITIONS: Record<string, string[]> = {
  about_me: ["name", "lastName", "location", "email", "phone", "description", "highlights", "links"],
  summary: ["description", "highlights"],
  experience: ["job_title", "company_name", "location", "start_date", "end_date", "description", "highlights"],
  education: ["institution_name", "degree_name", "field_of_study", "start_date", "end_date", "grade", "description", "highlights"],
  skills: ["categorized"], // Skills has a special categorized structure
  projects: ["project_name", "role", "project_url", "description", "highlights"],
  certifications: ["name", "issuing_organization", "issue_date", "expiration_date", "credential_id", "credential_url"],
  awards: ["title", "awarder", "date", "description", "highlights"],
  publications: ["title", "publisher", "publication_date", "url", "description", "highlights"],
  volunteer_experience: ["organization", "role", "cause", "start_date", "end_date", "description", "highlights"],
  languages: ["language", "proficiency"],
};

/**
 * Parse fields for an item based on field visibility settings
 * Also expands array fields (highlights, links) into nested items
 */
function parseFieldsForItem(
  canonicalId: string,
  fieldVis: FieldVisibility | undefined,
  sectionType: string,
  itemData: Record<string, unknown>
): FieldData[] {
  const fieldNames = SECTION_FIELD_DEFINITIONS[sectionType] || [];
  const itemFieldVis = fieldVis?.[canonicalId] || {};

  return fieldNames.map((fieldName) => {
    // Get the actual field value from item data
    let fieldValue = itemData[fieldName] ?? null;
    
    // Special handling for skills categorized field
    if (sectionType === 'skills' && fieldName === 'categorized') {
      // Skills data structure is { categorized: [...] }
      // Make sure we're getting the categorized array
      if (itemData.categorized && Array.isArray(itemData.categorized)) {
        fieldValue = itemData.categorized;
      }
    }
    
    return {
      name: fieldName,
      visible: itemFieldVis[fieldName] ?? true, // Default to visible if not specified
      value: fieldValue,
    };
  });
}

/**
 * Parse array field (highlights, links) into nested items
 */
function parseArrayFieldAsNestedItems(
  canonicalId: string,
  fieldName: string,
  fieldValue: any[],
  itemFieldVis: Record<string, any>
): ItemData[] {
  const nestedItems: ItemData[] = [];
  
  fieldValue.forEach((item: any, index: number) => {
    const itemPath = `${fieldName}.${index}`;
    const itemVisible = itemFieldVis[itemPath] !== false;
    
    // Get display name based on item type
    let displayName = '';
    if (typeof item === 'string') {
      displayName = item.length > 50 ? item.substring(0, 50) + '...' : item;
    } else if (typeof item === 'object' && item !== null) {
      // For links, show the label or url
      displayName = item.label || item.url || `${fieldName} ${index + 1}`;
    } else {
      displayName = `${fieldName} ${index + 1}`;
    }
    
    nestedItems.push({
      canonical_id: `${canonicalId}.${itemPath}`, // Pseudo canonical ID for UI
      visible: itemVisible,
      hasOverride: false,
      data: { value: item },
      displayName,
      fields: [],
      isNested: true,
      nestedLevel: 2, // Level 2 because they're nested under the group item
    });
  });
  
  return nestedItems;
}

/**
 * Helper function to extract display name from item data
 */
function getItemDisplayName(sectionType: string, itemData: Record<string, unknown>): string {
  // Define display name patterns for each section type
  const displayPatterns: Record<string, (data: Record<string, unknown>) => string> = {
    about_me: (data) => {
      const name = data.name || '';
      const lastName = data.lastName || '';
      return `${name} ${lastName}`.trim() || 'Personal Details';
    },
    summary: () => 'Summary',
    experience: (data) => {
      const title = data.job_title || 'Untitled';
      const company = data.company_name || 'Unknown Company';
      return `${title} at ${company}`;
    },
    education: (data) => {
      const degree = data.degree_name || 'Degree';
      const institution = data.institution_name || 'Unknown Institution';
      return `${degree} at ${institution}`;
    },
    skills: (data) => {
      // Skills has a special categorized structure
      if (data.categorized && Array.isArray(data.categorized)) {
        const totalSkills = data.categorized.reduce((sum: number, cat: any) => 
          sum + (cat.skill_list?.length || 0), 0
        );
        const categoryCount = data.categorized.length;
        return `${totalSkills} skills in ${categoryCount} categories`;
      }
      return 'Skills';
    },
    skills_category: (data) => {
      // For individual skill categories
      const categoryName = data.category_name || 'Category';
      const skillCount = Array.isArray(data.skill_list) ? data.skill_list.length : 0;
      return `${categoryName} (${skillCount} skills)`;
    },
    projects: (data) => {
      const projectName = data.project_name || 'Untitled Project';
      return String(projectName);
    },
    certifications: (data) => {
      const name = data.name || 'Certification';
      return String(name);
    },
    awards: (data) => {
      const title = data.title || 'Award';
      return String(title);
    },
    publications: (data) => {
      const title = data.title || 'Publication';
      return String(title);
    },
    volunteer_experience: (data) => {
      const org = data.organization || 'Organization';
      const role = data.role || 'Volunteer';
      return `${role} at ${org}`;
    },
    languages: (data) => {
      const language = data.language || 'Language';
      return String(language);
    },
  };

  const pattern = displayPatterns[sectionType];
  if (pattern) {
    try {
      return pattern(itemData);
    } catch (e) {
      console.warn(`Error extracting display name for ${sectionType}:`, e);
    }
  }

  return 'Item';
}

/**
 * Parse sections from CV document data with resolved content
 * Converts profile_references, visibility settings, and overrides into SectionData format
 * 
 * @param document - CV metadata with references and settings
 * @param resolvedContent - Resolved CV content with actual profile data (optional)
 */
export function parseSectionsFromDocument(
  document: CvWithTemplate | null,
  resolvedContent?: Record<string, unknown> | null
): SectionData[] {
  if (!document) return [];

  const profileRefs = document.profile_references as ProfileReferences | undefined;
  const itemVis = document.item_visibility as ItemVisibility | undefined;
  const fieldVis = document.field_visibility as FieldVisibility | undefined;
  const sectionVis = document.section_visibility as SectionVisibility | undefined;
  const sectionOrder = document.section_order as string[] | undefined;
  const overrides = document.content_overrides as ContentOverrides | undefined;

  // If no profile references, return empty array
  if (!profileRefs) return [];

  // Use section_order if available, otherwise use default order
  const orderedSections = sectionOrder || [
    "about_me",
    "summary",
    "experience",
    "skills",
    "education",
    "projects",
    "certifications",
    "awards",
    "publications",
    "volunteer_experience",
    "languages",
  ];

  const sections: SectionData[] = [];

  for (const sectionType of orderedSections) {
    // Skip if section is not in profile references
    if (!(sectionType in profileRefs)) continue;

    const sectionRefs: ProfileReference[] | { canonical_id: string } | undefined = 
      profileRefs[sectionType as keyof ProfileReferences];
    const sectionVisible = sectionVis?.[sectionType] ?? true;

    // Get resolved section data if available
    const resolvedSectionData = resolvedContent?.[sectionType];

    // Handle array sections (experience, education, projects, skills, etc.)
    if (Array.isArray(sectionRefs)) {
      // Special handling for skills - they need to be categorized
      if (sectionType === 'skills' && resolvedSectionData && typeof resolvedSectionData === 'object' && 'categorized' in resolvedSectionData) {
        // Skills have been categorized by the backend
        const categorizedData = resolvedSectionData as { categorized: any[] };
        const skillsItems: ItemData[] = [];
        
        // Get the skills canonical ID from the first reference (all skills share same visibility settings)
        const skillsCanonicalId = sectionRefs[0]?.canonical_id;
        if (!skillsCanonicalId) {
          continue; // Skip if no canonical ID
        }
        
        const itemFieldVis = fieldVis?.[skillsCanonicalId] || {};

        // Add each category as a separate "item" for better UX
        categorizedData.categorized.forEach((category: any, catIndex: number) => {
          const categoryPath = `categorized.${catIndex}`;
          const categoryVisible = itemFieldVis[categoryPath] !== false;

          // Create sub-items for individual skills
          const skillSubItems: ItemData[] = [];
          if (Array.isArray(category.skill_list)) {
            category.skill_list.forEach((skill: string, skillIndex: number) => {
              const skillPath = `${categoryPath}.skill_list.${skillIndex}`;
              const skillVisible = itemFieldVis[skillPath] !== false;

              skillSubItems.push({
                canonical_id: `${skillsCanonicalId}.${skillPath}`, // Pseudo canonical ID for UI
                visible: skillVisible,
                hasOverride: false,
                data: { skill_name: skill },
                displayName: skill,
                fields: [],
                isNested: true,
                nestedLevel: 2,
              });
            });
          }

          // Add category item with nested skills
          skillsItems.push({
            canonical_id: `${skillsCanonicalId}.${categoryPath}`, // Pseudo canonical ID for UI
            visible: categoryVisible,
            hasOverride: false,
            data: category,
            displayName: getItemDisplayName('skills_category', category),
            fields: [],
            children: skillSubItems,
            isNested: true,
            nestedLevel: 1,
          });
        });

        sections.push({
          sectionType,
          visible: sectionVisible,
          items: skillsItems,
        });
      } else {
        // Regular array section (experience, education, projects, etc.)
        const items: ItemData[] = sectionRefs
          .map((ref, index) => {
            const canonicalId = ref.canonical_id;
            const itemVisible = itemVis?.[canonicalId] ?? true;
            const hasOverride = overrides?.[canonicalId] !== undefined;
            const overrideMetadata = overrides?.[canonicalId]?.metadata as OverrideMetadata | undefined;

            // Get actual item data from resolved content
            let itemData: Record<string, unknown> = {};
            if (Array.isArray(resolvedSectionData) && resolvedSectionData[index]) {
              itemData = resolvedSectionData[index] as Record<string, unknown>;
            }

            return {
              canonical_id: canonicalId,
              visible: itemVisible,
              hasOverride,
              overrideMetadata,
              data: itemData,
              displayName: getItemDisplayName(sectionType, itemData),
              fields: parseFieldsForItem(canonicalId, fieldVis, sectionType, itemData),
            };
          })
          .sort((a, b) => {
            // Sort by order from profile_references
            const aRef = sectionRefs.find((r) => r.canonical_id === a.canonical_id);
            const bRef = sectionRefs.find((r) => r.canonical_id === b.canonical_id);
            return (aRef?.order ?? 0) - (bRef?.order ?? 0);
          });

        sections.push({
          sectionType,
          visible: sectionVisible,
          items,
        });
      }
    }
    // Handle single-item sections (about_me, summary)
    // Note: skills is NOT a single-item section - it's handled as an array above
    else if (sectionRefs && typeof sectionRefs === "object" && "canonical_id" in sectionRefs) {
      const canonicalId = sectionRefs.canonical_id;
      const itemVisible = itemVis?.[canonicalId] ?? true;
      const hasOverride = overrides?.[canonicalId] !== undefined;
      const overrideMetadata = overrides?.[canonicalId]?.metadata as OverrideMetadata | undefined;

      // Get actual item data from resolved content
      let itemData: Record<string, unknown> = {};
      if (resolvedSectionData && typeof resolvedSectionData === 'object') {
        itemData = resolvedSectionData as Record<string, unknown>;
      }

      const itemFieldVis = fieldVis?.[canonicalId] || {};
      const children: ItemData[] = [];

      // Check for array fields that should be expanded (highlights, links)
      const hasHighlights = itemData.highlights && Array.isArray(itemData.highlights) && itemData.highlights.length > 0;
      const hasLinks = itemData.links && Array.isArray(itemData.links) && itemData.links.length > 0;

      // Create a group item for highlights if they exist
      if (hasHighlights) {
        const highlightsChildren = parseArrayFieldAsNestedItems(
          canonicalId,
          'highlights',
          itemData.highlights as any[],
          itemFieldVis
        );
        
        // Create a parent item for the highlights group
        children.push({
          canonical_id: `${canonicalId}.highlights`,
          visible: itemFieldVis['highlights'] !== false,
          hasOverride: false,
          data: { highlights: itemData.highlights },
          displayName: `Highlights (${(itemData.highlights as any[]).length} items)`,
          fields: [],
          children: highlightsChildren,
          isNested: true,
          nestedLevel: 1,
        });
      }

      // Create a group item for links if they exist
      if (hasLinks) {
        const linksChildren = parseArrayFieldAsNestedItems(
          canonicalId,
          'links',
          itemData.links as any[],
          itemFieldVis
        );
        
        // Create a parent item for the links group
        children.push({
          canonical_id: `${canonicalId}.links`,
          visible: itemFieldVis['links'] !== false,
          hasOverride: false,
          data: { links: itemData.links },
          displayName: `Links (${(itemData.links as any[]).length} items)`,
          fields: [],
          children: linksChildren,
          isNested: true,
          nestedLevel: 1,
        });
      }

      // Parse fields, but exclude highlights and links if they're being shown as children
      const fieldsToShow = parseFieldsForItem(canonicalId, fieldVis, sectionType, itemData)
        .filter(field => {
          // Don't show highlights or links as fields if they're expanded as children
          if (field.name === 'highlights' && hasHighlights) return false;
          if (field.name === 'links' && hasLinks) return false;
          return true;
        });

      const item: ItemData = {
        canonical_id: canonicalId,
        visible: itemVisible,
        hasOverride,
        overrideMetadata,
        data: itemData,
        displayName: getItemDisplayName(sectionType, itemData),
        fields: fieldsToShow,
        children: children.length > 0 ? children : undefined,
      };

      sections.push({
        sectionType,
        visible: sectionVisible,
        items: [item], // Single item wrapped in array for consistent interface
      });
    }
  }

  return sections;
}

/**
 * Extract canonical ID from an element ID used in inline editing
 * Element IDs follow patterns like:
 * - "experience.0.description" -> need to look up canonical_id from profile_references
 * - "about_me.description" -> canonical_id is in profile_references.about_me
 */
export function extractCanonicalIdFromElementId(
  elementId: string,
  document: CvWithTemplate | null
): { canonicalId: string | null; fieldName: string | null; sectionType: string | null } {
  if (!document) {
    return { canonicalId: null, fieldName: null, sectionType: null };
  }

  const profileRefs = document.profile_references as ProfileReferences | undefined;
  if (!profileRefs) {
    return { canonicalId: null, fieldName: null, sectionType: null };
  }

  // Parse element ID
  // Format: "sectionType.index.fieldName" or "sectionType.fieldName"
  const parts = elementId.split(".");

  if (parts.length < 2) {
    return { canonicalId: null, fieldName: null, sectionType: null };
  }

  const sectionType = parts[0];
  const sectionRefs = profileRefs[sectionType as keyof ProfileReferences] as 
    | ProfileReference[] 
    | { canonical_id: string } 
    | undefined;

  if (!sectionRefs) {
    return { canonicalId: null, fieldName: null, sectionType };
  }

  // Handle array sections (experience, education, etc.)
  if (Array.isArray(sectionRefs)) {
    if (parts.length < 3) {
      return { canonicalId: null, fieldName: null, sectionType };
    }

    const index = parseInt(parts[1], 10);
    const fieldName = parts.slice(2).join("."); // Handle nested fields

    if (isNaN(index) || index < 0 || index >= sectionRefs.length) {
      return { canonicalId: null, fieldName, sectionType };
    }

    const canonicalId = sectionRefs[index].canonical_id;
    return { canonicalId, fieldName, sectionType };
  }
  // Handle single-item sections (about_me, summary, skills)
  else if (typeof sectionRefs === "object" && "canonical_id" in sectionRefs) {
    const fieldName = parts.slice(1).join("."); // Handle nested fields
    const canonicalId = sectionRefs.canonical_id;
    return { canonicalId, fieldName, sectionType };
  }

  return { canonicalId: null, fieldName: null, sectionType };
}
