/**
 * The pricing page: plans above the fold priced for the chosen model, buying
 * through the billing hooks, the payment result from the URL and the checkout,
 * and an FAQ whose JSON-LD matches what the page shows.
 */

import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import PricingPageClient from "../PricingPageClient";

let mockUser: { sub: string } | undefined;
jest.mock("@auth0/nextjs-auth0", () => ({
  useUser: () => ({ user: mockUser, isLoading: false }),
}));

let mockSearch = "";
/** Search params not known yet: what the static prerender sees. */
let mockSearchPending = false;
const mockPush = jest.fn();
/** Stable across renders, like Next's router. */
const mockRouter = { push: mockPush };
jest.mock("next/navigation", () => ({
  useSearchParams: () => {
    if (mockSearchPending) throw new Promise(() => {});
    return new URLSearchParams(mockSearch);
  },
  useRouter: () => mockRouter,
}));

const MONTHLY_TIER = {
  tier: "BASIC",
  monthlyCreditsCents: 1100,
  pricePerMonth: 10,
  variantId: "variant-monthly",
  description: "",
  totalCreditsCents: 1100,
  billingIntervalMonths: 1,
  totalPrice: 10,
};
const TOP_UPS = [
  { amountCents: 500, label: "$5", variantId: "variant-5" },
  { amountCents: 1000, label: "$10", variantId: "variant-10" },
  { amountCents: 2500, label: "$25", variantId: "variant-25" },
];
let mockBillingLoaded = true;
jest.mock("@/hooks/useBillingConfig", () => ({
  useBillingConfig: () =>
    mockBillingLoaded
      ? { config: { fundingOptions: TOP_UPS, lowBalanceThresholdCents: 100 }, tiers: [MONTHLY_TIER], isLoading: false }
      : { config: null, tiers: [], isLoading: true },
}));

const mockSubscribeToPlan = jest.fn();
const mockPurchaseCredits = jest.fn();
jest.mock("@/hooks/useBillingActions", () => ({
  useBillingActions: () => ({
    subscribeToPlan: mockSubscribeToPlan,
    purchaseCredits: mockPurchaseCredits,
    isLoading: false,
  }),
}));

let mockSubscription: { tier: string } | null = null;
jest.mock("@/store/billingStore", () => ({
  useBillingStore: (select: (state: { subscription: unknown }) => unknown) => select({ subscription: mockSubscription }),
}));

const mockCheckoutHandlers: Record<string, (data?: unknown) => void> = {};
jest.mock("@/lib/lemon-squeezy", () => ({
  subscribeToLemonSqueezyEvent: (event: string, handler: (data?: unknown) => void) => {
    mockCheckoutHandlers[event] = handler;
    return () => delete mockCheckoutHandlers[event];
  },
}));

jest.mock("@/lib/logger", () => ({ __esModule: true, default: { info: jest.fn(), error: jest.fn(), debug: jest.fn() } }));

const theme = createAppTheme("dark");
const renderPage = () =>
  render(
    <ThemeProvider theme={theme}>
      <PricingPageClient />
    </ThemeProvider>
  );

const card = (name: string) => screen.getByRole("article", { name });

beforeEach(() => {
  mockUser = undefined;
  mockSearch = "";
  mockSearchPending = false;
  mockBillingLoaded = true;
  mockSubscription = null;
  jest.clearAllMocks();
});

describe("PricingPageClient", () => {
  it("renders the page while the search params are not known", () => {
    mockSearchPending = true;

    renderPage();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Pay for the CVs you make.");
    expect(card("Free")).toBeInTheDocument();
    expect(card("Monthly")).toBeInTheDocument();
    expect(card("One-time")).toBeInTheDocument();
  });

  it("shows the URL's payment success", () => {
    mockSearch = "success=true";

    renderPage();

    expect(screen.getByText("Payment successful! Redirecting to dashboard...")).toBeInTheDocument();
  });

  it("shows the URL's payment error", () => {
    mockSearch = "error=true&error_message=Card%20declined";

    renderPage();

    expect(screen.getByText("Card declined")).toBeInTheDocument();
  });

  it("preselects the URL's top-up amount and marks its card", () => {
    mockSearch = "priceId=variant-25";

    renderPage();

    expect(within(card("One-time")).getByRole("radio", { name: "$25.00" })).toHaveAttribute("aria-checked", "true");
    expect(card("One-time")).toHaveAttribute("data-preselected", "true");
    expect(card("Monthly")).toHaveAttribute("data-preselected", "false");
  });

  it("marks the monthly card when the URL names its variant", () => {
    mockSearch = "priceId=variant-monthly";

    renderPage();

    expect(card("Monthly")).toHaveAttribute("data-preselected", "true");
    expect(within(card("One-time")).getByRole("radio", { name: "$10.00" })).toHaveAttribute("aria-checked", "true");
  });

  it("counts CVs on every card for the chosen model", () => {
    renderPage();

    expect(screen.getByRole("radio", { name: "GLM" })).toHaveAttribute("aria-checked", "true");
    expect(within(card("Free")).getByText("about 10 CVs")).toBeInTheDocument();
    expect(within(card("Monthly")).getByText("about 23 CVs a month")).toBeInTheDocument();
    expect(within(card("One-time")).getByText("about 21 CVs per $10.00")).toBeInTheDocument();
    expect(screen.getByText(/about \$0\.46 per CV, \$0\.30 per profile import/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Claude Sonnet" }));

    expect(screen.getByRole("radio", { name: "Claude Sonnet" })).toHaveAttribute("aria-checked", "true");
    expect(within(card("Free")).getByText("about 3 CVs")).toBeInTheDocument();
    expect(within(card("Monthly")).getByText("about 7 CVs a month")).toBeInTheDocument();
    expect(within(card("One-time")).getByText("about 6 CVs per $10.00")).toBeInTheDocument();
    expect(screen.getByText(/about \$1\.56 per CV, \$1\.00 per profile import/)).toBeInTheDocument();
  });

  it("renders the plans from the constants while billing config loads", () => {
    mockBillingLoaded = false;

    renderPage();

    expect(within(card("Monthly")).getByText("$10.00")).toBeInTheDocument();
    expect(within(card("Monthly")).getByText("$11.00 in credits each month, cancel any time")).toBeInTheDocument();
    expect(within(card("One-time")).getByRole("button", { name: "Buy credits" })).toBeEnabled();
  });

  it("sends visitors to log in, coming back to the plan they picked", () => {
    renderPage();

    expect(within(card("Free")).getByRole("link", { name: "Start free" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );

    fireEvent.click(within(card("Monthly")).getByRole("button", { name: "Subscribe" }));
    expect(mockPush).toHaveBeenLastCalledWith(
      `/auth/login?returnTo=${encodeURIComponent("/pricing?priceId=variant-monthly")}`
    );

    fireEvent.click(within(card("One-time")).getByRole("radio", { name: "$25.00" }));
    fireEvent.click(within(card("One-time")).getByRole("button", { name: "Buy $25.00" }));
    expect(mockPush).toHaveBeenLastCalledWith(`/auth/login?returnTo=${encodeURIComponent("/pricing?priceId=variant-25")}`);
    expect(mockSubscribeToPlan).not.toHaveBeenCalled();
    expect(mockPurchaseCredits).not.toHaveBeenCalled();
  });

  it("buys through the billing actions when signed in", () => {
    mockUser = { sub: "auth0|1" };

    renderPage();

    expect(within(card("Free")).getByText("Given at sign-up")).toBeInTheDocument();
    fireEvent.click(within(card("Monthly")).getByRole("button", { name: "Subscribe" }));
    expect(mockSubscribeToPlan).toHaveBeenCalledWith("variant-monthly", "BASIC");

    fireEvent.click(within(card("One-time")).getByRole("button", { name: "Buy $10.00" }));
    expect(mockPurchaseCredits).toHaveBeenCalledWith("variant-10");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("shows the active plan to its subscriber", () => {
    mockUser = { sub: "auth0|1" };
    mockSubscription = { tier: "BASIC" };

    renderPage();

    expect(within(card("Monthly")).getByText("Active plan")).toBeInTheDocument();
    expect(within(card("Monthly")).queryByRole("button", { name: "Subscribe" })).not.toBeInTheDocument();
  });

  it("has one contained button among the plans: Monthly's", () => {
    renderPage();

    const plans = [card("Free"), card("Monthly"), card("One-time")];
    const contained = plans.flatMap((plan) => [...plan.querySelectorAll(".MuiButton-contained")]);
    expect(contained).toHaveLength(1);
    expect(within(card("Monthly")).getByRole("button", { name: "Subscribe" })).toHaveClass("MuiButton-contained");
  });

  it("goes to the dashboard after a checkout succeeds", () => {
    jest.useFakeTimers();
    try {
      renderPage();

      act(() => mockCheckoutHandlers["Checkout.Success"]());
      expect(screen.getByText("Payment successful! Redirecting to dashboard...")).toBeInTheDocument();
      expect(mockPush).not.toHaveBeenCalled();

      act(() => jest.advanceTimersByTime(2000));
      expect(mockPush).toHaveBeenCalledWith("/dashboard");
    } finally {
      jest.useRealTimers();
    }
  });

  it("shows a checkout error", () => {
    renderPage();

    act(() => mockCheckoutHandlers["Checkout.Error"]({ message: "Card declined" }));

    expect(screen.getByText("Checkout failed: Card declined")).toBeInTheDocument();
  });

  it("does not promise unlimited generations", () => {
    const { container } = renderPage();

    expect(container).not.toHaveTextContent(/unlimited generations/i);
  });
});

describe("pricing FAQ structured data", () => {
  it("holds exactly the questions and answers the page shows", () => {
    const { container } = renderPage();

    const blocks = [...container.querySelectorAll('script[type="application/ld+json"]')].map((script) =>
      JSON.parse(script.textContent ?? "")
    );
    const faqPages = blocks.filter((block) => block["@type"] === "FAQPage");
    expect(faqPages).toHaveLength(1);
    const jsonLd = faqPages[0].mainEntity.map((entry: { name: string; acceptedAnswer: { text: string } }) => ({
      question: entry.name,
      answer: entry.acceptedAnswer.text,
    }));

    const faqSection = screen.getByRole("region", { name: "Questions about pricing." });
    const shown = [...faqSection.querySelectorAll("details")].map((details) => ({
      question: details.querySelector("summary")?.textContent ?? "",
      answer: details.querySelector("p")?.textContent ?? "",
    }));

    expect(shown.length).toBeGreaterThan(0);
    expect(jsonLd).toEqual(shown);
  });
});
