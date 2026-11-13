import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Subscription, SubscriptionTierConfig } from "@/types/billing.types";
import PlanChangeDialog from "../PlanChangeDialog";

const subscribeToPlan = jest.fn();
const showSnackbar = jest.fn();
const billingState: { subscription: Subscription | null } = { subscription: null };

jest.mock("@/store/billingStore", () => ({
  useBillingStore: (selector: (state: typeof billingState) => unknown) => selector(billingState),
}));
jest.mock("@/hooks/useBillingActions", () => ({
  useBillingActions: () => ({ subscribeToPlan }),
}));
jest.mock("@/hooks/useSnackbar", () => ({
  useSnackbar: () => ({ showSnackbar }),
}));
jest.mock("@/lib/logger", () => ({ __esModule: true, default: { debug: jest.fn(), info: jest.fn(), error: jest.fn() } }));

const BASIC: SubscriptionTierConfig = {
  tier: "BASIC",
  monthlyCreditsCents: 1100,
  pricePerMonth: 10,
  variantId: "v-basic",
  description: "",
  totalCreditsCents: 1100,
  billingIntervalMonths: 1,
  totalPrice: 10,
};
const PREMIUM: SubscriptionTierConfig = {
  ...BASIC,
  tier: "PREMIUM",
  monthlyCreditsCents: 3300,
  pricePerMonth: 30,
  variantId: "v-premium",
  totalCreditsCents: 3300,
  totalPrice: 30,
};
const TIERS = [BASIC, PREMIUM];

// A 30 day period; with the clock at 11 November noon, 20 days are left.
const NOW = new Date("2026-11-11T12:00:00Z");
const subscriptionOn = (tier: "BASIC" | "PREMIUM", planId?: string): Subscription =>
  ({
    tier,
    plan_id: planId ?? (tier === "BASIC" ? "v-basic" : "v-premium"),
    status: "ACTIVE",
    current_period_start: "2026-11-01T12:00:00Z",
    current_period_end: "2026-12-01T12:00:00Z",
  }) as Subscription;

const onClose = jest.fn();
const onError = jest.fn();
const renderDialog = (variantId: string | null) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <PlanChangeDialog variantId={variantId} tiers={TIERS} onClose={onClose} onError={onError} now={NOW} />
    </ThemeProvider>
  );

describe("PlanChangeDialog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    billingState.subscription = subscriptionOn("BASIC");
  });

  it("shows an upgrade's estimated charge and credits, then the new price from the renewal date", () => {
    renderDialog("v-premium");

    expect(screen.getByRole("dialog", { name: "Switch to Premium" })).toBeInTheDocument();
    // (30 - 10) * 20 / 30 = 13.33; credits at $1.10 per dollar = 14.67.
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "You pay $13.33 now (the difference for the 20 days left in this period), plus tax if any, " +
        "and $14.67 of credits are added once the payment goes through."
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("From Dec 1, 2026 you pay $30.00 a month.");
    expect(screen.getByRole("dialog")).toHaveTextContent("final charge");
  });

  it("prorates by the exact time left, as Lemon Squeezy does", () => {
    // 37 minutes into the period: (30 - 10) * (30 days - 37 min) / 30 days = 19.98, as Lemon Squeezy
    // charged in a test upgrade; credits at $1.10 per dollar = 21.98, as the webhook granted.
    render(
      <ThemeProvider theme={createAppTheme()}>
        <PlanChangeDialog
          variantId="v-premium"
          tiers={TIERS}
          onClose={onClose}
          onError={onError}
          now={new Date("2026-11-01T12:37:00Z")}
        />
      </ThemeProvider>
    );

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "You pay $19.98 now (the difference for the 30 days left in this period), plus tax if any, " +
        "and $21.98 of credits are added once the payment goes through."
    );
  });

  it("schedules a downgrade for the renewal date: the paid plan stays, nothing is charged now", () => {
    billingState.subscription = subscriptionOn("PREMIUM");

    renderDialog("v-basic");

    expect(screen.getByRole("dialog", { name: "Switch to Basic" })).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "You keep Premium and your credits until Dec 1, 2026. From then you pay $10.00 a month. Nothing is charged now."
    );
    expect(screen.getByRole("dialog")).not.toHaveTextContent("final charge");
  });

  it("cancels a pending downgrade when the paid plan is picked again", () => {
    billingState.subscription = subscriptionOn("PREMIUM", "v-basic");

    renderDialog("v-premium");

    expect(screen.getByRole("dialog", { name: "Stay on Premium" })).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Your switch to Basic on Dec 1, 2026 is cancelled. Nothing is charged now."
    );
    expect(screen.getByRole("dialog")).not.toHaveTextContent("From then you pay");
    expect(subscribeToPlan).not.toHaveBeenCalled();
  });

  it("sends nothing before Confirm, and Cancel closes without sending", () => {
    renderDialog("v-premium");

    expect(subscribeToPlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(subscribeToPlan).not.toHaveBeenCalled();
  });

  it("sends the change once on a double click, then says credits come with the payment", async () => {
    let finish = () => {};
    subscribeToPlan.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    renderDialog("v-premium");

    const confirm = screen.getByRole("button", { name: "Confirm" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    expect(subscribeToPlan).toHaveBeenCalledTimes(1);
    expect(subscribeToPlan).toHaveBeenCalledWith("v-premium", "PREMIUM");
    expect(screen.getByRole("button", { name: "Confirm" })).toBeDisabled();

    await act(async () => finish());

    expect(showSnackbar).toHaveBeenCalledWith(
      "Your plan has changed. The added credits appear once the payment goes through.",
      "success"
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("confirms a downgrade by saying when the plan switches", async () => {
    billingState.subscription = subscriptionOn("PREMIUM");
    subscribeToPlan.mockResolvedValue(undefined);
    renderDialog("v-basic");

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(subscribeToPlan).toHaveBeenCalledWith("v-basic", "BASIC"));
    await waitFor(() =>
      expect(showSnackbar).toHaveBeenCalledWith("Your plan switches to Basic on Dec 1, 2026.", "success")
    );
  });

  it("confirms keeping the plan", async () => {
    billingState.subscription = subscriptionOn("PREMIUM", "v-basic");
    subscribeToPlan.mockResolvedValue(undefined);
    renderDialog("v-premium");

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(subscribeToPlan).toHaveBeenCalledWith("v-premium", "PREMIUM"));
    await waitFor(() => expect(showSnackbar).toHaveBeenCalledWith("You stay on Premium.", "success"));
  });

  it("reports a failed change and closes", async () => {
    subscribeToPlan.mockRejectedValue(new Error("Lemon Squeezy refused"));
    renderDialog("v-premium");

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(onError).toHaveBeenCalledWith(new Error("Lemon Squeezy refused")));
    expect(showSnackbar).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays closed without a plan picked", () => {
    renderDialog(null);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
