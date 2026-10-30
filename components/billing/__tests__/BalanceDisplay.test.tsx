import React from "react";
import { render as rtlRender, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import BalanceDisplay from "../BalanceDisplay";

const appTheme = createAppTheme();
const render = (ui: React.ReactElement) =>
  rtlRender(ui, { wrapper: ({ children }) => <ThemeProvider theme={appTheme}>{children}</ThemeProvider> });

describe("BalanceDisplay", () => {
  const mockOnRefresh = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should render loading state", () => {
    render(
      <BalanceDisplay
        balanceCents={null}
        isLoading={true}
        error={null}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText("Loading balance...")).toBeInTheDocument();
  });

  it("should render balance correctly", () => {
    render(
      <BalanceDisplay
        balanceCents={1050} // $10.50
        isLoading={false}
        error={null}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText("$10.50")).toBeInTheDocument();
    expect(screen.getByText("Available credits")).toBeInTheDocument();
  });

  it("should render error state", () => {
    render(
      <BalanceDisplay
        balanceCents={null}
        isLoading={false}
        error="Failed to fetch balance"
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText("Error loading balance")).toBeInTheDocument();
  });

  it("should show low balance indicator when balance is below threshold", () => {
    render(
      <BalanceDisplay
        balanceCents={300} // $3.00 - below default threshold of $5.00
        isLoading={false}
        error={null}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText("$3.00")).toBeInTheDocument();
    // Check for warning icon tooltip
    expect(
      screen.getByLabelText("Low balance - consider adding funds")
    ).toBeInTheDocument();
  });

  it("should not show low balance indicator when balance is above threshold", () => {
    render(
      <BalanceDisplay
        balanceCents={1000} // $10.00 - above default threshold of $5.00
        isLoading={false}
        error={null}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText("$10.00")).toBeInTheDocument();
    // Warning icon should not be present
    expect(
      screen.queryByLabelText("Low balance - consider adding funds")
    ).not.toBeInTheDocument();
  });

  it("should call onRefresh when refresh button is clicked", () => {
    render(
      <BalanceDisplay
        balanceCents={1000}
        isLoading={false}
        error={null}
        onRefresh={mockOnRefresh}
      />
    );

    // Find and click the refresh button
    const refreshButton = screen.getByLabelText("Refresh balance");
    fireEvent.click(refreshButton);

    expect(mockOnRefresh).toHaveBeenCalledTimes(1);
  });

  it("should render compact variant correctly", () => {
    render(
      <BalanceDisplay
        balanceCents={1050}
        isLoading={false}
        error={null}
        onRefresh={mockOnRefresh}
        variant="compact"
      />
    );

    expect(screen.getByText("$10.50")).toBeInTheDocument();
    // Compact variant should not show "Available credits" label
    expect(screen.queryByText("Available credits")).not.toBeInTheDocument();
  });

  it("should not show refresh button when showRefresh is false", () => {
    render(
      <BalanceDisplay
        balanceCents={1000}
        isLoading={false}
        error={null}
        onRefresh={mockOnRefresh}
        showRefresh={false}
      />
    );

    expect(screen.queryByLabelText("Refresh balance")).not.toBeInTheDocument();
  });

  it("should use custom low balance threshold", () => {
    render(
      <BalanceDisplay
        balanceCents={800} // $8.00
        isLoading={false}
        error={null}
        onRefresh={mockOnRefresh}
        lowBalanceThresholdCents={1000} // Set threshold to $10.00
      />
    );

    // Should show low balance indicator since $8.00 < $10.00
    expect(
      screen.getByLabelText("Low balance - consider adding funds")
    ).toBeInTheDocument();
  });

  it("should format zero balance correctly", () => {
    render(
      <BalanceDisplay
        balanceCents={0}
        isLoading={false}
        error={null}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText("$0.00")).toBeInTheDocument();
  });

  it("should show subscription context when provided", () => {
    const mockSubscription = {
      subscription_id: "sub_123",
      auth0_user_id: "user_123",
      plan_id: "pri_standard",
      payment_provider: "lemon_squeezy" as const,
      status: "ACTIVE" as const,
      tier: "STANDARD" as const,
      current_period_start: "2024-01-01T00:00:00Z",
      current_period_end: "2024-02-01T12:00:00Z",
      cancel_at_period_end: false,
      canceled_at: null,
      trial_ends_at: null,
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-01T00:00:00Z",
    };

    const mockTierConfig = {
      tier: "STANDARD" as const,
      monthlyCreditsCents: 600,
      pricePerMonth: 6,
      variantId: "pri_standard",
      description: "$6/month",
      totalCreditsCents: 600,
      billingIntervalMonths: 1,
      totalPrice: 6,
    };

    render(
      <BalanceDisplay
        balanceCents={1000}
        subscription={mockSubscription}
        tierConfig={mockTierConfig}
        isLoading={false}
        error={null}
        onRefresh={mockOnRefresh}
        showSubscriptionContext={true}
      />
    );

    expect(screen.getByText("Next credit addition")).toBeInTheDocument();
    expect(screen.getByText(/\$6\.00/)).toBeInTheDocument();
    expect(screen.getByText(/Feb 1, 2024/)).toBeInTheDocument();
  });
});
