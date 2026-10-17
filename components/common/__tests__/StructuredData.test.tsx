/**
 * The site-wide JSON-LD makes only claims the site itself backs: Google
 * penalizes structured data the visible page does not support.
 */

import { existsSync } from "fs";
import path from "path";
import React from "react";
import { render, screen } from "@testing-library/react";
import { boardCollectionPage } from "@/app/jobs/boardSeo";
import Footer from "@/components/layout/Footer";
import { FeatureStructuredData } from "../FeatureStructuredData";
import { OrganizationStructuredData, WebsiteStructuredData } from "../StructuredData";
import TrustSignals from "../TrustSignals";

type JsonLd = Record<string, unknown>;

/** The one JSON-LD block `ui` renders, parsed. */
function jsonLdOf(ui: React.ReactElement): JsonLd {
  const { container, unmount } = render(ui);
  const scripts = container.querySelectorAll('script[type="application/ld+json"]');
  expect(scripts).toHaveLength(1);
  const data = JSON.parse(scripts[0].textContent ?? "");
  unmount();
  return data;
}

/** The file under `public/` that serves a site URL. */
function publicFileOf(url: string): string {
  return path.join(process.cwd(), "public", ...new URL(url).pathname.split("/"));
}

const featurePage = () =>
  jsonLdOf(
    <FeatureStructuredData
      name="Resume Builder - Curri"
      description="Build your resume."
      url="https://curri-ai.com/features/resume-builder"
      featureList={[]}
    />
  );

describe("home page WebApplication", () => {
  it("has no offer: the prices are the backend's Lemon Squeezy variants, set at deploy time", () => {
    expect(jsonLdOf(<WebsiteStructuredData />)).not.toHaveProperty("offers");
  });

  it("names the app as the feature pages' SoftwareApplication does", () => {
    const app = jsonLdOf(<WebsiteStructuredData />);

    expect(app.name).toBe((featurePage().about as JsonLd).name);
  });

  it("lists only AI providers the home page shows", () => {
    const featureList = jsonLdOf(<WebsiteStructuredData />).featureList as string[];
    const models = featureList.map((feature) => /^Multiple AI models \((.+)\)$/.exec(feature)?.[1]).filter(Boolean);
    render(<TrustSignals />);

    expect(models).toHaveLength(1);
    expect(screen.getByText(models[0]!)).toBeInTheDocument();
  });

  it("promises no CV in seconds: the hero says minutes", () => {
    expect(jsonLdOf(<WebsiteStructuredData />).description).not.toMatch(/seconds/i);
  });
});

describe("Organization", () => {
  it("claims no social profile: the site links none", () => {
    expect(jsonLdOf(<OrganizationStructuredData />)).not.toHaveProperty("sameAs");
  });

  it("gives the address of the footer's Contact Us link", () => {
    const contactPoint = jsonLdOf(<OrganizationStructuredData />).contactPoint as JsonLd;
    render(<Footer />);

    expect(screen.getByRole("link", { name: "Contact Us" })).toHaveAttribute("href", `mailto:${contactPoint.email}`);
  });

  it("has a logo the site serves", () => {
    expect(existsSync(publicFileOf(jsonLdOf(<OrganizationStructuredData />).logo as string))).toBe(true);
  });
});

describe("feature pages' WebPage", () => {
  it("is part of the same WebSite as the job board", () => {
    expect(featurePage().isPartOf).toEqual(boardCollectionPage().isPartOf);
  });
});
