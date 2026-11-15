/**
 * The generated share image of /features, each feature page and /templates:
 * its size, type and alt text, and that its label and title are the page
 * content's. next/og is replaced by a recorder that keeps the element drawn.
 */

import type { ReactElement, ReactNode } from "react";
import {
  applicationTrackerContent,
  atsOptimizationContent,
  careerCoachingContent,
  jobSearchContent,
  resumeBuilderContent,
  templatesContent,
  tourContent,
} from "../features/__tests__/englishContent.harness";
import features, * as featuresImage from "../features/opengraph-image";
import resumeBuilder, * as resumeBuilderImage from "../features/resume-builder/opengraph-image";
import atsOptimization, * as atsOptimizationImage from "../features/ats-optimization/opengraph-image";
import careerCoaching, * as careerCoachingImage from "../features/career-coaching/opengraph-image";
import jobSearch, * as jobSearchImage from "../features/job-search/opengraph-image";
import applicationTracker, * as applicationTrackerImage from "../features/application-tracker/opengraph-image";
import templates, * as templatesImage from "../templates/opengraph-image";

jest.mock("next/og", () => ({
  ImageResponse: class {
    constructor(public element: ReactElement) {}
  },
}));

/** Every string in a React element tree, in order. */
function texts(node: ReactNode): string[] {
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) return node.flatMap(texts);
  if (node && typeof node === "object" && "props" in node) return texts((node as ReactElement<{ children?: ReactNode }>).props.children);
  return [];
}

/** The label and the title a route's image draws: the strings after the mark and the name "Curri". */
async function drawn(image: (props: { params: Promise<{ locale: string }> }) => unknown) {
  const response = (await image({ params: Promise.resolve({ locale: "en" }) })) as { element: ReactElement };
  const [, , label, title] = texts(response.element);
  return { label, title };
}

const routes = [
  { path: "/features", image: features, module: featuresImage, content: tourContent, label: "Features" },
  { path: "/features/resume-builder", image: resumeBuilder, module: resumeBuilderImage, content: resumeBuilderContent, label: resumeBuilderContent.eyebrow },
  { path: "/features/ats-optimization", image: atsOptimization, module: atsOptimizationImage, content: atsOptimizationContent, label: atsOptimizationContent.eyebrow },
  { path: "/features/career-coaching", image: careerCoaching, module: careerCoachingImage, content: careerCoachingContent, label: careerCoachingContent.eyebrow },
  { path: "/features/job-search", image: jobSearch, module: jobSearchImage, content: jobSearchContent, label: jobSearchContent.eyebrow },
  { path: "/features/application-tracker", image: applicationTracker, module: applicationTrackerImage, content: applicationTrackerContent, label: applicationTrackerContent.eyebrow },
  { path: "/templates", image: templates, module: templatesImage, content: templatesContent, label: "Templates" },
];

describe.each(routes)("$path share image", ({ image, module, content, label }) => {
  it("is a 1200 by 630 PNG with its title as alt text", () => {
    expect(module.size).toEqual({ width: 1200, height: 630 });
    expect(module.contentType).toBe("image/png");
    expect(module.alt).toBe(`${content.title} | Curri`);
  });

  it("draws the content's label and title", async () => {
    expect(label).toBeTruthy();
    expect(await drawn(image)).toEqual({ label, title: content.title });
  });
});
