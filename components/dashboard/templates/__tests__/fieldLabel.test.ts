import { fieldLabel } from "../fieldLabel";

describe("fieldLabel", () => {
  it.each([
    ["certifications.*.credential_url", "Certifications: credential URL"],
    ["volunteer_experience.*.cause", "Volunteer experience: cause"],
    ["education.*.gpa", "Education: GPA"],
    ["summary", "Summary"],
    ["about_me.links.*.key", "About me: links key"],
  ])("writes %s as %s", (path, label) => {
    expect(fieldLabel(path)).toBe(label);
  });

  it("capitalizes url, gpa and id wherever they stand in a name, and nowhere else", () => {
    expect(fieldLabel("projects.*.project_id")).toBe("Projects: project ID");
    expect(fieldLabel("publications.*.url")).toBe("Publications: URL");
    expect(fieldLabel("education.*.gpa_scale")).toBe("Education: GPA scale");
    expect(fieldLabel("experience.*.guide")).toBe("Experience: guide");
  });

  it("needs no table for a field it has never seen", () => {
    expect(fieldLabel("awards.*.issuing_body_name")).toBe("Awards: issuing body name");
  });
});
