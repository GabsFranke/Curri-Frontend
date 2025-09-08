/**
 * Utility functions for handling CV content operations
 */

export interface InlineEdit {
  field: string;
  section?: string;
  value: unknown;
}

/**
 * Merges pending inline edits with existing CV preview content
 * @param baseContent - The base preview content to merge with
 * @param pendingEdits - Record of pending inline edits to apply
 * @returns Merged content with inline edits applied
 */
export function mergeInlineEdits(
  baseContent: Record<string, unknown>,
  pendingEdits: Record<string, InlineEdit>
): Record<string, unknown> {
  // Start with a copy of the base content
  const mergedContent: Record<string, unknown> = { ...baseContent };

  // Apply each pending edit
  Object.values(pendingEdits).forEach((edit) => {
    const { field, section, value } = edit;

    if (section) {
      // Section-based field update
      if (!mergedContent[section]) {
        mergedContent[section] = [];
      }

      // Handle array-based sections (experience, education, etc.)
      if (Array.isArray(mergedContent[section])) {
        // Extract index from field if present (e.g., "job_title_0")
        const fieldParts = field.split("_");
        const lastPart = fieldParts[fieldParts.length - 1];
        const index = !isNaN(Number(lastPart)) ? Number(lastPart) : 0;
        const actualField = !isNaN(Number(lastPart))
          ? fieldParts.slice(0, -1).join("_")
          : field;

        // Ensure array has enough elements
        const sectionArray = mergedContent[section] as Record<
          string,
          unknown
        >[];
        while (sectionArray.length <= index) {
          sectionArray.push({});
        }

        // Update the specific field in the array element
        sectionArray[index] = {
          ...sectionArray[index],
          [actualField]: value,
        };
      } else {
        // Handle object-based sections
        if (typeof mergedContent[section] === "object") {
          mergedContent[section] = {
            ...(mergedContent[section] as Record<string, unknown>),
            [field]: value,
          };
        }
      }
    } else {
      // Direct field update (e.g., summary, about_me)
      mergedContent[field] = value;
    }
  });

  return mergedContent;
}
