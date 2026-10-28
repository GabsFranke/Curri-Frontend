/**
 * The pricing page renders its content without the URL's search params (the
 * static prerender), and still applies them in the browser.
 */

import React from "react";
import { render, screen } from "@testing-library/react";
import PricingPageClient from "../PricingPageClient";

jest.mock("@auth0/nextjs-auth0", () => ({
  useUser: () => ({ user: undefined, isLoading: false }),
}));
jest.mock("@/components/common/StructuredData", () => ({
  FAQStructuredData: () => null,
}));
jest.mock("@/components/billing", () => ({
  PurchaseOptions: ({ preselectedPriceId }: { preselectedPriceId?: string }) => (
    <div data-testid="purchase-options" data-price={preselectedPriceId ?? ""} />
  ),
}));

let mockSearch = "";
/** Search params not known yet: what the static prerender sees. */
let mockSearchPending = false;
jest.mock("next/navigation", () => ({
  useSearchParams: () => {
    if (mockSearchPending) throw new Promise(() => {});
    return new URLSearchParams(mockSearch);
  },
  useRouter: () => ({ push: jest.fn() }),
}));

beforeEach(() => {
  mockSearch = "";
  mockSearchPending = false;
});

describe("PricingPageClient", () => {
  it("renders the page while the search params are not known", () => {
    mockSearchPending = true;

    render(<PricingPageClient />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Affordable AI Resume Builder");
    expect(screen.getByTestId("purchase-options")).toHaveAttribute("data-price", "");
  });

  it("preselects the URL's price and shows the payment result", () => {
    mockSearch = "priceId=variant-42&success=true";

    render(<PricingPageClient />);

    expect(screen.getByTestId("purchase-options")).toHaveAttribute("data-price", "variant-42");
    expect(screen.getByText("Payment successful! Redirecting to dashboard...")).toBeInTheDocument();
  });

  it("offers visitors the $5 free trial", () => {
    render(<PricingPageClient />);

    expect(screen.getByRole("heading", { level: 3, name: "We gift you $5 in credits" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start Free" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );
  });

  it("shows the URL's payment error", () => {
    mockSearch = "error=true&error_message=Card%20declined";

    render(<PricingPageClient />);

    expect(screen.getByText("Card declined")).toBeInTheDocument();
  });
});
