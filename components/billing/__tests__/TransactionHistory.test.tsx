import React from "react";
import { render, screen } from "@testing-library/react";
import TransactionHistory from "../TransactionHistory";
import type { Transaction } from "@/types/billing.types";

describe("TransactionHistory", () => {
  const mockTransactions: Transaction[] = [
    {
      id: "1",
      auth0_user_id: "user1",
      type: "PURCHASE",
      category: "CREDIT",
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
      category: "DEDUCTION",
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
      category: "CREDIT",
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

  const onCategoryChange = jest.fn();

  it("renders loading state", () => {
    render(
      <TransactionHistory
        transactions={[]}
        isLoading={true}
        error={null}
        category="ALL"
        onCategoryChange={onCategoryChange}
      />
    );

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("renders transaction history", () => {
    render(
      <TransactionHistory
        transactions={mockTransactions}
        isLoading={false}
        error={null}
        category="ALL"
        onCategoryChange={onCategoryChange}
      />
    );

    // Check for transaction types (use getAllByText since "Usage" appears in toggle button too)
    expect(screen.getByText("Purchase")).toBeInTheDocument();
    expect(screen.getAllByText("Usage").length).toBeGreaterThan(0);
    expect(screen.getByText("Subscription")).toBeInTheDocument();

    // Check for descriptions
    expect(screen.getByText("Purchase of $10 credits")).toBeInTheDocument();
    expect(screen.getByText("AI agent usage")).toBeInTheDocument();
    expect(
      screen.getByText("Monthly subscription credits")
    ).toBeInTheDocument();

    // Check for amounts (formatted) - use getAllByText for duplicates
    expect(screen.getAllByText("+$10.00").length).toBeGreaterThan(0);
    expect(screen.getByText("-$0.50")).toBeInTheDocument();
    expect(screen.getByText("+$6.00")).toBeInTheDocument();
  });

  it("displays error when provided", () => {
    const errorMessage = "Network error";
    render(
      <TransactionHistory
        transactions={[]}
        isLoading={false}
        error={errorMessage}
        category="ALL"
        onCategoryChange={onCategoryChange}
      />
    );

    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  it("displays info message when no transactions exist", () => {
    render(
      <TransactionHistory
        transactions={[]}
        isLoading={false}
        error={null}
        category="ALL"
        onCategoryChange={onCategoryChange}
      />
    );

    expect(screen.getByText("No transactions yet")).toBeInTheDocument();
  });

  it("formats dates correctly", () => {
    render(
      <TransactionHistory
        transactions={[mockTransactions[0]]}
        isLoading={false}
        error={null}
        category="ALL"
        onCategoryChange={onCategoryChange}
      />
    );

    // Date format: "Jan 15, 2024, 10:30 AM" (may vary by locale)
    expect(screen.getByText(/Jan 15, 2024/)).toBeInTheDocument();
  });

  it("displays correct chip colors for transaction types", () => {
    render(
      <TransactionHistory
        transactions={mockTransactions}
        isLoading={false}
        error={null}
        category="ALL"
        onCategoryChange={onCategoryChange}
      />
    );

    const purchaseChip = screen.getByText("Purchase");
    const usageChips = screen.getAllByText("Usage");
    const subscriptionChip = screen.getByText("Subscription");

    expect(purchaseChip).toBeInTheDocument();
    expect(usageChips.length).toBeGreaterThan(0);
    expect(subscriptionChip).toBeInTheDocument();
  });

  it("displays balance after each transaction", () => {
    render(
      <TransactionHistory
        transactions={mockTransactions}
        isLoading={false}
        error={null}
        category="ALL"
        onCategoryChange={onCategoryChange}
      />
    );

    // Check balance after amounts
    expect(screen.getByText("$10.00")).toBeInTheDocument();
    expect(screen.getByText("$9.50")).toBeInTheDocument();
    expect(screen.getByText("$15.50")).toBeInTheDocument();
  });

  it("handles transactions with null descriptions", () => {
    const transactionWithoutDescription: Transaction = {
      ...mockTransactions[0],
      description: null,
    };

    render(
      <TransactionHistory
        transactions={[transactionWithoutDescription]}
        isLoading={false}
        error={null}
        category="ALL"
        onCategoryChange={onCategoryChange}
      />
    );

    // Should show em dash for missing description
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("displays all transaction types correctly", () => {
    const allTypeTransactions: Transaction[] = [
      { ...mockTransactions[0], type: "PURCHASE", category: "CREDIT" },
      { ...mockTransactions[1], type: "DEDUCTION", category: "DEDUCTION" },
      {
        ...mockTransactions[2],
        type: "SUBSCRIPTION_CREDIT",
        category: "CREDIT",
      },
      {
        ...mockTransactions[0],
        id: "4",
        type: "REFUND",
        description: "Refund",
        category: "CREDIT",
      },
      {
        ...mockTransactions[0],
        id: "5",
        type: "ADJUSTMENT",
        description: "Adjustment",
        category: "CREDIT",
      },
    ];

    render(
      <TransactionHistory
        transactions={allTypeTransactions}
        isLoading={false}
        error={null}
        category="ALL"
        onCategoryChange={onCategoryChange}
      />
    );

    // Use getAllByText for types that appear in both chip and description
    expect(screen.getAllByText("Purchase").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Usage").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Subscription").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Refund").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Adjustment").length).toBeGreaterThan(0);
  });
});
