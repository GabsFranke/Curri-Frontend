interface ToolLabelConfig {
  // Verb mappings for different states
  verbMappings: {
    base: Record<string, string>; // "add" → "Add", "remove" → "Remove"
    loading: Record<string, string>; // "add" → "Adding", "remove" → "Removing"
    success: Record<string, string>; // "add" → "Added", "remove" → "Removed"
    error: Record<string, string>; // "add" → "Failed to add", "remove" → "Failed to remove"
  };

  // Special terms that should remain uppercase
  specialTerms: string[];

  // Terms to remove from tool names
  termsToRemove: string[];

  // Section mappings for better readability
  sectionMappings: Record<string, string>;
}

const config: ToolLabelConfig = {
  verbMappings: {
    base: {
      list: "Fetch",
      get: "Load",
      add: "Add",
      create: "Create",
      update: "Update",
      delete: "Delete",
      remove: "Remove",
      upsert: "Update",
      set: "Set",
      generate: "Generate",
      finalize: "Finalize",
      todo: "Write",
    },
    loading: {
      list: "Fetching",
      get: "Loading",
      add: "Adding",
      create: "Creating",
      update: "Updating",
      delete: "Deleting",
      remove: "Removing",
      upsert: "Updating",
      set: "Setting",
      generate: "Generating",
      finalize: "Finalizing",
      todo: "Writing",
    },
    success: {
      list: "Fetched",
      get: "Loaded",
      add: "Added",
      create: "Created",
      update: "Updated",
      delete: "Deleted",
      remove: "Removed",
      upsert: "Updated",
      set: "Set",
      generate: "Generated",
      finalize: "Finalized",
      todo: "Wrote",
    },
    error: {
      list: "Failed to fetch",
      get: "Failed to load",
      add: "Failed to add",
      create: "Failed to create",
      update: "Failed to update",
      delete: "Failed to delete",
      remove: "Failed to remove",
      upsert: "Failed to update",
      set: "Failed to set",
      generate: "Failed to generate",
      finalize: "Failed to finalize",
      todo: "Failed to write",
    },
  },

  specialTerms: ["CV", "ID", "PDF", "UI", "API", "CSS"],

  termsToRemove: ["_tool", "tool", "item"],

  sectionMappings: {
    about_me: "About Me",
    skills_summary: "Skills Summary",
    metadata_field: "Facts Field",
    highlight: "Highlight",
  },
};

export default config;
