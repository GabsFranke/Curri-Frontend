import { aboutMeSchema, experienceSchema, skillsSummarySchema } from "@/config/schemas";
import type { SectionSchema } from "@/types/profile-schema.types";
import { changedUnits, entryLabel, entryLines, entryName, withUnit } from "../profileEntryFields";

const experience = experienceSchema as SectionSchema;

const BASE = {
  job_title: "Dev",
  company_name: "Acme",
  location: "Remote",
  highlights: ["Built the patient portal"],
  metadata: { evidence: [{ highlight: 0, skills: ["React"] }], technologies: ["React"] },
};

describe("profileEntryFields", () => {
  it("names an entry by its fields, and by its section while it has none", () => {
    expect(entryName(experience, BASE)).toBe("Dev, Acme");
    expect(entryName(experience, { job_title: "" })).toBe("");
    expect(entryLabel(experience, { job_title: "" })).toBe("Work Experience");
    expect(entryLabel(aboutMeSchema as SectionSchema, { name: "Maya", lastName: "Patel" })).toBe("Maya Patel");
  });

  it("shows every other fact as a label and value line, in any section", () => {
    const lines = entryLines(skillsSummarySchema as SectionSchema, { description: "x", metadata: { technologies: ["Go", "Rust"], team_size: 3 } });
    expect(lines.filter((line) => line.group === "Facts").map((line) => line.text)).toEqual(["Technologies: Go, Rust", "Team size: 3"]);
  });

  it("reads About Me's details as facts, so a version that moved them to plain keys changes nothing", () => {
    const about = aboutMeSchema as SectionSchema;
    const before = { name: "Maya", metadata: { details: [{ key: "Notice period", value: "30 days" }] } };
    const after = { name: "Maya", metadata: { "Notice period": "30 days" } };

    expect(entryLines(about, before).map((line) => [line.id, line.text])).toContainEqual(["meta:Notice period", "Notice period: 30 days"]);
    expect(changedUnits(about, before, after)).toEqual([]);
    expect(withUnit(about, { name: "Maya", metadata: {} }, before, "meta:Notice period")).toEqual(after);
  });

  it("lists a version's changes one part at a time; the highlights bring their evidence", () => {
    const after = {
      ...BASE,
      location: "Berlin",
      highlights: ["Built the patient portal for 40 clinics"],
      metadata: { evidence: [{ highlight: 0, skills: ["React", "Next.js"] }], technologies: ["React", "Next.js"] },
    };

    expect(changedUnits(experience, BASE, after).map((change) => [change.unit, change.groups])).toEqual([
      ["location", ["Location"]],
      ["highlights", ["Key Achievements", "Evidence"]],
      ["meta:technologies", ["Facts"]],
    ]);
  });

  it("takes one part from another version: a field, the highlights with their evidence, or a fact", () => {
    const draft = {
      ...BASE,
      location: "Berlin",
      highlights: ["Built the patient portal for 40 clinics"],
      metadata: { evidence: [{ highlight: 0, skills: ["Next.js"] }], technologies: ["Next.js"], team_size: 4 },
    };

    expect(withUnit(experience, draft, BASE, "location")).toEqual({ ...draft, location: "Remote" });
    expect(withUnit(experience, draft, BASE, "highlights")).toEqual({
      ...draft,
      highlights: BASE.highlights,
      metadata: { ...draft.metadata, evidence: BASE.metadata.evidence },
    });
    // A fact the other version lacks goes.
    expect(withUnit(experience, draft, BASE, "meta:team_size")).toEqual({
      ...draft,
      metadata: { evidence: draft.metadata.evidence, technologies: ["Next.js"] },
    });
  });
});
