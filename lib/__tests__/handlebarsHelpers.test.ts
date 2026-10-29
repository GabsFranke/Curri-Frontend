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
