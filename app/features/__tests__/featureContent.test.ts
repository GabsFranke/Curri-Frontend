/**
 * The feature pages' words: none of the invented claims of the old pages, the
 * overview links each feature page, and every page has three steps and a FAQ.
 */

import { allFeatureContent, overviewContent } from "../featureContent";

const BANNED = [
  /95%/,
  /thousands of/i,
  /traditional builders/i,
  /\d+% of/,
  /\d[\d,]*\+? (users|job seekers|customers)/i,
  // Unverifiable or untrue: no timing is measured, template previews use a sample CV,
  // and the pricing page lists no chat rates.
  /few minutes/i,
  /with your own content/i,
  /pricing page lists/i,
];
const DASHES = new RegExp("[\u2013\u2014]");

describe("feature page content", () => {
  it.each(Object.entries(allFeatureContent))("%s has no banned claims or long dashes", (_name, content) => {
    const text = JSON.stringify(content);

    BANNED.forEach((claim) => expect(text).not.toMatch(claim));
    expect(text).not.toMatch(DASHES);
  });

  it.each(Object.entries(allFeatureContent))("%s has three steps, an example and a FAQ", (_name, content) => {
    expect(content.steps).toHaveLength(3);
    expect(content.example.output.marks.every((mark) => content.example.output.text.includes(mark))).toBe(true);
    expect(content.faqs.length).toBeGreaterThan(0);
  });

  it("links the overview to the four feature pages", () => {
    expect(overviewContent.cards?.items.map((card) => card.href)).toEqual([
      "/features/resume-builder",
      "/features/ats-optimization",
      "/features/professional-templates",
      "/features/career-coaching",
    ]);
  });
});
