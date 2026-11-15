/**
 * The pricing page: plans above the fold priced for the chosen model (every
 * subscription tier the billing config sells), buying through the billing
 * hooks, a subscriber's plan shown as active, the payment result from the URL
 * and the checkout, and an FAQ whose JSON-LD matches what the page shows.
 */

import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
const QUARTERLY_TIER = {
  ...MONTHLY_TIER,
  tier: "STANDARD",
  variantId: "variant-quarterly",
  totalCreditsCents: 3500,
  billingIntervalMonths: 3,
  totalPrice: 30,
};
const YEARLY_TIER = {
  ...MONTHLY_TIER,
  tier: "PREMIUM",
  variantId: "variant-yearly",
  totalCreditsCents: 15000,
  billingIntervalMonths: 12,
  totalPrice: 120,
};
// Out of order, as a config may list them: the card's amounts go smallest first.
const TOP_UPS = [
  { amountCents: 10000, label: "$100", variantId: "variant-100" },
  { amountCents: 1000, label: "$10", variantId: "variant-10" },
];
let mockBillingLoaded = true;
jest.mock("@/hooks/useBillingConfig", () => ({
  useBillingConfig: () =>
    mockBillingLoaded
      ? {
          config: { fundingOptions: TOP_UPS, lowBalanceThresholdCents: 100 },
          tiers: [MONTHLY_TIER, QUARTERLY_TIER, YEARLY_TIER],
          isLoading: false,
        }
      : { config: null, tiers: [], isLoading: true },
}));

const mockSubscribeToPlan = jest.fn();
const mockPurchaseCredits = jest.fn();
const mockCancelSubscription = jest.fn();
const mockReactivateSubscription = jest.fn();
jest.mock("@/hooks/useBillingActions", () => ({
  useBillingActions: () => ({
    subscribeToPlan: mockSubscribeToPlan,
    purchaseCredits: mockPurchaseCredits,
    cancelSubscription: mockCancelSubscription,
    reactivateSubscription: mockReactivateSubscription,
    isLoading: false,
  }),
}));

let mockSubscription: {
  tier: string;
  plan_id?: string;
  cancel_at_period_end?: boolean;
  current_period_start?: string;
  current_period_end?: string;
} | null = null;
let mockSubscriptionError: string | null = null;
const mockFetchSubscription = jest.fn(() => Promise.resolve());
jest.mock("@/store/billingStore", () => ({
  useBillingStore: (
    select: (state: {
      subscription: unknown;
      subscriptionError: string | null;
      fetchSubscription: () => Promise<void>;
    }) => unknown
  ) =>
    select({
      subscription: mockSubscription,
      subscriptionError: mockSubscriptionError,
      fetchSubscription: mockFetchSubscription,
    }),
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
  mockSubscriptionError = null;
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

  it("shows every subscription tier the billing config sells", () => {
    renderPage();

    expect(screen.getAllByRole("article").map((article) => article.getAttribute("aria-labelledby"))).toEqual([
      "plan-free-title",
      "plan-basic-title",
      "plan-standard-title",
      "plan-premium-title",
      "plan-one-time-title",
    ]);
    expect(within(card("Quarterly")).getByText("$30.00")).toBeInTheDocument();
    expect(within(card("Quarterly")).getByText("/quarter")).toBeInTheDocument();
    expect(within(card("Quarterly")).getByText("$35.00 in credits each quarter, cancel any time")).toBeInTheDocument();
    expect(within(card("Yearly")).getByText("$120.00")).toBeInTheDocument();
    expect(within(card("Yearly")).getByText("/year")).toBeInTheDocument();
    expect(within(card("Yearly")).getByText("$150.00 in credits each year, cancel any time")).toBeInTheDocument();
  });

  it("prices one-time credits from the configured amounts, never as any amount", () => {
    const { container } = renderPage();

    expect(within(card("One-time")).getByText("From $10.00")).toBeInTheDocument();
    expect(
      within(card("One-time"))
        .getAllByRole("radio")
        .map((radio) => radio.textContent)
    ).toEqual(["$10.00", "$100.00"]);
    expect(container).not.toHaveTextContent(/any amount/i);
  });

  it("shows the URL's payment success", () => {
    mockSearch = "success=true";

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(/^Payment successful\.$/);
    expect(screen.queryByText(/Redirecting/)).not.toBeInTheDocument();
  });

  it("shows the URL's payment error", () => {
    mockSearch = "error=true&error_message=Card%20declined";

    renderPage();

    expect(screen.getByText("Card declined")).toBeInTheDocument();
  });

  it("preselects the URL's top-up amount and marks its card", () => {
    mockSearch = "priceId=variant-100";

    renderPage();

    expect(within(card("One-time")).getByRole("radio", { name: "$100.00" })).toHaveAttribute("aria-checked", "true");
    expect(card("One-time")).toHaveAttribute("data-preselected", "true");
    expect(card("Monthly")).toHaveAttribute("data-preselected", "false");
  });

  it.each([
    ["Monthly", "variant-monthly"],
    ["Quarterly", "variant-quarterly"],
    ["Yearly", "variant-yearly"],
  ])("marks the %s card when the URL names its variant", (name, variantId) => {
    mockSearch = `priceId=${variantId}`;

    renderPage();

    expect(card(name)).toHaveAttribute("data-preselected", "true");
    expect(card("One-time")).toHaveAttribute("data-preselected", "false");
    expect(within(card("One-time")).getByRole("radio", { name: "$10.00" })).toHaveAttribute("aria-checked", "true");
  });

  it("counts CVs on every card for the chosen model", () => {
    renderPage();

    expect(screen.getByRole("radio", { name: "GLM" })).toHaveAttribute("aria-checked", "true");
    // $5.00 less the $0.20 import, at $0.35 a CV.
    expect(within(card("Free")).getByText("about 13 CVs after your profile import")).toBeInTheDocument();
    expect(within(card("Monthly")).getByText("about 31 CVs a month")).toBeInTheDocument();
    expect(within(card("Quarterly")).getByText("about 100 CVs a quarter")).toBeInTheDocument();
    expect(within(card("One-time")).getByText("about 28 CVs per $10.00")).toBeInTheDocument();
    expect(screen.getByText(/about \$0\.35 per CV, \$0\.20 per profile import/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Claude Sonnet" }));

    expect(screen.getByRole("radio", { name: "Claude Sonnet" })).toHaveAttribute("aria-checked", "true");
    // $5.00 less the $0.50 import, at $0.50 a CV.
    expect(within(card("Free")).getByText("about 9 CVs after your profile import")).toBeInTheDocument();
    expect(within(card("Monthly")).getByText("about 22 CVs a month")).toBeInTheDocument();
    expect(within(card("One-time")).getByText("about 20 CVs per $10.00")).toBeInTheDocument();

    fireEvent.click(within(card("One-time")).getByRole("radio", { name: "$100.00" }));
    expect(within(card("One-time")).getByText("about 200 CVs per $100.00")).toBeInTheDocument();
    expect(screen.getByText(/about \$0\.50 per CV, \$0\.50 per profile import/)).toBeInTheDocument();
  });

  it("estimates a first month under the plans with the page's model, linking up to the plans", () => {
    renderPage();

    const section = screen.getByRole("region", { name: "What will my CVs cost?" });
    const estimate = within(section).getByRole("group", { name: "What will my CVs cost?" });
    // One model control on the page: the estimate follows it.
    expect(within(estimate).queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(within(estimate).getByText("6 CVs with GLM, covered by your $5 credit")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Claude Sonnet" }));

    expect(within(estimate).getByText("6 CVs with Claude Sonnet, covered by your $5 credit")).toBeInTheDocument();

    fireEvent.change(within(estimate).getByRole("slider", { name: "CVs this month" }), { target: { value: "12" } });

    expect(within(estimate).getByText("12 CVs with Claude Sonnet, $1.50 past your $5 credit")).toBeInTheDocument();
    expect(within(estimate).getByRole("link", { name: "See the plans" })).toHaveAttribute("href", "#plans");
    expect(document.getElementById("plans")).toContainElement(card("Monthly"));
  });

  it("renders the plans from the constants while billing config loads", () => {
    mockBillingLoaded = false;

    renderPage();

    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(within(card("Monthly")).getByText("$10.00")).toBeInTheDocument();
    expect(within(card("Monthly")).getByText("$11.00 in credits each month, cancel any time")).toBeInTheDocument();
    expect(within(card("One-time")).getByText("From $10.00")).toBeInTheDocument();
    expect(within(card("One-time")).getByRole("link", { name: "Buy credits" })).toBeEnabled();
  });

  it("sends visitors to log in, coming back to the plan they picked", () => {
    renderPage();

    expect(within(card("Free")).getByRole("link", { name: "Start free" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );

    // Plain links: the Auth0 /auth routes need a full page load, not the client router.
    expect(within(card("Monthly")).getByRole("link", { name: "Subscribe" })).toHaveAttribute(
      "href",
      `/auth/login?returnTo=${encodeURIComponent("/pricing?priceId=variant-monthly")}`
    );
    expect(within(card("Yearly")).getByRole("link", { name: "Subscribe" })).toHaveAttribute(
      "href",
      `/auth/login?returnTo=${encodeURIComponent("/pricing?priceId=variant-yearly")}`
    );

    fireEvent.click(within(card("One-time")).getByRole("radio", { name: "$100.00" }));
    expect(within(card("One-time")).getByRole("link", { name: "Buy $100.00" })).toHaveAttribute(
      "href",
      `/auth/login?returnTo=${encodeURIComponent("/pricing?priceId=variant-100")}`
    );
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockSubscribeToPlan).not.toHaveBeenCalled();
    expect(mockPurchaseCredits).not.toHaveBeenCalled();
    expect(mockFetchSubscription).not.toHaveBeenCalled();
  });

  it("buys through the billing actions when signed in, once the subscription is known", async () => {
    mockUser = { sub: "auth0|1" };
    let finishCheck = () => {};
    mockFetchSubscription.mockImplementationOnce(() => new Promise<void>((resolve) => (finishCheck = resolve)));

    renderPage();

    expect(mockFetchSubscription).toHaveBeenCalledTimes(1);
    expect(within(card("Free")).getByText("Given at sign-up")).toBeInTheDocument();
    // A subscriber pressing Subscribe would start a second subscription.
    expect(within(card("Monthly")).getByRole("button", { name: "Subscribe" })).toBeDisabled();

    await act(async () => finishCheck());
    fireEvent.click(within(card("Monthly")).getByRole("button", { name: "Subscribe" }));
    expect(mockSubscribeToPlan).toHaveBeenCalledWith("variant-monthly", "BASIC");

    fireEvent.click(within(card("One-time")).getByRole("button", { name: "Buy $10.00" }));
    expect(mockPurchaseCredits).toHaveBeenCalledWith("variant-10");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("keeps the plan buttons off and says so when reading the subscription failed", async () => {
    mockUser = { sub: "auth0|1" };
    mockSubscriptionError = "Network Error";

    renderPage();

    await act(async () => {});
    expect(within(card("Monthly")).getByRole("button", { name: "Subscribe" })).toBeDisabled();
    expect(screen.getByText(/Could not load your subscription/)).toBeInTheDocument();
  });

  it("shows the active plan to its subscriber, with Upgrade and Switch plan on the others", async () => {
    mockUser = { sub: "auth0|1" };
    mockSubscription = {
      tier: "STANDARD",
      current_period_start: "2026-11-01T12:00:00Z",
      current_period_end: "2026-12-01T12:00:00Z",
    };
    mockSubscribeToPlan.mockResolvedValue(undefined);

    renderPage();

    expect(within(card("Quarterly")).getByText("Active plan")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Subscribe" })).not.toBeInTheDocument();
    const upgrade = within(card("Yearly")).getByRole("button", { name: "Upgrade" });
    await waitFor(() => expect(upgrade).toBeEnabled());
    // A plan change asks first and is sent only on Confirm.
    fireEvent.click(upgrade);
    expect(screen.getByRole("dialog", { name: "Switch to Premium" })).toBeInTheDocument();
    expect(mockSubscribeToPlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mockSubscribeToPlan).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    fireEvent.click(upgrade);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(mockSubscribeToPlan).toHaveBeenLastCalledWith("variant-yearly", "PREMIUM"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    fireEvent.click(within(card("Monthly")).getByRole("button", { name: "Switch plan" }));
    expect(screen.getByRole("dialog", { name: "Switch to Basic" })).toHaveTextContent(
      "Your Standard plan stays active, with its credits, until Dec 1, 2026, then ends. " +
        "Nothing is charged or refunded. After that, subscribe to Basic here. You can resume Standard until then."
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    // A lower plan cancels the current one; it never changes the plan.
    await waitFor(() => expect(mockCancelSubscription).toHaveBeenCalledTimes(1));
    expect(mockSubscribeToPlan).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // No primary Subscribe for someone who already has a plan.
    expect(screen.getAllByRole("article").flatMap((plan) => [...plan.querySelectorAll(".MuiButton-contained")])).toHaveLength(0);
  });

  it("while the plan is cancelled, offers Resume on it, a disabled From button on lower plans and Upgrade on higher ones", async () => {
    mockUser = { sub: "auth0|1" };
    mockSubscription = {
      tier: "STANDARD",
      plan_id: "variant-quarterly",
      cancel_at_period_end: true,
      current_period_start: "2026-11-01T12:00:00Z",
      current_period_end: "2026-12-01T12:00:00Z",
    };
    mockReactivateSubscription.mockResolvedValue(undefined);

    renderPage();

    expect(within(card("Quarterly")).queryByText("Active plan")).not.toBeInTheDocument();
    const resume = within(card("Quarterly")).getByRole("button", { name: "Resume Standard" });
    await waitFor(() => expect(resume).toBeEnabled());
    expect(within(card("Monthly")).getByRole("button", { name: "From Dec 1, 2026" })).toBeDisabled();
    await waitFor(() => expect(within(card("Yearly")).getByRole("button", { name: "Upgrade" })).toBeEnabled());

    fireEvent.click(resume);

    expect(screen.getByRole("dialog", { name: "Resume Standard" })).toHaveTextContent(
      "Standard renews on Dec 1, 2026 at $30.00 a quarter, as before. Nothing is charged now."
    );
    expect(mockReactivateSubscription).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(mockReactivateSubscription).toHaveBeenCalledTimes(1));
    expect(mockSubscribeToPlan).not.toHaveBeenCalled();
  });

  it("has one contained button among the plans: Monthly's", () => {
    renderPage();

    const contained = screen.getAllByRole("article").flatMap((plan) => [...plan.querySelectorAll(".MuiButton-contained")]);
    expect(contained).toHaveLength(1);
    expect(within(card("Monthly")).getByRole("link", { name: "Subscribe" })).toHaveClass("MuiButton-contained");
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
