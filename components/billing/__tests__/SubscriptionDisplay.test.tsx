import React from "react";
import { render, screen } from "@testing-library/react";
import { SubscriptionDisplay } from "../SubscriptionDisplay";
import type {
  Subscription,
  SubscriptionTierConfig,
} from "@/types/billing.types";

describe("SubscriptionDisplay", () => {
  const defaultBalanceProps = {
    subscriptionBalanceCents: 0,
    purchasedBalanceCents: 0,
  };

  it("should show loading state", () => {
    render(
      <SubscriptionDisplay
        subscription={null}
        tierConfig={null}
        isLoading={true}
        error={null}
        balanceCents={null}
        {...defaultBalanceProps}
      />
    );
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("should show error state", () => {
    const errorMessage = "Failed to load subscription";
    render(
      <SubscriptionDisplay
        subscription={null}
        tierConfig={null}
        isLoading={false}
        error={errorMessage}
        balanceCents={null}
        {...defaultBalanceProps}
      />
    );
    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  it("should show FREE tier when no subscription", () => {
    const mockTierConfig: SubscriptionTierConfig = {
      tier: "FREE",
      monthlyCreditsCents: 0,
      pricePerMonth: 0,
      variantId: "",
      description: "Purchase credits when needed",
      totalCreditsCents: 0,
      billingIntervalMonths: 1,
      totalPrice: 0,
    };

    render(
      <SubscriptionDisplay
        subscription={null}
        tierConfig={mockTierConfig}
        isLoading={false}
        error={null}
        balanceCents={0}
        {...defaultBalanceProps}
      />
    );
    expect(screen.getByText("Free Plan")).toBeInTheDocument();
    expect(screen.getByText(mockTierConfig.description)).toBeInTheDocument();
  });

  it("should show active subscription details", () => {
    const mockSubscription: Subscription = {
      lemon_squeezy_subscription_id: "sub_123",
      paddle_subscription_id: null,
      auth0_user_id: "user_123",
      lemon_squeezy_plan_id: "pri_standard",
      paddle_plan_id: null,
      payment_provider: "lemon_squeezy" as const,
      status: "ACTIVE",
      tier: "STANDARD",
      current_period_start: "2024-01-01T00:00:00Z",
      current_period_end: "2024-01-31T12:00:00Z",
      cancel_at_period_end: false,
      canceled_at: null,
      trial_ends_at: null,
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-01T00:00:00Z",
    };

    const mockTierConfig: SubscriptionTierConfig = {
      tier: "STANDARD",
      monthlyCreditsCents: 600,
      pricePerMonth: 6,
      variantId: "pri_standard",
      description: "$6/month - Get $6 in credits monthly",
      totalCreditsCents: 600,
      billingIntervalMonths: 1,
      totalPrice: 6,
    };

    render(
      <SubscriptionDisplay
        subscription={mockSubscription}
        tierConfig={mockTierConfig}
        isLoading={false}
        error={null}
        balanceCents={1500}
        subscriptionBalanceCents={600}
        purchasedBalanceCents={900}
      />
    );
    expect(screen.getByText("STANDARD")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("$6.00")).toBeInTheDocument();
    expect(screen.getByText(/Jan 31, 2024/)).toBeInTheDocument();
  });

  it("should show cancellation warning when cancel_at_period_end is true", () => {
    const mockSubscription: Subscription = {
      lemon_squeezy_subscription_id: "sub_123",
      paddle_subscription_id: null,
      auth0_user_id: "user_123",
      lemon_squeezy_plan_id: "pri_standard",
      paddle_plan_id: null,
      payment_provider: "lemon_squeezy" as const,
      status: "ACTIVE",
      tier: "STANDARD",
      current_period_start: "2024-01-01T00:00:00Z",
      current_period_end: "2024-01-31T12:00:00Z",
      cancel_at_period_end: true,
      canceled_at: "2024-01-15T12:00:00Z",
      trial_ends_at: null,
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-15T00:00:00Z",
    };

    const mockTierConfig: SubscriptionTierConfig = {
      tier: "STANDARD",
      monthlyCreditsCents: 600,
      pricePerMonth: 6,
      variantId: "pri_standard",
      description: "$6/month - Get $6 in credits monthly",
      totalCreditsCents: 600,
      billingIntervalMonths: 1,
      totalPrice: 6,
    };

    render(
      <SubscriptionDisplay
        subscription={mockSubscription}
        tierConfig={mockTierConfig}
        isLoading={false}
        error={null}
        balanceCents={500}
        subscriptionBalanceCents={300}
        purchasedBalanceCents={200}
      />
    );
    expect(screen.getByText("Ends On")).toBeInTheDocument();
    expect(screen.getByText(/Jan 31, 2024/)).toBeInTheDocument();
  });

  it("should show past due status", () => {
    const mockSubscription: Subscription = {
      lemon_squeezy_subscription_id: "sub_123",
      paddle_subscription_id: null,
      auth0_user_id: "user_123",
      lemon_squeezy_plan_id: "pri_standard",
      paddle_plan_id: null,
      payment_provider: "lemon_squeezy" as const,
      status: "PASTDUE",
      tier: "STANDARD",
      current_period_start: "2024-01-01T00:00:00Z",
      current_period_end: "2024-02-01T00:00:00Z",
      cancel_at_period_end: false,
      canceled_at: null,
      trial_ends_at: null,
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-01T00:00:00Z",
    };

    const mockTierConfig: SubscriptionTierConfig = {
      tier: "STANDARD",
      monthlyCreditsCents: 600,
      pricePerMonth: 6,
      variantId: "pri_standard",
      description: "$6/month - Get $6 in credits monthly",
      totalCreditsCents: 600,
      billingIntervalMonths: 1,
      totalPrice: 6,
    };

    render(
      <SubscriptionDisplay
        subscription={mockSubscription}
        tierConfig={mockTierConfig}
        isLoading={false}
        error={null}
        balanceCents={0}
        {...defaultBalanceProps}
      />
    );
    expect(screen.getByText("Past Due")).toBeInTheDocument();
  });

  it("should show trial information when trial_ends_at is set", () => {
    const mockSubscription: Subscription = {
      lemon_squeezy_subscription_id: "sub_123",
      paddle_subscription_id: null,
      auth0_user_id: "user_123",
      lemon_squeezy_plan_id: "pri_standard",
      paddle_plan_id: null,
      payment_provider: "lemon_squeezy" as const,
      status: "TRIALING",
      tier: "STANDARD",
      current_period_start: "2024-01-01T00:00:00Z",
      current_period_end: "2024-02-01T00:00:00Z",
      cancel_at_period_end: false,
      canceled_at: null,
      trial_ends_at: "2024-01-15T12:00:00Z",
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-01T00:00:00Z",
    };

    const mockTierConfig: SubscriptionTierConfig = {
      tier: "STANDARD",
      monthlyCreditsCents: 600,
      pricePerMonth: 6,
      variantId: "pri_standard",
      description: "$6/month - Get $6 in credits monthly",
      totalCreditsCents: 600,
      billingIntervalMonths: 1,
      totalPrice: 6,
    };

    render(
      <SubscriptionDisplay
        subscription={mockSubscription}
        tierConfig={mockTierConfig}
        isLoading={false}
        error={null}
        balanceCents={2000}
        subscriptionBalanceCents={1500}
        purchasedBalanceCents={500}
      />
    );
    expect(screen.getByText("Trial Ends")).toBeInTheDocument();
    expect(screen.getByText(/Jan 15, 2024/)).toBeInTheDocument();
  });
});
