/**
 * Google only accepts FAQPage markup whose questions and answers the page
 * shows, word for word.
 */

import React from "react";
import { render, screen, within } from "@testing-library/react";
import PricingPageClient from "../PricingPageClient";

jest.mock("@auth0/nextjs-auth0", () => ({
  useUser: () => ({ user: undefined, isLoading: false }),
}));
jest.mock("@/components/billing", () => ({
  PurchaseOptions: () => null,
}));
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn() }),
}));

interface FaqEntry {
  question: string;
  answer: string;
}

/** The page's FAQPage JSON-LD entries, in order. */
function jsonLdFaqs(container: HTMLElement): FaqEntry[] {
  const blocks = [...container.querySelectorAll('script[type="application/ld+json"]')].map((script) =>
    JSON.parse(script.textContent ?? "")
  );
  const faqPages = blocks.filter((block) => block["@type"] === "FAQPage");
  expect(faqPages).toHaveLength(1);
  return faqPages[0].mainEntity.map((entry: { name: string; acceptedAnswer: { text: string } }) => ({
    question: entry.name,
    answer: entry.acceptedAnswer.text,
  }));
}

/** The FAQ the page shows: each question heading and the answer under it. */
function visibleFaqs(): FaqEntry[] {
  const section = screen.getByRole("heading", { name: "Resume Builder Pricing FAQ" }).parentElement!;
  return within(section)
    .getAllByRole("heading", { level: 6 })
    .map((heading) => ({
      question: heading.textContent ?? "",
      answer: heading.nextElementSibling?.textContent ?? "",
    }));
}

describe("pricing FAQ structured data", () => {
  it("holds exactly the questions and answers the page shows", () => {
    const { container } = render(<PricingPageClient />);

    const shown = visibleFaqs();
    expect(shown.length).toBeGreaterThan(0);
    expect(jsonLdFaqs(container)).toEqual(shown);
  });
});
