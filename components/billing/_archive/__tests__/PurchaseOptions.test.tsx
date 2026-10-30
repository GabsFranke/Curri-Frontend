/**
 * The free trial card: the first plan of both tabs on the pricing page, a
 * sign-up for visitors, and absent where the page does not ask for it.
 */

import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { PurchaseOptions } from "../PurchaseOptions";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@/store/billingStore", () => ({
  useBillingStore: () => ({ subscription: null }),
}));
jest.mock("@/hooks/useBillingActions", () => ({
  useBillingActions: () => ({ subscribeToPlan: jest.fn(), purchaseCredits: jest.fn(), isLoading: false }),
}));
jest.mock("@/hooks/useBillingConfig", () => ({
  useBillingConfig: () => ({
    config: {
      fundingOptions: [
        { amountCents: 1000, label: "10", variantId: "one-10" },
        { amountCents: 10000, label: "100", variantId: "one-100" },
      ],
    },
    tiers: [
      { tier: "BASIC", variantId: "sub-1", totalPrice: 10, totalCreditsCents: 1100, billingIntervalMonths: 1 },
      { tier: "PREMIUM", variantId: "sub-3", totalPrice: 30, totalCreditsCents: 3450, billingIntervalMonths: 3 },
      { tier: "PRO", variantId: "sub-12", totalPrice: 120, totalCreditsCents: 14400, billingIntervalMonths: 12 },
    ],
    isLoading: false,
    error: null,
  }),
}));
jest.mock("@/lib/lemon-squeezy", () => ({
  subscribeToLemonSqueezyEvent: () => () => {},
}));

/** Each plan card's title, in order. */
function cardTitles(): string[] {
  return screen.getAllByRole("heading", { level: 6 }).map((heading) => heading.textContent ?? "");
}

/** The grid cell holding the free trial card. */
function freeTrialCell(): Element | null {
  return screen.getByText("Free Trial").closest(".MuiGrid-root");
}

describe("PurchaseOptions free trial", () => {
  it("leads both tabs for visitors, with a sign-up", () => {
    render(<PurchaseOptions isAuthenticated={false} showFreeTrial />);

    expect(cardTitles()).toEqual(["Free Trial", "Monthly", "Quarterly", "Yearly"]);
    // Four plans: four to a row.
    expect(freeTrialCell()).toHaveClass("MuiGrid-grid-md-3");
    expect(screen.getByText("$5.00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start Free" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );

    fireEvent.click(screen.getByRole("tab", { name: "One-Time Purchase" }));

    expect(cardTitles()).toEqual(["Free Trial", "One-Time", "One-Time"]);
    // Three plans: three to a row.
    expect(freeTrialCell()).toHaveClass("MuiGrid-grid-md-4");
  });

  it("offers no sign-up to a signed-in user", () => {
    render(<PurchaseOptions isAuthenticated showFreeTrial />);

    expect(cardTitles()[0]).toBe("Free Trial");
    expect(screen.queryByRole("link", { name: "Start Free" })).not.toBeInTheDocument();
    expect(screen.getByText("Given at sign-up")).toBeInTheDocument();
  });

  it("is absent unless asked for", () => {
    render(<PurchaseOptions isAuthenticated />);

    expect(cardTitles()).toEqual(["Monthly", "Quarterly", "Yearly"]);
  });
});
