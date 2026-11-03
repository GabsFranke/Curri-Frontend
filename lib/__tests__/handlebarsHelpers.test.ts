import Handlebars from "handlebars";
import { registerHandlebarsHelpers } from "../handlebars-helpers";

// A run as the backend's template composition writes it: one inline partial per section.
const RUN =
  '{{#*inline "cv_section_summary"}}[summary]{{/inline}}' +
  '{{#*inline "cv_section_experience"}}[experience {{name}}]{{/inline}}' +
  '{{#*inline "cv_section_skills"}}[skills]{{/inline}}' +
  '{{#each (ordered_sections "summary,experience,skills")}}{{> (lookup . "partial") ..}}{{/each}}';

describe("ordered_sections", () => {
  const handlebars = Handlebars.create();
  const render = (data: object) => handlebars.compile(RUN)(data);

  beforeAll(async () => {
    await registerHandlebarsHelpers(handlebars as unknown as Parameters<typeof registerHandlebarsHelpers>[0]);
  });

  it("keeps the template's order without a section order", () => {
    expect(render({ name: "Maya" })).toBe("[summary][experience Maya][skills]");
    expect(render({ name: "Maya", section_order: [] })).toBe("[summary][experience Maya][skills]");
  });

  it("renders the listed sections first in the CV's order, then the rest in the template's order", () => {
    expect(render({ name: "Maya", section_order: ["skills"] })).toBe("[skills][summary][experience Maya]");
    expect(render({ section_order: ["languages", "skills", "skills", "experience", 4] })).toBe(
      "[skills][experience ][summary]"
    );
  });

  describe("with the pinned about_me section", () => {
    const INLINES =
      '{{#*inline "cv_section_about_me"}}[about]{{/inline}}' +
      '{{#*inline "cv_section_summary"}}[summary]{{/inline}}' +
      '{{#*inline "cv_section_experience"}}[experience]{{/inline}}';
    const each = (keys: string) => `{{#each (ordered_sections "${keys}")}}{{> (lookup . "partial") ..}}{{/each}}`;
    const renderRun = (keys: string, data: object) => handlebars.compile(INLINES + each(keys))(data);

    it("keeps it first while the others follow the CV order", () => {
      expect(renderRun("about_me,summary,experience", { section_order: ["experience", "summary"] })).toBe(
        "[about][experience][summary]"
      );
    });

    it("ignores an about_me entry in the CV order, wherever it is listed", () => {
      expect(renderRun("about_me,summary,experience", { section_order: ["experience", "summary", "about_me"] })).toBe(
        "[about][experience][summary]"
      );
      expect(renderRun("about_me,summary,experience", { section_order: ["about_me", "experience"] })).toBe(
        "[about][experience][summary]"
      );
    });

    it("keeps the position the template gives it in the run", () => {
      expect(renderRun("summary,about_me,experience", { section_order: ["experience"] })).toBe(
        "[experience][about][summary]"
      );
      expect(renderRun("summary,experience,about_me", { section_order: ["experience"] })).toBe(
        "[experience][summary][about]"
      );
    });

    it("keeps the template's order without a section order", () => {
      expect(renderRun("about_me,summary,experience", {})).toBe("[about][summary][experience]");
    });
  });

  it("names each run's own partials when the call passes the run's index", () => {
    const runs =
      '{{#*inline "cv_section_skills_0"}}[side skills]{{/inline}}' +
      '{{#*inline "cv_section_summary_0"}}[side summary]{{/inline}}' +
      '{{#*inline "cv_section_skills_1"}}[main skills]{{/inline}}' +
      '{{#each (ordered_sections "skills,summary" 0)}}{{> (lookup . "partial") ..}}{{/each}}|' +
      '{{#each (ordered_sections "skills" 1)}}{{> (lookup . "partial") ..}}{{/each}}';

    expect(handlebars.compile(runs)({ section_order: ["summary"] })).toBe("[side summary][side skills]|[main skills]");
  });
});
