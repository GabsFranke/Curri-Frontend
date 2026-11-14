import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Subscription, SubscriptionTierConfig } from "@/types/billing.types";
import { formatShortDate } from "@/lib/formatters";
import PlanChangeDialog from "../PlanChangeDialog";

const subscribeToPlan = jest.fn();
const cancelSubscription = jest.fn();
const reactivateSubscription = jest.fn();
const showSnackbar = jest.fn();
const billingState: { subscription: Subscription | null } = { subscription: null };

jest.mock("@/store/billingStore", () => ({
  useBillingStore: (selector: (state: typeof billingState) => unknown) => selector(billingState),
}));
jest.mock("@/hooks/useBillingActions", () => ({
  useBillingActions: () => ({ subscribeToPlan, cancelSubscription, reactivateSubscription }),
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
const PRO: SubscriptionTierConfig = {
  ...BASIC,
  tier: "PRO",
  monthlyCreditsCents: 1000,
  pricePerMonth: 100 / 12,
  variantId: "v-pro",
  totalCreditsCents: 12000,
  billingIntervalMonths: 12,
  totalPrice: 100,
};
const TIERS = [BASIC, PREMIUM, PRO];

// A 30 day period; with the clock at 11 November noon, 20 days are left.
const NOW = new Date("2026-11-11T12:00:00Z");
const subscriptionOn = (tier: "BASIC" | "PREMIUM", cancelling = false): Subscription =>
  ({
    tier,
    plan_id: tier === "BASIC" ? "v-basic" : "v-premium",
    status: "ACTIVE",
    cancel_at_period_end: cancelling,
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

  it("across intervals, charges the new price minus credit for the time left, with a new period from today", () => {
    // The real invoice: BASIC $10 monthly, period 2026-11-13T22:36:50Z to 2026-12-13T22:36:50Z, changed to
    // PRO $100 yearly at 2026-11-13T23:10:45Z: Lemon Squeezy charged $90.01 and renews a year on.
    billingState.subscription = {
      ...subscriptionOn("BASIC"),
      current_period_start: "2026-11-13T22:36:50Z",
      current_period_end: "2026-12-13T22:36:50Z",
    } as Subscription;
    render(
      <ThemeProvider theme={createAppTheme()}>
        <PlanChangeDialog
          variantId="v-pro"
          tiers={TIERS}
          onClose={onClose}
          onError={onError}
          now={new Date("2026-11-13T23:10:45Z")}
        />
      </ThemeProvider>
    );

    // 100 - 10 * 43166.08 min / 43200 min = 90.01; credits at $1.20 per dollar = 108.01.
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "You pay $90.01 now: the Pro price minus credit for the 30 days left on Basic, plus tax if any, " +
        "and $108.01 of credits are added once the payment goes through."
    );
    expect(screen.getByRole("dialog")).toHaveTextContent(
      `Your new period starts today and renews on ${formatShortDate("2027-11-13T23:10:45Z")} at $100.00 a year.`
    );
    expect(screen.getByRole("dialog")).not.toHaveTextContent("From ");
    expect(screen.getByRole("dialog")).toHaveTextContent("final charge");
  });

  it("puts a renewal on a day the month lacks on that month's last day", () => {
    billingState.subscription = {
      ...subscriptionOn("BASIC"),
      current_period_start: "2028-02-29T12:00:00Z",
      current_period_end: "2028-03-29T12:00:00Z",
    } as Subscription;
    render(
      <ThemeProvider theme={createAppTheme()}>
        <PlanChangeDialog
          variantId="v-pro"
          tiers={TIERS}
          onClose={onClose}
          onError={onError}
          now={new Date("2028-02-29T12:00:00Z")}
        />
      </ThemeProvider>
    );

    expect(screen.getByRole("dialog")).toHaveTextContent(`renews on ${formatShortDate("2029-02-28T12:00:00Z")}`);
  });

  it("an upgrade while the plan is cancelled also says it resumes the plan", () => {
    billingState.subscription = subscriptionOn("BASIC", true);

    renderDialog("v-premium");

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "This also resumes your plan, which was set to end on Dec 1, 2026."
    );
  });

  it("an upgrade of an active plan does not mention resuming", () => {
    renderDialog("v-premium");

    expect(screen.getByRole("dialog")).not.toHaveTextContent("resumes");
  });

  it("a lower plan cancels the current one: it stays active until the period ends, nothing is charged", () => {
    billingState.subscription = subscriptionOn("PREMIUM");

    renderDialog("v-basic");

    expect(screen.getByRole("dialog", { name: "Switch to Basic" })).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Your Premium plan stays active, with its credits, until Dec 1, 2026, then ends. Nothing is charged or refunded. " +
        "After that, subscribe to Basic here. You can resume Premium until then."
    );
    expect(screen.getByRole("dialog")).not.toHaveTextContent("final charge");
  });

  it("the current plan while cancelled is resumed, nothing is charged", () => {
    billingState.subscription = subscriptionOn("PREMIUM", true);

    renderDialog("v-premium");

    expect(screen.getByRole("dialog", { name: "Resume Premium" })).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Premium renews on Dec 1, 2026 at $30.00 a month, as before. Nothing is charged now."
    );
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

  it("keeps the upgrade's text while it fades out, though the change reloads the subscription first", async () => {
    // The change reloads the subscription before the page closes the dialog: the reloaded plan ranks the
    // same as the target, which would read as resuming it.
    subscribeToPlan.mockImplementationOnce(async () => {
      billingState.subscription = subscriptionOn("PREMIUM");
    });
    function Page() {
      const [picked, setPicked] = React.useState<string | null>("v-premium");
      return (
        <ThemeProvider theme={createAppTheme()}>
          <PlanChangeDialog variantId={picked} tiers={TIERS} onClose={() => setPicked(null)} onError={onError} now={NOW} />
        </ThemeProvider>
      );
    }
    render(<Page />);

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(showSnackbar).toHaveBeenCalled());
    expect(screen.getByText("Switch to Premium")).toBeInTheDocument();
    expect(screen.queryByText(/Resume/)).not.toBeInTheDocument();
  });

  it("confirms a lower plan by cancelling, not by changing the plan", async () => {
    billingState.subscription = subscriptionOn("PREMIUM");
    cancelSubscription.mockResolvedValue(undefined);
    renderDialog("v-basic");

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(cancelSubscription).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(showSnackbar).toHaveBeenCalledWith("Premium ends on Dec 1, 2026. After that, subscribe to Basic.", "success")
    );
    expect(subscribeToPlan).not.toHaveBeenCalled();
    expect(reactivateSubscription).not.toHaveBeenCalled();
  });

  it("confirms resuming by reactivating the plan", async () => {
    billingState.subscription = subscriptionOn("PREMIUM", true);
    reactivateSubscription.mockResolvedValue(undefined);
    renderDialog("v-premium");

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(reactivateSubscription).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(showSnackbar).toHaveBeenCalledWith("Premium renews on Dec 1, 2026.", "success"));
    expect(subscribeToPlan).not.toHaveBeenCalled();
    expect(cancelSubscription).not.toHaveBeenCalled();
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
