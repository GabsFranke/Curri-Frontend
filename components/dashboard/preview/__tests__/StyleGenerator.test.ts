import { StyleGenerator } from "../StyleGenerator";
import type { StyleVariables } from "@/types/style.types";

const css = (page: Record<string, unknown>) =>
  StyleGenerator.generateA4ConstraintCSS({ layout: { page } } as unknown as StyleVariables);

/** The break rule of sections and of items in the generated CSS. */
const rules = (page: Record<string, unknown>) => {
  const text = css(page);
  return {
    section: /\.cv-section, section \{\s*page-break-inside: (\w+)/.exec(text)![1],
    item: /\.experience-item[^{]*\{\s*page-break-inside: (\w+)/.exec(text)![1],
  };
};

describe("StyleGenerator page break settings", () => {
  it("allows section breaks and refuses item breaks when nothing is set", () => {
    expect(rules({})).toEqual({ section: "auto", item: "avoid" });
  });

  it.each([
    ["false", "avoid"],
    [" FALSE ", "avoid"],
    ["true", "auto"],
    [" True ", "auto"],
    [false, "avoid"],
    [true, "auto"],
    [0, "avoid"],
  ])("reads the stored %j for section breaks as %s", (value, expected) => {
    expect(rules({ allow_section_breaks: value }).section).toBe(expected);
    expect(rules({ allowSectionBreaks: value }).section).toBe(expected);
  });

  it.each([
    ["false", "avoid"],
    ["true", "auto"],
    [" TRUE ", "auto"],
    [true, "auto"],
    [false, "avoid"],
    [1, "auto"],
  ])("reads the stored %j for item breaks as %s", (value, expected) => {
    expect(rules({ allow_item_breaks: value }).item).toBe(expected);
    expect(rules({ allowItemBreaks: value }).item).toBe(expected);
  });

  it("uses the fallback for null", () => {
    expect(rules({ allow_section_breaks: null, allow_item_breaks: null })).toEqual({ section: "auto", item: "avoid" });
  });
});
