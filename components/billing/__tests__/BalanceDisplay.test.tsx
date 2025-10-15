import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import BalanceDisplay from "../BalanceDisplay";
import { useBillingStore } from "@/store/billingStore";

// Mock the billing store
jest.mock("@/store/billingStore");

const mockUseBillingStore = useBillingStore as jest.MockedFunction<
  typeof useBillingStore
>;

describe("BalanceDisplay", () => {
  const mockFetchBalance = jest.fn();
  const mockFetchSubscription = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should render loading state", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: null,
      isLoading: true,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay />);

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("should render balance correctly", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: 1050, // $10.50
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay />);

    expect(screen.getByText("$10.50")).toBeInTheDocument();
    expect(screen.getByText("Balance")).toBeInTheDocument();
  });

  it("should render error state", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: null,
      isLoading: false,
      error: "Failed to fetch balance",
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay />);

    expect(screen.getByText("Error loading")).toBeInTheDocument();
  });

  it("should show low balance indicator when balance is below threshold", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: 300, // $3.00 - below default threshold of $5.00
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay />);

    expect(screen.getByText("$3.00")).toBeInTheDocument();
    // Check for warning icon tooltip
    expect(
      screen.getByLabelText("Low balance - consider adding funds")
    ).toBeInTheDocument();
  });

  it("should not show low balance indicator when balance is above threshold", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: 1000, // $10.00 - above default threshold of $5.00
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay />);

    expect(screen.getByText("$10.00")).toBeInTheDocument();
    // Warning icon should not be present
    expect(
      screen.queryByLabelText("Low balance - consider adding funds")
    ).not.toBeInTheDocument();
  });

  it("should call fetchBalance on mount", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: 1000,
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay />);

    expect(mockFetchBalance).toHaveBeenCalledTimes(1);
  });

  it("should call fetchBalance when refresh button is clicked", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: 1000,
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay />);

    // Find and click the refresh button
    const refreshButton = screen.getByLabelText("Refresh balance");
    fireEvent.click(refreshButton);

    // Should be called once on mount and once on click
    expect(mockFetchBalance).toHaveBeenCalledTimes(2);
  });

  it("should render compact variant correctly", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: 1050,
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay variant="compact" />);

    expect(screen.getByText("$10.50")).toBeInTheDocument();
    // Compact variant should not show "Balance" label
    expect(screen.queryByText("Balance")).not.toBeInTheDocument();
  });

  it("should not show refresh button when showRefresh is false", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: 1000,
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay showRefresh={false} />);

    expect(screen.queryByLabelText("Refresh balance")).not.toBeInTheDocument();
  });

  it("should use custom low balance threshold", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: 800, // $8.00
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    // Set threshold to $10.00 (1000 cents)
    render(<BalanceDisplay lowBalanceThresholdCents={1000} />);

    // Should show low balance indicator since $8.00 < $10.00
    expect(
      screen.getByLabelText("Low balance - consider adding funds")
    ).toBeInTheDocument();
  });

  it("should format zero balance correctly", () => {
    mockUseBillingStore.mockReturnValue({
      balanceCents: 0,
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      fetchSubscription: mockFetchSubscription,
      subscription: null,
      tierConfig: null,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });

    render(<BalanceDisplay />);

    expect(screen.getByText("$0.00")).toBeInTheDocument();
  });
});
