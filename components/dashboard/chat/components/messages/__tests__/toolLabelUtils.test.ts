import {
  getToolLabel,
  parseToolName,
  formatSections,
  formatToolName,
} from "../toolLabelUtils";

describe("Tool Label Utils", () => {
  describe("parseToolName", () => {
    it("should parse simple tool names correctly", () => {
      const result = parseToolName("add_education_item");
      expect(result).toEqual({
        verb: "add",
        sections: ["education"],
        objectType: "item",
      });
    });

    it("should parse complex tool names correctly", () => {
      const result = parseToolName("add_about_me_highlight_tool");
      expect(result).toEqual({
        verb: "add",
        sections: ["about", "me"],
        objectType: "highlight",
      });
    });

    it("should parse tool names with multiple sections", () => {
      const result = parseToolName("remove_skills_summary_metadata_field_tool");
      expect(result).toEqual({
        verb: "remove",
        sections: ["skills", "summary", "metadata"],
        objectType: "field",
      });
    });

    it("should handle tool names without sections", () => {
      const result = parseToolName("list_user_cvs");
      expect(result).toEqual({
        verb: "list",
        sections: ["user"],
        objectType: "cvs",
      });
    });
  });

  describe("formatToolName", () => {
    it("should convert snake_case to readable format", () => {
      expect(formatToolName("education")).toBe("Education");
      expect(formatToolName("metadata_field")).toBe("Metadata Field");
      expect(formatToolName("skills_summary")).toBe("Skills Summary");
    });

    it("should handle special terms", () => {
      expect(formatToolName("cv")).toBe("CV");
      expect(formatToolName("user_cvs")).toBe("User CVs");
      expect(formatToolName("pdf_id")).toBe("PDF ID");
    });
  });

  describe("formatSections", () => {
    it("should format sections correctly", () => {
      expect(formatSections(["about", "me"])).toBe("About Me");
      expect(formatSections(["skills", "summary"])).toBe("Skills Summary");
      expect(formatSections(["education"])).toBe("Education");
    });

    it("should handle unknown sections", () => {
      expect(formatSections(["unknown", "section"])).toBe("Unknown Section");
    });

    it("should handle empty sections", () => {
      expect(formatSections([])).toBe("");
    });
  });

  describe("getToolLabel", () => {
    it("should handle loading state correctly", () => {
      expect(getToolLabel("add_education_item", "loading")).toBe(
        "Adding Education..."
      );
      expect(getToolLabel("list_user_cvs", "loading")).toBe(
        "Fetching User CVs..."
      );
      expect(getToolLabel("update_about_me_highlight_tool", "loading")).toBe(
        "Updating About Me Highlight..."
      );
    });

    it("should handle success state correctly", () => {
      expect(getToolLabel("add_education_item", "success")).toBe(
        "Added Education"
      );
      expect(getToolLabel("list_user_cvs", "success")).toBe("Fetched User CVs");
      expect(getToolLabel("update_about_me_highlight_tool", "success")).toBe(
        "Updated About Me Highlight"
      );
    });

    it("should handle error state correctly", () => {
      expect(getToolLabel("add_education_item", "error")).toBe(
        "Failed to add Education"
      );
      expect(getToolLabel("list_user_cvs", "error")).toBe(
        "Failed to fetch User CVs"
      );
      expect(getToolLabel("update_about_me_highlight_tool", "error")).toBe(
        "Failed to update About Me Highlight"
      );
    });

    it("should handle default state correctly", () => {
      expect(getToolLabel("add_education_item", "default")).toBe(
        "Add Education"
      );
      expect(getToolLabel("list_user_cvs", "default")).toBe("Fetch User CVs");
      expect(getToolLabel("update_about_me_highlight_tool", "default")).toBe(
        "Update About Me Highlight"
      );
    });

    it("should handle complex tool names", () => {
      expect(
        getToolLabel("remove_skills_summary_metadata_field_tool", "loading")
      ).toBe("Removing Skills Summary Metadata Field...");
      expect(getToolLabel("add_about_me_highlight_tool", "success")).toBe(
        "Added About Me Highlight"
      );
      expect(getToolLabel("update_section_metadata_field_tool", "error")).toBe(
        "Failed to update Section Metadata Field"
      );
    });
  });

  describe("new tools", () => {
    it("labels task without naming agents", () => {
      expect(getToolLabel("task", "loading")).toBe("Working on it...");
      expect(getToolLabel("task", "success")).toBe("Worked on it");
    });

    it("labels analyze_job", () => {
      expect(getToolLabel("analyze_job", "loading")).toBe("Analyzing the job...");
      expect(getToolLabel("analyze_job", "success")).toBe("Analyzed the job");
    });

    it("labels get_job", () => {
      expect(getToolLabel("get_job", "loading")).toBe("Reading the job...");
      expect(getToolLabel("get_job", "success")).toBe("Read the job");
      expect(getToolLabel("get_job", "error")).toBe("Could not read the job");
    });

    it("labels file tools by where the path points", () => {
      expect(getToolLabel("edit_file", "loading", { path: "/templates/t1/styles.css" })).toBe("Editing the template...");
      expect(getToolLabel("write_file", "success", { path: "/templates/t1/styles.css" })).toBe("Edited the template");
      expect(getToolLabel("read_file", "loading", { path: "/templates/t1/preview.png" })).toBe("Checking the template preview...");
      expect(getToolLabel("read_file", "success", { path: "/uploads/u1/cv.pdf" })).toBe("Read your file");
      expect(getToolLabel("read_file", "loading", { path: "/uploads/u1/cv.pdf" })).toBe("Reading your file...");
      expect(getToolLabel("grep", "loading", { pattern: "x", path: "/somewhere" })).toBe("Looking something up...");
      expect(getToolLabel("delete", "success")).toBe("Made changes");
    });

    it("never shows a raw path or the words skill, agent or subagent", () => {
      const labels = [
        getToolLabel("read_file", "loading", { path: "/templates/t1/preview.png" }),
        getToolLabel("edit_file", "error", { path: "/templates/t1/styles.css" }),
        getToolLabel("ls", "default", { path: "/uploads/u1" }),
        getToolLabel("glob", "success", { pattern: "/templates/*/styles.css" }),
        getToolLabel("task", "error"),
      ];
      for (const label of labels) {
        expect(label).not.toMatch(/\/|skill|agent/i);
      }
    });
  });
});
