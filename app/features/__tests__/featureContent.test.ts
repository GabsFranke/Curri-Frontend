/**
 * The feature pages' words: none of the invented claims of the old pages, the
 * overview links each feature page, and every page has three steps and a FAQ.
 */

import { LONG_DASHES, UNBACKED_CLAIMS } from "../../__tests__/claims.harness";
import { allFeatureContent, overviewContent, tourContent } from "../featureContent";

describe("feature page content", () => {
  // The text, the metadata words and the structured data's feature list, all in the content.
  it.each(Object.entries({ ...allFeatureContent, tour: tourContent }))(
    "%s has no unbacked claims or long dashes",
    (_name, content) => {
      const text = JSON.stringify(content);

      UNBACKED_CLAIMS.forEach((claim) => expect(text).not.toMatch(claim));
      expect(text).not.toMatch(LONG_DASHES);
    }
  );

  it.each(Object.entries(allFeatureContent))("%s is its own page in its metadata", (_name, content) => {
    expect(content.seo.path).toMatch(/^\/features(\/[a-z-]+)?$/);
    expect(content.seo.title).not.toMatch(/\| Curri$/);
    expect(content.seo.featureList.length).toBeGreaterThan(0);
  });

  it("gives every feature page its own path", () => {
    const paths = Object.values(allFeatureContent).map((content) => content.seo.path);
    expect(new Set(paths).size).toBe(paths.length);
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
