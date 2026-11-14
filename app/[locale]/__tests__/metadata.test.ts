/**
 * The public pages' metadata: each page's own title, description and share
 * card, built on the root layout's metadataBase, title template and share
 * image.
 */

import { existsSync } from "fs";
import path from "path";
import type { Metadata } from "next";
import { rootMetadata } from "../rootMetadata";
import { generateMetadata as home } from "../page";
import { generateMetadata as pricing } from "../pricing/page";
import { generateMetadata as features } from "../features/page";
import { generateMetadata as resumeBuilder } from "../features/resume-builder/page";
import { generateMetadata as atsOptimization } from "../features/ats-optimization/page";
import { generateMetadata as careerCoaching } from "../features/career-coaching/page";
import { generateMetadata as jobSearch } from "../features/job-search/page";
import { generateMetadata as applicationTracker } from "../features/application-tracker/page";
import { generateMetadata as templates } from "../templates/page";
import { metadata as privacy } from "../privacy/page";
import { metadata as terms } from "../terms/page";
import { metadata as refund } from "../refund/page";
import { LONG_DASHES, UNBACKED_CLAIMS } from "./claims.harness";

let root: Metadata;

/** The route params of an English request, which the pages' `generateMetadata` read the locale from. */
const englishParams = { params: Promise.resolve({ locale: "en" }) };

/**
 * The public pages' metadata, resolved for English once before the tests: the home, pricing and
 * feature pages generate theirs from the locale; the legal pages have static metadata.
 * The root layout's title template applies to every one, the home page's included: its served
 * title ended in " | Curri | Curri".
 */
const generators: Record<string, () => Metadata | Promise<Metadata>> = {
  "/": () => home(englishParams),
  "/pricing": () => pricing(englishParams),
  "/features": () => features(englishParams),
  "/features/resume-builder": () => resumeBuilder(englishParams),
  "/features/ats-optimization": () => atsOptimization(englishParams),
  "/features/career-coaching": () => careerCoaching(englishParams),
  "/features/job-search": () => jobSearch(englishParams),
  "/features/application-tracker": () => applicationTracker(englishParams),
  "/templates": () => templates(englishParams),
  "/privacy": () => privacy,
  "/terms": () => terms,
  "/refund": () => refund,
};

const templatedPages: Record<string, Metadata> = {};
const allMetadata: Record<string, Metadata> = {};

beforeAll(async () => {
  root = await rootMetadata("en");
  allMetadata.root = root;
  for (const [path, generate] of Object.entries(generators)) {
    templatedPages[path] = await generate();
    allMetadata[path] = templatedPages[path];
  }
});

const pagePaths = Object.keys(generators);
const generatedSharePaths = [
  "/features",
  "/features/resume-builder",
  "/features/ats-optimization",
  "/features/career-coaching",
  "/features/job-search",
  "/features/application-tracker",
  "/templates",
];
const siteNamedPaths = ["/pricing", ...generatedSharePaths];

type ImageEntry = string | URL | { url: string | URL };

/** Every share image URL `metadata` names, Open Graph and Twitter. */
function shareImages(metadata: Metadata): string[] {
  const entries = [metadata.openGraph?.images, metadata.twitter?.images].flatMap(
    (images) => (images === undefined ? [] : Array.isArray(images) ? images : [images]) as ImageEntry[]
  );
  return entries.map((entry) => String(typeof entry === "object" && "url" in entry ? entry.url : entry));
}

describe("root layout metadata", () => {
  // Next gives a page without its own openGraph or twitter the layout's, and
  // fills their title and description from the page's own when the layout's leave them out.
  it("leaves the share card's URL, title and description to each page", () => {
    for (const key of ["url", "title", "description"]) expect(root.openGraph).not.toHaveProperty(key);
    for (const key of ["title", "description"]) expect(root.twitter).not.toHaveProperty(key);
  });
});

describe("root layout metadata by locale", () => {
  it.each([
    ["en", "en_US"],
    ["es", "es_ES"],
    ["pt", "pt_BR"],
    ["fr", "fr_FR"],
    ["de", "de_DE"],
    ["it", "it_IT"],
  ])("gives %s the Open Graph locale %s", async (locale, ogLocale) => {
    expect((await rootMetadata(locale)).openGraph).toMatchObject({ locale: ogLocale });
  });
});

describe("home page metadata", () => {
  it("names no Twitter account: the site links none", () => {
    expect(templatedPages["/"].twitter).not.toHaveProperty("site");
    expect(templatedPages["/"].twitter).not.toHaveProperty("creator");
  });
});

describe("public pages' metadata", () => {
  it.each(pagePaths)("%s leaves the ' | Curri' suffix to the title template", (pagePath) => {
    expect(root.title).toMatchObject({ template: "%s | Curri" });
    expect(templatedPages[pagePath].title).not.toMatch(/\| Curri$/);
  });

  it.each(["root", ...pagePaths])("%s shares only images the site serves", (key) => {
    for (const url of shareImages(allMetadata[key])) {
      const file = path.join(process.cwd(), "public", new URL(url, "https://curri-ai.com").pathname);
      expect([url, existsSync(file)]).toEqual([url, true]);
    }
  });

  // The generated `opengraph-image` of /features, each feature page and /templates is their share image: a metadata image would replace it.
  it.each(generatedSharePaths)("%s names no share image, so its generated one is used", (pagePath) => {
    expect(shareImages(templatedPages[pagePath])).toEqual([]);
  });

  it("each have their own title and description", () => {
    const pages = Object.values(templatedPages);
    for (const key of ["title", "description"] as const) {
      const values = pages.map((metadata) => metadata[key]);
      expect(values.every((value) => typeof value === "string" && value.length > 0)).toBe(true);
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it.each(pagePaths)("%s makes no unbacked claims in its title, description or share card", (pagePath) => {
    const metadata = templatedPages[pagePath];
    const text = JSON.stringify([metadata.title, metadata.description, metadata.openGraph, metadata.twitter]);

    UNBACKED_CLAIMS.forEach((claim) => expect(text).not.toMatch(claim));
    expect(text).not.toMatch(LONG_DASHES);
  });

  it.each(["/privacy", "/terms", "/refund"])("%s is its own canonical", (pagePath) => {
    expect(templatedPages[pagePath].alternates?.canonical).toBe(pagePath);
  });
});

describe("pricing and feature pages' metadata", () => {
  // A page's own openGraph replaces the root layout's, so each names the site itself.
  it.each(siteNamedPaths)("%s names the site in its share card", (pagePath) => {
    expect(templatedPages[pagePath].openGraph).toMatchObject({ siteName: "Curri" });
  });
});
