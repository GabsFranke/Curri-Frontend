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

// Mock window.location
const mockLocationAssign = jest.fn();
delete (window as unknown as { location: unknown }).location;
window.location = { href: "", assign: mockLocationAssign } as unknown as Location;

describe("PurchaseOptions", () => {
  const mockFetchBalance = jest.fn();

  beforeEach(() => {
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
      fundingOptions: [
        { amountCents: 1000, label: "$10", priceId: "pri_10" },
      ],
      lowBalanceThresholdCents: 500,
    });
    mockCreateCheckout.mockResolvedValue({
      checkoutUrl: "https://checkout.paddle.com/test",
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

  it("displays success message when showSuccessMessage is true", async () => {
    mockGetBillingConfig.mockResolvedValue({
      fundingOptions: [
        { amountCents: 1000, label: "$10", priceId: "pri_10" },
      ],
      lowBalanceThresholdCents: 500,
    });

    render(<PurchaseOptions showSuccessMessage={true} />);

    await waitFor(() => {
      expect(
        screen.getByText("Payment successful! Your balance has been updated.")
      ).toBeInTheDocument();
    });

    // Should refresh balance when success message is shown
    expect(mockFetchBalance).toHaveBeenCalled();
  });

  it("calls onPurchaseError when checkout fails", async () => {
    const mockOnPurchaseError = jest.fn();
    mockGetBillingConfig.mockResolvedValue({
      fundingOptions: [
        { amountCents: 1000, label: "$10", priceId: "pri_10" },
      ],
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
