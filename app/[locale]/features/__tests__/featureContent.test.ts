/**
 * The feature pages' words: none of the invented claims of the old pages, the
 * tour's bands link their pages in order, and every page has three steps and a FAQ.
 */

import { LONG_DASHES, UNBACKED_CLAIMS } from "../../__tests__/claims.harness";
import { allFeatureContent, tourContent } from "./englishContent.harness";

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
    expect(content.seo.path).toMatch(/^\/(features(\/[a-z-]+)?|templates)$/);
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

  it("links the tour's bands to their pages in order", () => {
    expect(tourContent.bands.map((band) => band.links[0].href)).toEqual([
      "/features/resume-builder",
      "/features/ats-optimization",
      "/templates",
      "/features/job-search",
      "/features/application-tracker",
      "/features/career-coaching",
    ]);
  });

  it("is its own page in its metadata and has a FAQ", () => {
    expect(tourContent.seo.path).toBe("/features");
    expect(tourContent.seo.title).not.toMatch(/\| Curri$/);
    expect(tourContent.seo.featureList.length).toBeGreaterThan(0);
    expect(tourContent.faqs.length).toBeGreaterThan(0);
  });
});
