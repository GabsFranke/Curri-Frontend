import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Subscription, SubscriptionTierConfig } from "@/types/billing.types";
import { AddCredit, type AddCreditProps } from "../AddCredit";

const subscribeToPlan = jest.fn();
const purchaseCredits = jest.fn();
const fetchBalance = jest.fn();
const fetchSubscription = jest.fn();
const mutate = jest.fn();
const reactivateSubscription = jest.fn();
const billingState: { subscription: Subscription | null } = { subscription: null };
const listeners: Record<string, (data?: unknown) => void> = {};

jest.mock("@/store/billingStore", () => ({
  useBillingStore: Object.assign(
    (selector: (state: typeof billingState) => unknown) => selector(billingState),
    { getState: () => ({ fetchBalance, fetchSubscription }) }
  ),
}));
jest.mock("swr", () => ({
  mutate: (...args: unknown[]) => mutate(...args),
}));
jest.mock("@/hooks/useBillingActions", () => ({
  useBillingActions: () => ({ subscribeToPlan, purchaseCredits, reactivateSubscription, isLoading: false }),
}));

const TIERS: SubscriptionTierConfig[] = [
  { tier: "BASIC", monthlyCreditsCents: 1100, pricePerMonth: 10, variantId: "v-basic", description: "Monthly", totalCreditsCents: 1100, billingIntervalMonths: 1, totalPrice: 10 },
];
const CONFIG = {
  fundingOptions: [500, 1000, 2500].map((cents) => ({ amountCents: cents, label: `$${cents / 100}`, variantId: `f${cents}` })),
  lowBalanceThresholdCents: 500,
};

let mockTiers = TIERS;
jest.mock("@/hooks/useBillingConfig", () => ({
  useBillingConfig: () => ({ config: CONFIG, tiers: mockTiers, isLoading: false, error: undefined }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/lib/logger", () => ({ __esModule: true, default: { debug: jest.fn(), info: jest.fn(), error: jest.fn() } }));
jest.mock("@/lib/lemon-squeezy", () => ({
  subscribeToLemonSqueezyEvent: (event: string, callback: (data?: unknown) => void) => {
    listeners[event] = callback;
    return () => delete listeners[event];
  },
}));

const renderAddCredit = (props: AddCreditProps = {}) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <AddCredit {...props} />
    </ThemeProvider>
  );

describe("AddCredit", () => {
  beforeEach(() => {
    billingState.subscription = null;
    mockTiers = TIERS;
    jest.clearAllMocks();
  });

  it("shows each plan's price, credits and bonus in dollars and cents", () => {
    renderAddCredit();

    const plan = screen.getByRole("article", { name: "Monthly" });
    expect(plan).toHaveTextContent("$10.00/month");
    expect(plan).toHaveTextContent("$11.00 in credits per month, includes $1.00 bonus");
    expect(within(plan).getByText("+10%")).toBeInTheDocument();
  });

  it("subscribes to a plan through the payment provider", () => {
    renderAddCredit();

    fireEvent.click(within(screen.getByRole("article", { name: "Monthly" })).getByRole("button", { name: "Upgrade" }));

    expect(subscribeToPlan).toHaveBeenCalledWith("v-basic", "BASIC");
  });

  it("asks a subscriber to confirm a plan change, and sends it only on Confirm", async () => {
    mockTiers = [
      ...TIERS,
      { ...TIERS[0], tier: "PREMIUM", variantId: "v-premium", totalCreditsCents: 9000, billingIntervalMonths: 3, totalPrice: 30 },
    ];
    billingState.subscription = {
      tier: "BASIC",
      status: "ACTIVE",
      current_period_start: "2026-11-01T12:00:00Z",
      current_period_end: "2026-12-01T12:00:00Z",
    } as Subscription;
    subscribeToPlan.mockResolvedValue(undefined);
    renderAddCredit();

    fireEvent.click(within(screen.getByRole("article", { name: "Quarterly" })).getByRole("button", { name: "Upgrade" }));

    expect(screen.getByRole("dialog", { name: "Switch to Premium" })).toBeInTheDocument();
    expect(subscribeToPlan).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(subscribeToPlan).toHaveBeenCalledWith("v-premium", "PREMIUM"));
    expect(subscribeToPlan).toHaveBeenCalledTimes(1);
  });

  it("marks the current plan instead of offering it", () => {
    billingState.subscription = { tier: "BASIC", status: "ACTIVE" } as Subscription;
    renderAddCredit();

    const plan = screen.getByRole("article", { name: "Monthly" });
    expect(within(plan).getByText("Current")).toBeInTheDocument();
    expect(within(plan).getByText("Active plan")).toBeInTheDocument();
    expect(within(plan).queryByRole("button")).not.toBeInTheDocument();
  });

  it("while the plan is cancelled, offers Resume on it and a disabled From button on lower plans", async () => {
    mockTiers = [
      ...TIERS,
      { ...TIERS[0], tier: "PREMIUM", variantId: "v-premium", totalCreditsCents: 9000, billingIntervalMonths: 3, totalPrice: 30 },
    ];
    billingState.subscription = {
      tier: "PREMIUM",
      plan_id: "v-premium",
      status: "ACTIVE",
      cancel_at_period_end: true,
      current_period_start: "2026-11-01T12:00:00Z",
      current_period_end: "2026-12-01T12:00:00Z",
    } as Subscription;
    reactivateSubscription.mockResolvedValue(undefined);
    renderAddCredit();

    const lower = screen.getByRole("article", { name: "Monthly" });
    expect(within(lower).getByRole("button", { name: "From Dec 1, 2026" })).toBeDisabled();

    const paid = screen.getByRole("article", { name: "Quarterly" });
    expect(within(paid).queryByText("Active plan")).not.toBeInTheDocument();
    fireEvent.click(within(paid).getByRole("button", { name: "Resume Premium" }));

    expect(screen.getByRole("dialog", { name: "Resume Premium" })).toHaveTextContent(
      "Premium renews on Dec 1, 2026 at $30.00 a quarter, as before. Nothing is charged now."
    );
    expect(reactivateSubscription).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(reactivateSubscription).toHaveBeenCalledTimes(1));
    expect(subscribeToPlan).not.toHaveBeenCalled();
  });

  it("while the plan is cancelled, a higher plan is still offered", () => {
    mockTiers = [
      ...TIERS,
      { ...TIERS[0], tier: "PREMIUM", variantId: "v-premium", totalCreditsCents: 9000, billingIntervalMonths: 3, totalPrice: 30 },
    ];
    billingState.subscription = {
      tier: "BASIC",
      plan_id: "v-basic",
      status: "ACTIVE",
      cancel_at_period_end: true,
      current_period_start: "2026-11-01T12:00:00Z",
      current_period_end: "2026-12-01T12:00:00Z",
    } as Subscription;
    renderAddCredit();

    const higher = screen.getByRole("article", { name: "Quarterly" });
    expect(within(higher).getByRole("button", { name: "Upgrade" })).toBeEnabled();
    expect(within(screen.getByRole("article", { name: "Monthly" })).getByRole("button", { name: "Resume Basic" })).toBeEnabled();
  });

  it("buys a one-time top-up, with $25.00 marked popular", () => {
    renderAddCredit();

    expect(screen.getByText("Popular")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Buy $25.00" }));

    expect(purchaseCredits).toHaveBeenCalledWith("f2500");
  });

  it("marks the card the URL asked for", () => {
    renderAddCredit({ preselectedPriceId: "f1000" });

    const card = screen.getByRole("button", { name: "Buy $10.00" }).parentElement;
    expect(card).toHaveAttribute("data-preselected", "true");
    expect(screen.getByRole("article", { name: "Monthly" })).toHaveAttribute("data-preselected", "false");
  });

  it("reports a purchase that fails", async () => {
    purchaseCredits.mockRejectedValue(new Error("Checkout unavailable"));
    const onPurchaseError = jest.fn();
    renderAddCredit({ onPurchaseError });

    fireEvent.click(screen.getByRole("button", { name: "Buy $5.00" }));

    await waitFor(() => expect(onPurchaseError).toHaveBeenCalledWith(new Error("Checkout unavailable")));
  });

  it("reports the checkout's errors", () => {
    const onPurchaseError = jest.fn();
    renderAddCredit({ onPurchaseError });

    act(() => listeners["Checkout.Error"]({ message: "Card declined" }));

    expect(onPurchaseError).toHaveBeenCalledWith(new Error("Checkout failed: Card declined"));
  });

  it("reports a checkout's success, then refreshes the balance, the plan and every list once the webhook has landed", async () => {
    jest.useFakeTimers();
    try {
      fetchBalance.mockResolvedValue(undefined);
      fetchSubscription.mockResolvedValue(undefined);
      const onPurchaseSuccess = jest.fn();
      renderAddCredit({ onPurchaseSuccess });

      await act(async () => {
        listeners["Checkout.Success"]();
      });
      expect(onPurchaseSuccess).toHaveBeenCalledTimes(1);
      expect(fetchBalance).not.toHaveBeenCalled();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(2000);
      });
      expect(fetchBalance).toHaveBeenCalledTimes(1);
      expect(fetchSubscription).toHaveBeenCalledTimes(1);
      expect(mutate).toHaveBeenCalledTimes(1);
      // Every SWR key, the transactions included.
      const matchesKey = mutate.mock.calls[0][0] as (key: unknown) => boolean;
      expect(matchesKey("transactions")).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});
