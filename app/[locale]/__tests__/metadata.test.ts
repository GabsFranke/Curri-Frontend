/**
 * The public pages' metadata: each page's own title, description and share
 * card, built on the root layout's metadataBase, title template and share
 * image.
 */

import { existsSync } from "fs";
import path from "path";
import type { Metadata } from "next";
import { rootMetadata } from "../rootMetadata";
import { metadata as home } from "../page";
import { metadata as pricing } from "../pricing/page";
import { metadata as features } from "../features/page";
import { metadata as resumeBuilder } from "../features/resume-builder/page";
import { metadata as atsOptimization } from "../features/ats-optimization/page";
import { metadata as careerCoaching } from "../features/career-coaching/page";
import { metadata as jobSearch } from "../features/job-search/page";
import { metadata as applicationTracker } from "../features/application-tracker/page";
import { metadata as templates } from "../templates/page";
import { metadata as privacy } from "../privacy/page";
import { metadata as terms } from "../terms/page";
import { metadata as refund } from "../refund/page";
import { LONG_DASHES, UNBACKED_CLAIMS } from "./claims.harness";

const root = rootMetadata("en");

/**
 * The public pages with static metadata. The root layout's title template
 * applies to every one, the home page's included: its served title ended
 * in " | Curri | Curri".
 */
const templatedPages: Record<string, Metadata> = {
  "/": home,
  "/pricing": pricing,
  "/features": features,
  "/features/resume-builder": resumeBuilder,
  "/features/ats-optimization": atsOptimization,
  "/features/career-coaching": careerCoaching,
  "/features/job-search": jobSearch,
  "/features/application-tracker": applicationTracker,
  "/templates": templates,
  "/privacy": privacy,
  "/terms": terms,
  "/refund": refund,
};

const allMetadata: Record<string, Metadata> = { root, ...templatedPages };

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
  ])("gives %s the Open Graph locale %s", (locale, ogLocale) => {
    expect(rootMetadata(locale).openGraph).toMatchObject({ locale: ogLocale });
  });
});

describe("home page metadata", () => {
  it("names no Twitter account: the site links none", () => {
    expect(home.twitter).not.toHaveProperty("site");
    expect(home.twitter).not.toHaveProperty("creator");
  });
});

describe("public pages' metadata", () => {
  it.each(Object.entries(templatedPages))("%s leaves the ' | Curri' suffix to the title template", (_, metadata) => {
    expect(root.title).toMatchObject({ template: "%s | Curri" });
    expect(metadata.title).not.toMatch(/\| Curri$/);
  });

  it.each(Object.entries(allMetadata))("%s shares only images the site serves", (_, metadata) => {
    for (const url of shareImages(metadata)) {
      const file = path.join(process.cwd(), "public", new URL(url, "https://curri-ai.com").pathname);
      expect([url, existsSync(file)]).toEqual([url, true]);
    }
  });

  // The generated `opengraph-image` of /features, each feature page and /templates is their share image: a metadata image would replace it.
  it.each(Object.entries({ features, resumeBuilder, atsOptimization, careerCoaching, jobSearch, applicationTracker, templates }))(
    "%s names no share image, so its generated one is used",
    (_, metadata) => {
      expect(shareImages(metadata)).toEqual([]);
    }
  );

  it("each have their own title and description", () => {
    const pages = Object.values(templatedPages);
    for (const key of ["title", "description"] as const) {
      const values = pages.map((metadata) => metadata[key]);
      expect(values.every((value) => typeof value === "string" && value.length > 0)).toBe(true);
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it.each(Object.entries(templatedPages))("%s makes no unbacked claims in its title, description or share card", (_, metadata) => {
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
  it.each(
    Object.entries({ pricing, features, resumeBuilder, atsOptimization, careerCoaching, jobSearch, applicationTracker, templates })
  )("%s names the site in its share card", (_, metadata) => {
    expect(metadata.openGraph).toMatchObject({ siteName: "Curri" });
  });
});
