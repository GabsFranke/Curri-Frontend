import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Subscription, SubscriptionTierConfig } from "@/types/billing.types";
import { BalancePanel, type BalancePanelProps } from "../BalancePanel";

const fetchSubscription = jest.fn();
const cancelSubscription = jest.fn();
const reactivateSubscription = jest.fn();
const getManagementUrl = jest.fn();
const showSnackbar = jest.fn();

jest.mock("@/store/billingStore", () => ({
  useBillingStore: () => ({ fetchSubscription }),
}));
jest.mock("@/hooks/useBillingActions", () => ({
  useBillingActions: () => ({ cancelSubscription, reactivateSubscription, getManagementUrl, isLoading: false }),
}));
jest.mock("@/hooks/useBillingConfig", () => ({
  useBillingConfig: () => ({
    tiers: [
      { tier: "BASIC", variantId: "v-basic" },
      { tier: "PREMIUM", variantId: "v-premium" },
    ],
  }),
}));
jest.mock("@/hooks/useSnackbar", () => ({
  useSnackbar: () => ({ showSnackbar }),
}));

const TIER: SubscriptionTierConfig = {
  tier: "BASIC",
  monthlyCreditsCents: 1100,
  pricePerMonth: 10,
  variantId: "v-basic",
  description: "Monthly credits",
  totalCreditsCents: 1100,
  billingIntervalMonths: 1,
  totalPrice: 10,
};

const subscription = (overrides: Partial<Subscription> = {}): Subscription => ({
  subscription_id: "sub_1",
  auth0_user_id: "user",
  tier: "BASIC",
  status: "ACTIVE",
  current_period_start: "2026-10-01T12:00:00Z",
  current_period_end: "2026-11-17T12:00:00Z",
  cancel_at_period_end: false,
  canceled_at: null,
  trial_ends_at: null,
  created_at: "2026-09-01T12:00:00Z",
  updated_at: "2026-10-01T12:00:00Z",
  plan_id: "plan",
  ...overrides,
});

const renderPanel = (props: Partial<BalancePanelProps> = {}) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <BalancePanel
        subscription={null}
        tierConfig={{ ...TIER, tier: "FREE", description: "Purchase credits when needed" }}
        balanceCents={1482.37}
        subscriptionBalanceCents={300}
        purchasedBalanceCents={1182.37}
        {...props}
      />
    </ThemeProvider>
  );

describe("BalancePanel", () => {
  it("shows the balance and its parts in dollars and cents", () => {
    renderPanel();

    expect(screen.getByTestId("billing-balance")).toHaveTextContent("$14.82");
    expect(screen.getByText("$3.00")).toBeInTheDocument();
    expect(screen.getByText("$11.82")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Low balance" })).not.toBeInTheDocument();
  });

  it("rounds the balance down, and shows one under a cent as <$0.01", () => {
    const { unmount } = renderPanel({ balanceCents: 999.8086 });
    expect(screen.getByTestId("billing-balance")).toHaveTextContent("$9.99");
    unmount();

    renderPanel({ balanceCents: 0.5 });
    expect(screen.getByTestId("billing-balance")).toHaveTextContent("<$0.01");
  });

  it("shows the free plan with its description", () => {
    renderPanel();

    expect(screen.getByText("Free plan")).toBeInTheDocument();
    expect(screen.getByText("Purchase credits when needed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel plan" })).not.toBeInTheDocument();
  });

  it("says nothing of locked features when the free plan has no description", () => {
    renderPanel({ tierConfig: null });

    expect(screen.getByText("Free plan")).toBeInTheDocument();
    expect(screen.queryByText(/unlock/i)).not.toBeInTheDocument();
  });

  it("warns under the low balance threshold", () => {
    renderPanel({ balanceCents: 300 });

    expect(screen.getByRole("img", { name: "Low balance" })).toBeInTheDocument();
  });

  it("refreshes from the refresh button", () => {
    const onRefresh = jest.fn();
    renderPanel({ onRefresh });

    fireEvent.click(screen.getByRole("button", { name: "Refresh balance" }));

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("shows an active plan with its credits, next billing date and actions", () => {
    renderPanel({ subscription: subscription(), tierConfig: TIER });

    expect(screen.getByText("Basic")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Monthly credits")).toBeInTheDocument();
    expect(screen.getByText("$11.00")).toBeInTheDocument();
    expect(screen.getByText("Next billing")).toBeInTheDocument();
    expect(screen.getByText("Nov 17, 2026")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Payment method" }));
    expect(getManagementUrl).toHaveBeenCalledTimes(1);
  });

  it("cancels the plan from an inline confirmation", async () => {
    cancelSubscription.mockResolvedValue(undefined);
    renderPanel({ subscription: subscription(), tierConfig: TIER });

    fireEvent.click(screen.getByRole("button", { name: "Cancel plan" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const confirm = screen.getByRole("group", { name: "Cancel subscription?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Cancel subscription" }));

    await waitFor(() => expect(fetchSubscription).toHaveBeenCalled());
    expect(cancelSubscription).toHaveBeenCalledTimes(1);
    expect(showSnackbar).toHaveBeenCalledWith("Subscription will be cancelled at the end of your billing period", "success");
    expect(screen.queryByRole("group", { name: "Cancel subscription?" })).not.toBeInTheDocument();
  });

  it("keeps the plan when the confirmation is dismissed", () => {
    renderPanel({ subscription: subscription(), tierConfig: TIER });

    fireEvent.click(screen.getByRole("button", { name: "Cancel plan" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep subscription" }));

    expect(cancelSubscription).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancel plan" })).toHaveFocus();
  });

  it("closes the confirmation on Escape", () => {
    renderPanel({ subscription: subscription(), tierConfig: TIER });

    fireEvent.click(screen.getByRole("button", { name: "Cancel plan" }));
    const confirm = screen.getByRole("group", { name: "Cancel subscription?" });
    expect(within(confirm).getByRole("button", { name: "Cancel subscription" })).toHaveFocus();
    fireEvent.keyDown(confirm, { key: "Escape" });

    expect(confirm).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel plan" })).toHaveFocus();
  });

  it("offers to reactivate a plan that ends at the period end", async () => {
    reactivateSubscription.mockResolvedValue(undefined);
    renderPanel({ subscription: subscription({ cancel_at_period_end: true }), tierConfig: TIER });

    expect(screen.getByText("Ends on")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel plan" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reactivate plan" }));

    await waitFor(() => expect(showSnackbar).toHaveBeenCalledWith("Subscription reactivated successfully", "success"));
    expect(reactivateSubscription).toHaveBeenCalledTimes(1);
  });

  it("shows the status and trial end of a plan on trial", () => {
    renderPanel({ subscription: subscription({ status: "TRIALING", trial_ends_at: "2026-11-02T12:00:00Z" }), tierConfig: TIER });

    expect(screen.getByText("Trial")).toBeInTheDocument();
    expect(screen.getByText("Trial ends")).toBeInTheDocument();
    expect(screen.getByText("Nov 2, 2026")).toBeInTheDocument();
  });

  it("says when a scheduled downgrade starts, and shows nothing of it otherwise", () => {
    const { unmount } = renderPanel({
      subscription: subscription({ tier: "PREMIUM", plan_id: "v-basic" }),
    });
    expect(screen.getByText("Premium until Nov 17, 2026, then Basic")).toBeInTheDocument();
    unmount();

    renderPanel({ subscription: subscription({ tier: "PREMIUM", plan_id: "v-premium" }) });
    expect(screen.queryByText(/until .*, then/)).not.toBeInTheDocument();
  });
});
