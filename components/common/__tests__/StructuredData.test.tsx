/**
 * The site-wide JSON-LD makes only claims the site itself backs: Google
 * penalizes structured data the visible page does not support.
 */

import { existsSync } from "fs";
import path from "path";
import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { boardCollectionPage } from "@/app/[locale]/jobs/boardSeo";
import Footer from "@/components/layout/Footer";
import PricingSection from "@/components/landing/PricingSection";
import { createAppTheme } from "@/styles/theme";
import { UNBACKED_CLAIMS } from "@/app/[locale]/__tests__/claims.harness";
import { FeatureStructuredData } from "../FeatureStructuredData";
import { OrganizationStructuredData, WebsiteStructuredData } from "../StructuredData";

type JsonLd = Record<string, unknown>;

/** Renders `ui` in the public site's theme (its components read `theme.tokens`). */
const renderThemed = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme("dark")}>{ui}</ThemeProvider>);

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
  it("makes no unbacked claims", () => {
    const text = JSON.stringify(jsonLdOf(<WebsiteStructuredData />));

    UNBACKED_CLAIMS.forEach((claim) => expect(text).not.toMatch(claim));
  });

  it("has no offer: the prices are the backend's Lemon Squeezy variants, set at deploy time", () => {
    expect(jsonLdOf(<WebsiteStructuredData />)).not.toHaveProperty("offers");
  });

  it("names the app as the feature pages' SoftwareApplication does", () => {
    const app = jsonLdOf(<WebsiteStructuredData />);

    expect(app.name).toBe((featurePage().about as JsonLd).name);
  });

  it("lists only AI providers the home page shows", () => {
    const featureList = jsonLdOf(<WebsiteStructuredData />).featureList as string[];
    const models = featureList.map((feature) => /^Fast, Standard and Best AI levels \((.+)\)$/.exec(feature)?.[1]).filter(Boolean);
    // The pricing section's model toggle names every model the home page offers.
    renderThemed(<PricingSection />);

    expect(models).toHaveLength(1);
    for (const model of models[0]!.split(" and ")) {
      expect(screen.getByRole("radio", { name: new RegExp(model) })).toBeInTheDocument();
    }
  });

  it("promises no CV in seconds: the hero says minutes", () => {
    expect(jsonLdOf(<WebsiteStructuredData />).description).not.toMatch(/seconds/i);
  });
});

describe("Organization", () => {
  it("claims no social profile: the site links none", () => {
    expect(jsonLdOf(<OrganizationStructuredData />)).not.toHaveProperty("sameAs");
  });

  it("gives the address of the footer's Contact link", () => {
    const contactPoint = jsonLdOf(<OrganizationStructuredData />).contactPoint as JsonLd;
    renderThemed(<Footer />);

    expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute("href", `mailto:${contactPoint.email}`);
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
