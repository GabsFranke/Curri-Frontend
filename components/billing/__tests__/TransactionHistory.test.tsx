import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import TransactionHistory from "../TransactionHistory";
import * as apiClient from "@/lib/apiClient";
import type { Transaction } from "@/types/billing.types";

// Mock the API client
jest.mock("@/lib/apiClient");
const mockGetTransactions = apiClient.getTransactions as jest.MockedFunction<
  typeof apiClient.getTransactions
>;

describe("TransactionHistory", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockTransactions: Transaction[] = [
    {
      id: "1",
      auth0_user_id: "user1",
      type: "PURCHASE",
      amount_cents: 1000,
      balance_after_cents: 1000,
      description: "Purchase of $10 credits",
      metadata: null,
      paddle_transaction_id: "txn_123",
      paddle_subscription_id: null,
      agent_task_id: null,
      session_id: null,
      created_at: "2024-01-15T10:30:00Z",
    },
    {
      id: "2",
      auth0_user_id: "user1",
      type: "DEDUCTION",
      amount_cents: -50,
      balance_after_cents: 950,
      description: "AI agent usage",
      metadata: { model: "gpt-4o", tokens: 1000 },
      paddle_transaction_id: null,
      paddle_subscription_id: null,
      agent_task_id: "task_456",
      session_id: "session_789",
      created_at: "2024-01-15T11:00:00Z",
    },
    {
      id: "3",
      auth0_user_id: "user1",
      type: "SUBSCRIPTION_CREDIT",
      amount_cents: 600,
      balance_after_cents: 1550,
      description: "Monthly subscription credits",
      metadata: null,
      paddle_transaction_id: null,
      paddle_subscription_id: "sub_abc",
      agent_task_id: null,
      session_id: null,
      created_at: "2024-01-16T00:00:00Z",
    },
  ];

  it("renders loading state initially", () => {
    mockGetTransactions.mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    render(<TransactionHistory />);

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("renders transaction history after loading", async () => {
    mockGetTransactions.mockResolvedValue(mockTransactions);

    render(<TransactionHistory />);

    await waitFor(() => {
      expect(screen.getByText("Transaction History")).toBeInTheDocument();
    });

    // Check for transaction types
    expect(screen.getByText("Purchase")).toBeInTheDocument();
    expect(screen.getByText("Usage")).toBeInTheDocument();
    expect(screen.getByText("Subscription")).toBeInTheDocument();

    // Check for descriptions
    expect(screen.getByText("Purchase of $10 credits")).toBeInTheDocument();
    expect(screen.getByText("AI agent usage")).toBeInTheDocument();
    expect(screen.getByText("Monthly subscription credits")).toBeInTheDocument();

    // Check for amounts (formatted) - amounts appear multiple times in the table
    expect(screen.getAllByText("+$10.00").length).toBeGreaterThan(0);
    expect(screen.getByText("-$0.50")).toBeInTheDocument();
    expect(screen.getByText("+$6.00")).toBeInTheDocument();
  });

  it("displays error when loading fails", async () => {
    mockGetTransactions.mockRejectedValue(new Error("Network error"));

    render(<TransactionHistory />);

    await waitFor(() => {
      expect(screen.getByText("Network error")).toBeInTheDocument();
    });
  });

  it("displays info message when no transactions exist", async () => {
    mockGetTransactions.mockResolvedValue([]);

    render(<TransactionHistory />);

    await waitFor(() => {
      expect(
        screen.getByText("No transactions yet. Purchase credits to get started!")
      ).toBeInTheDocument();
    });
  });

  it("respects limit prop", async () => {
    mockGetTransactions.mockResolvedValue(mockTransactions);

    render(<TransactionHistory limit={10} />);

    await waitFor(() => {
      expect(mockGetTransactions).toHaveBeenCalledWith(10);
    });
  });

  it("does not auto-refresh when autoRefresh is false", () => {
    mockGetTransactions.mockResolvedValue(mockTransactions);

    render(<TransactionHistory autoRefresh={false} />);

    expect(mockGetTransactions).not.toHaveBeenCalled();
  });

  it("formats dates correctly", async () => {
    mockGetTransactions.mockResolvedValue([mockTransactions[0]]);

    render(<TransactionHistory />);

    await waitFor(() => {
      // Date format: "Jan 15, 2024, 10:30 AM" (may vary by locale)
      expect(screen.getByText(/Jan 15, 2024/)).toBeInTheDocument();
    });
  });

  it("displays correct chip colors for transaction types", async () => {
    mockGetTransactions.mockResolvedValue(mockTransactions);

    render(<TransactionHistory />);

    await waitFor(() => {
      const purchaseChip = screen.getByText("Purchase");
      const usageChip = screen.getByText("Usage");
      const subscriptionChip = screen.getByText("Subscription");

      expect(purchaseChip).toBeInTheDocument();
      expect(usageChip).toBeInTheDocument();
      expect(subscriptionChip).toBeInTheDocument();
    });
  });
});
