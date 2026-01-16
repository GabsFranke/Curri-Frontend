import config from "./toolLabelConfig";

/**
 * Parses a tool name into its components
 */
interface ParsedToolName {
  verb: string;
  sections: string[];
  objectType: string;
}

export const parseToolName = (toolName: string): ParsedToolName => {
  // Remove common suffixes
  let cleanName = toolName.toLowerCase();
  config.termsToRemove.forEach((term) => {
    cleanName = cleanName.replace(new RegExp(`_${term}$|${term}$`, "g"), "");
  });

  // Split into parts
  const parts = cleanName.split("_");

  // First part is always the verb
  const verb = parts[0];

  // For simple tool names like "add_education_item" (before removing "item")
  const originalParts = toolName.toLowerCase().split("_");
  if (originalParts.length === 3 && originalParts[2] === "item") {
    return {
      verb,
      sections: [originalParts[1]],
      objectType: "item",
    };
  }

  // For more complex tool names
  if (parts.length >= 3) {
    // Last part is usually the object type
    const objectType = parts[parts.length - 1];
    // Everything in between are sections
    const sections = parts.slice(1, -1);
    return { verb, sections, objectType };
  }

  // For simple tool names with just verb and object
  if (parts.length === 2) {
    return {
      verb,
      sections: [],
      objectType: parts[1],
    };
  }

  // Fallback
  return {
    verb,
    sections: [],
    objectType: parts.slice(1).join("_"),
  };
};

/**
 * Formats sections into readable text
 */
export const formatSections = (sections: string[]): string => {
  return sections
    .map(
      (section) => config.sectionMappings[section] || formatToolName(section)
    )
    .join(" ");
};

/**
 * Converts a snake_case term to a readable format
 */
export const formatToolName = (term: string): string => {
  // Convert snake_case to spaces
  let formatted = term.replace(/_/g, " ");

  // Handle special terms (including plural forms)
  config.specialTerms.forEach((specialTerm) => {
    // Handle the term itself (e.g., "CV")
    const regex = new RegExp(`\\b${specialTerm.toLowerCase()}\\b`, "gi");
    formatted = formatted.replace(regex, specialTerm.toUpperCase());

    // Handle plural form (e.g., "CVs")
    const pluralTerm = specialTerm.toLowerCase() + "s";
    const pluralRegex = new RegExp(`\\b${pluralTerm}\\b`, "gi");
    formatted = formatted.replace(pluralRegex, specialTerm.toUpperCase() + "s");
  });

  // Capitalize first letter of each word
  formatted = formatted.replace(/\b\w/g, (l) => l.toUpperCase());

  // Clean up extra spaces
  formatted = formatted.replace(/\s+/g, " ").trim();

  return formatted;
};

/**
 * Gets the appropriate verb for a tool based on state
 */
export const getVerbForState = (
  verb: string,
  state: "loading" | "success" | "error" | "default"
): string => {
  const mapping = config.verbMappings[state === "default" ? "base" : state];
  return mapping[verb.toLowerCase()] || verb;
};

/**
 * Gets the user-friendly label for a tool based on its name and state
 */
export const getToolLabel = (
  toolName: string,
  state: "loading" | "success" | "error" | "default" = "default"
): string => {
  // Parse the tool name
  const { verb, sections, objectType } = parseToolName(toolName);

  // Format the components
  const formattedSections = formatSections(sections);
  let formattedObjectType = formatToolName(objectType);

  // Special case: if objectType is "item" and we have sections, just use the sections
  if (objectType === "item" && formattedSections) {
    formattedObjectType = "";
  }

  // Get appropriate verb for state
  const stateVerb = getVerbForState(verb, state);

  // Combine components
  let label = "";

  if (formattedSections && formattedObjectType) {
    label = `${formattedSections} ${formattedObjectType}`;
  } else if (formattedObjectType) {
    label = formattedObjectType;
  } else if (formattedSections) {
    label = formattedSections;
  } else {
    label = formatToolName(toolName);
  }

  // Add verb prefix based on state
  if (state === "loading") {
    return `${stateVerb} ${label}...`;
  } else if (state === "error") {
    return `${stateVerb} ${label}`;
  } else {
    return `${stateVerb} ${label}`;
  }
};
