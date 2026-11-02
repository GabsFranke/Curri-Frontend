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

type ToolState = "loading" | "success" | "error" | "default";

/** The label in each state: [loading, success, error, default]. */
type Forms = [string, string, string, string];

const formFor = (forms: Forms, state: ToolState): string =>
  forms[{ loading: 0, success: 1, error: 2, default: 3 }[state]];

const READ_FILE_TOOLS = ["ls", "read_file", "glob", "grep"];
const CHANGE_FILE_TOOLS = ["write_file", "edit_file", "delete"];

const TOOL_FORMS: Record<string, Forms> = {
  task: ["Working on it...", "Worked on it", "Could not finish that", "Work on it"],
  analyze_job: ["Analyzing the job...", "Analyzed the job", "Could not analyze the job", "Analyze the job"],
  get_job: ["Reading the job...", "Read the job", "Could not read the job", "Read the job"],
};

/** The path a file tool works on (or the pattern it searches), from the call's input. */
const pathOf = (input: unknown): string => {
  if (!input || typeof input !== "object") return "";
  const record = input as Record<string, unknown>;
  for (const key of ["path", "file_path", "pattern"]) {
    if (typeof record[key] === "string") return record[key] as string;
  }
  return "";
};

/** A file tool's label in user terms, from where its path points. Never the path itself. */
const fileToolLabel = (toolName: string, input: unknown, state: ToolState): string | null => {
  const reads = READ_FILE_TOOLS.includes(toolName);
  if (!reads && !CHANGE_FILE_TOOLS.includes(toolName)) return null;
  const path = pathOf(input);

  let forms: Forms;
  if (path.startsWith("/templates/")) {
    if (reads && /preview\.png$/i.test(path)) {
      forms = ["Checking the template preview...", "Checked the template preview", "Could not check the template preview", "Check the template preview"];
    } else if (reads) {
      forms = ["Looking at the template...", "Looked at the template", "Could not look at the template", "Look at the template"];
    } else {
      forms = ["Editing the template...", "Edited the template", "Could not edit the template", "Edit the template"];
    }
  } else if (path.startsWith("/uploads/")) {
    forms = toolName === "delete"
      ? ["Removing your file...", "Removed your file", "Could not remove your file", "Remove your file"]
      : ["Reading your file...", "Read your file", "Could not read your file", "Read your file"];
  } else if (reads) {
    forms = ["Looking something up...", "Looked something up", "Could not look that up", "Look something up"];
  } else {
    forms = ["Making changes...", "Made changes", "Could not make the changes", "Make changes"];
  }
  return formFor(forms, state);
};

/**
 * Gets the user-friendly label for a tool based on its name and state.
 * File tools read their call's `input` (a path) to say what they work on.
 */
export const getToolLabel = (
  toolName: string,
  state: ToolState = "default",
  input?: unknown
): string => {
  const forms = TOOL_FORMS[toolName];
  if (forms) return formFor(forms, state);
  const fileLabel = fileToolLabel(toolName, input, state);
  if (fileLabel) return fileLabel;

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
