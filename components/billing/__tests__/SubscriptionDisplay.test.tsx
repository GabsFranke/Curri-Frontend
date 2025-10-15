import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { SubscriptionDisplay } from "../SubscriptionDisplay";
import { useBillingStore } from "@/store/billingStore";
import type { Subscription, SubscriptionTierConfig } from "@/types/billing.types";

// Mock the billing store
jest.mock("@/store/billingStore");

const mockUseBillingStore = useBillingStore as jest.MockedFunction<typeof useBillingStore>;

describe("SubscriptionDisplay", () => {
  const mockFetchSubscription = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should show loading state", () => {
    mockUseBillingStore.mockReturnValue({
      subscription: null,
      tierConfig: null,
      isLoadingSubscription: true,
      subscriptionError: null,
      fetchSubscription: mockFetchSubscription,
      balanceCents: null,
      isLoading: false,
      error: null,
      fetchBalance: jest.fn(),
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<SubscriptionDisplay />);
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("should show error state", () => {
    const errorMessage = "Failed to load subscription";
    mockUseBillingStore.mockReturnValue({
      subscription: null,
      tierConfig: null,
      isLoadingSubscription: false,
      subscriptionError: errorMessage,
      fetchSubscription: mockFetchSubscription,
      balanceCents: null,
      isLoading: false,
      error: null,
      fetchBalance: jest.fn(),
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<SubscriptionDisplay />);
    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  it("should show FREE tier when no subscription", () => {
    const mockTierConfig: SubscriptionTierConfig = {
      tier: "FREE",
      monthlyCreditsCents: 0,
      pricePerMonth: 0,
      paddlePlanId: null,
      description: "Pay as you go - Purchase credits when needed",
    };

    mockUseBillingStore.mockReturnValue({
      subscription: null,
      tierConfig: mockTierConfig,
      isLoadingSubscription: false,
      subscriptionError: null,
      fetchSubscription: mockFetchSubscription,
      balanceCents: null,
      isLoading: false,
      error: null,
      fetchBalance: jest.fn(),
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<SubscriptionDisplay />);
    expect(screen.getByText("Current Plan")).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(screen.getByText(mockTierConfig.description)).toBeInTheDocument();
  });

  it("should show active subscription details", () => {
    const mockSubscription: Subscription = {
      paddle_subscription_id: "sub_123",
      auth0_user_id: "user_123",
      paddle_plan_id: "pri_standard",
      status: "ACTIVE",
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
      paddlePlanId: "pri_standard",
      description: "$6/month - Get $6 in credits monthly",
    };

    mockUseBillingStore.mockReturnValue({
      subscription: mockSubscription,
      tierConfig: mockTierConfig,
      isLoadingSubscription: false,
      subscriptionError: null,
      fetchSubscription: mockFetchSubscription,
      balanceCents: null,
      isLoading: false,
      error: null,
      fetchBalance: jest.fn(),
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<SubscriptionDisplay />);
    expect(screen.getByText("Current Plan")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("STANDARD")).toBeInTheDocument();
    expect(screen.getByText("$6.00")).toBeInTheDocument();
    expect(screen.getByText(/January 31, 2024/)).toBeInTheDocument();
  });

  it("should show cancellation warning when cancel_at_period_end is true", () => {
    const mockSubscription: Subscription = {
      paddle_subscription_id: "sub_123",
      auth0_user_id: "user_123",
      paddle_plan_id: "pri_standard",
      status: "ACTIVE",
      tier: "STANDARD",
      current_period_start: "2024-01-01T00:00:00Z",
      current_period_end: "2024-02-01T00:00:00Z",
      cancel_at_period_end: true,
      canceled_at: "2024-01-15T00:00:00Z",
      trial_ends_at: null,
      created_at: "2024-01-01T00:00:00Z",
      updated_at: "2024-01-15T00:00:00Z",
    };

    const mockTierConfig: SubscriptionTierConfig = {
      tier: "STANDARD",
      monthlyCreditsCents: 600,
      pricePerMonth: 6,
      paddlePlanId: "pri_standard",
      description: "$6/month - Get $6 in credits monthly",
    };

    mockUseBillingStore.mockReturnValue({
      subscription: mockSubscription,
      tierConfig: mockTierConfig,
      isLoadingSubscription: false,
      subscriptionError: null,
      fetchSubscription: mockFetchSubscription,
      balanceCents: null,
      isLoading: false,
      error: null,
      fetchBalance: jest.fn(),
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<SubscriptionDisplay />);
    expect(screen.getByText(/will be canceled at the end/)).toBeInTheDocument();
  });

  it("should show past due alert", () => {
    const mockSubscription: Subscription = {
      paddle_subscription_id: "sub_123",
      auth0_user_id: "user_123",
      paddle_plan_id: "pri_standard",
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
      paddlePlanId: "pri_standard",
      description: "$6/month - Get $6 in credits monthly",
    };

    mockUseBillingStore.mockReturnValue({
      subscription: mockSubscription,
      tierConfig: mockTierConfig,
      isLoadingSubscription: false,
      subscriptionError: null,
      fetchSubscription: mockFetchSubscription,
      balanceCents: null,
      isLoading: false,
      error: null,
      fetchBalance: jest.fn(),
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<SubscriptionDisplay />);
    expect(screen.getByText(/payment is past due/)).toBeInTheDocument();
  });

  it("should call fetchSubscription on mount", () => {
    mockUseBillingStore.mockReturnValue({
      subscription: null,
      tierConfig: null,
      isLoadingSubscription: false,
      subscriptionError: null,
      fetchSubscription: mockFetchSubscription,
      balanceCents: null,
      isLoading: false,
      error: null,
      fetchBalance: jest.fn(),
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<SubscriptionDisplay />);
    expect(mockFetchSubscription).toHaveBeenCalledTimes(1);
  });
});
