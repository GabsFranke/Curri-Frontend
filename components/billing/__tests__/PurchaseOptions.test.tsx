import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PurchaseOptions from "../PurchaseOptions";
import * as apiClient from "@/lib/apiClient";
import { useBillingStore } from "@/store/billingStore";

// Mock the API client
jest.mock("@/lib/apiClient");
const mockGetBillingConfig = apiClient.getBillingConfig as jest.MockedFunction<
  typeof apiClient.getBillingConfig
>;
const mockCreateCheckout = apiClient.createCheckout as jest.MockedFunction<
  typeof apiClient.createCheckout
>;

// Mock the billing store
jest.mock("@/store/billingStore");
const mockUseBillingStore = useBillingStore as jest.MockedFunction<
  typeof useBillingStore
>;

// Mock Paddle integration
jest.mock("@/lib/paddle", () => ({
  __esModule: true,
  getPaddleInstance: jest.fn().mockResolvedValue({}),
  openPaddleCheckout: jest.fn().mockResolvedValue(undefined),
  subscribeToPaddleEvent: jest.fn((event, callback) => {
    // Store callback to be triggered manually in tests
    const paddleCallbacks = (
      global as typeof globalThis & {
        __paddleCallbacks: Record<string, (data: unknown) => void>;
      }
    ).__paddleCallbacks;
    paddleCallbacks[event] = callback;
    return () => {
      delete paddleCallbacks[event];
    };
  }),
}));

describe("PurchaseOptions", () => {
  const mockFetchBalance = jest.fn();

  beforeEach(() => {
    (
      global as typeof globalThis & {
        __paddleCallbacks: Record<string, (data: unknown) => void>;
      }
    ).__paddleCallbacks = {};
    jest.clearAllMocks();
    mockUseBillingStore.mockReturnValue({
      balanceCents: 1000,
      isLoading: false,
      error: null,
      fetchBalance: mockFetchBalance,
      updateBalance: jest.fn(),
      reset: jest.fn(),
    });
  });

  it("renders loading state initially", () => {
    mockGetBillingConfig.mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    render(<PurchaseOptions />);

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("renders funding options after loading", async () => {
    mockGetBillingConfig.mockResolvedValue({
      fundingOptions: [
        { amountCents: 300, label: "$3", priceId: "pri_3" },
        { amountCents: 600, label: "$6", priceId: "pri_6" },
        { amountCents: 1000, label: "$10", priceId: "pri_10" },
        { amountCents: 2500, label: "$25", priceId: "pri_25" },
      ],
      lowBalanceThresholdCents: 500,
    });

    render(<PurchaseOptions />);

    await waitFor(() => {
      expect(screen.getByText("Add Funds")).toBeInTheDocument();
    });

    // Check for all amounts - use getAllByText since amounts appear twice (as heading and label)
    expect(screen.getAllByText("$3").length).toBeGreaterThan(0);
    expect(screen.getAllByText("$6").length).toBeGreaterThan(0);
    expect(screen.getAllByText("$10").length).toBeGreaterThan(0);
    expect(screen.getAllByText("$25").length).toBeGreaterThan(0);
  });

  it("handles purchase button click", async () => {
    mockGetBillingConfig.mockResolvedValue({
      fundingOptions: [{ amountCents: 1000, label: "$10", priceId: "pri_10" }],
      lowBalanceThresholdCents: 500,
    });
    mockCreateCheckout.mockResolvedValue({
      checkoutUrl: "https://checkout.paddle.com/test",
      transactionId: "txn_test123",
    });

    render(<PurchaseOptions />);

    await waitFor(() => {
      expect(screen.getByText("Add Funds")).toBeInTheDocument();
    });

    const purchaseButton = screen.getByRole("button", { name: /purchase/i });
    fireEvent.click(purchaseButton);

    await waitFor(() => {
      expect(mockCreateCheckout).toHaveBeenCalledWith({ priceId: "pri_10" });
      // Note: window.location.href assignment happens but jsdom doesn't support navigation
      // The important part is that createCheckout was called with correct params
    });
  });

  it("displays error when config loading fails", async () => {
    mockGetBillingConfig.mockRejectedValue(new Error("Network error"));

    render(<PurchaseOptions />);

    await waitFor(() => {
      expect(screen.getByText("Network error")).toBeInTheDocument();
    });
  });

  it("calls onPurchaseSuccess when checkout is completed", async () => {
    const mockOnPurchaseSuccess = jest.fn();
    mockGetBillingConfig.mockResolvedValue({
      fundingOptions: [{ amountCents: 1000, label: "$10", priceId: "pri_10" }],
      lowBalanceThresholdCents: 500,
    });
    mockCreateCheckout.mockResolvedValue({
      transactionId: "txn_test123",
      checkoutUrl: "https://checkout.paddle.com/test",
    });

    render(<PurchaseOptions onPurchaseSuccess={mockOnPurchaseSuccess} />);

    await waitFor(() => {
      expect(screen.getByText("Add Funds")).toBeInTheDocument();
    });

    const purchaseButton = screen.getByRole("button", { name: /purchase/i });
    fireEvent.click(purchaseButton);

    await waitFor(() => {
      expect(mockCreateCheckout).toHaveBeenCalled();
    });

    // Manually trigger the checkout.completed event
    const checkoutCompletedCallback = (
      global as typeof globalThis & {
        __paddleCallbacks: Record<string, (data: unknown) => void>;
      }
    ).__paddleCallbacks["checkout.completed"];
    expect(checkoutCompletedCallback).toBeDefined();
    checkoutCompletedCallback({ id: "test" });

    expect(mockOnPurchaseSuccess).toHaveBeenCalled();
  });

  it("calls onPurchaseError when checkout fails", async () => {
    const mockOnPurchaseError = jest.fn();
    mockGetBillingConfig.mockResolvedValue({
      fundingOptions: [{ amountCents: 1000, label: "$10", priceId: "pri_10" }],
      lowBalanceThresholdCents: 500,
    });
    mockCreateCheckout.mockRejectedValue(new Error("Checkout failed"));

    render(<PurchaseOptions onPurchaseError={mockOnPurchaseError} />);

    await waitFor(() => {
      expect(screen.getByText("Add Funds")).toBeInTheDocument();
    });

    const purchaseButton = screen.getByRole("button", { name: /purchase/i });
    fireEvent.click(purchaseButton);

    await waitFor(() => {
      expect(mockOnPurchaseError).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Checkout failed" })
      );
    });
  });

  it("displays info message when no funding options available", async () => {
    mockGetBillingConfig.mockResolvedValue({
      fundingOptions: [],
      lowBalanceThresholdCents: 500,
    });

    render(<PurchaseOptions />);

    await waitFor(() => {
      expect(
        screen.getByText("No funding options available at this time.")
      ).toBeInTheDocument();
    });
  });
});
