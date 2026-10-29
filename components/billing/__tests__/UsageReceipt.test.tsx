import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Transaction } from "@/types/billing.types";
import { UsageReceipt, formatLineAmount, type UsageReceiptProps } from "../UsageReceipt";

/** A transaction as the API sends it: Prisma decimals arrive as strings. */
const transaction = (overrides: Partial<Record<keyof Transaction, unknown>>): Transaction =>
  ({
    id: "t",
    auth0_user_id: "user",
    amount_cents: "-46.2100",
    balance_after_cents: "482.3700",
    type: "DEDUCTION",
    description: "CV tailored",
    order_id: null,
    subscription_id: null,
    created_at: "2026-10-28T12:00:00Z",
    metadata: { modelName: "GLM-5.1" },
    ...overrides,
  }) as unknown as Transaction;

const TRANSACTIONS = [
  transaction({ id: "t1" }),
  transaction({ id: "t2", amount_cents: "-0.0960", balance_after_cents: "528.5800", description: "AI agent usage", metadata: { modelName: "claude-sonnet-5-5,GLM-5.1" } }),
  transaction({ id: "t3", amount_cents: "1000.0000", balance_after_cents: "528.6760", type: "PURCHASE", description: "Credit purchase", metadata: null }),
  transaction({ id: "t4", amount_cents: "500", balance_after_cents: "500", type: "ADJUSTMENT", description: null, metadata: null }),
];

const NAMES: Record<string, string> = { "GLM-5.1": "GLM", "claude-sonnet-5-5": "Sonnet 5.5" };

const renderReceipt = (props: Partial<UsageReceiptProps> = {}) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <UsageReceipt
        transactions={TRANSACTIONS}
        category="ALL"
        onCategoryChange={jest.fn()}
        page={0}
        rowsPerPage={10}
        onPageChange={jest.fn()}
        onRowsPerPageChange={jest.fn()}
        getModelName={(id) => NAMES[id]}
        {...props}
      />
    </ThemeProvider>
  );

describe("formatLineAmount", () => {
  it("shows a cost in dollars and cents, a credit with a plus, and a cost under a cent as <$0.01", () => {
    expect(formatLineAmount(-46.21)).toBe("$0.46");
    expect(formatLineAmount(-154.9)).toBe("$1.55");
    expect(formatLineAmount(1000)).toBe("+$10.00");
    expect(formatLineAmount(-0.096)).toBe("<$0.01");
    expect(formatLineAmount(0)).toBe("$0.00");
  });
});

describe("UsageReceipt", () => {
  it("prints each line with its action, cost, model and the balance after it", () => {
    renderReceipt();

    const lines = within(screen.getByRole("list", { name: "Transactions" })).getAllByRole("listitem");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toHaveTextContent("CV tailored");
    expect(lines[0]).toHaveTextContent("$0.46");
    expect(lines[0]).toHaveTextContent("Usage · GLM");
    expect(lines[0]).toHaveTextContent("balance $4.82");
    expect(lines[1]).toHaveTextContent("<$0.01");
    expect(lines[1]).toHaveTextContent("Sonnet 5.5, GLM");
    expect(lines[2]).toHaveTextContent("+$10.00");
    expect(lines[2]).toHaveTextContent("Purchase");
  });

  it("names a line without a description by its kind", () => {
    renderReceipt();

    const lines = within(screen.getByRole("list", { name: "Transactions" })).getAllByRole("listitem");
    expect(lines[3]).toHaveTextContent(/^Adjustment\+\$5\.00/);
  });

  it("shows a model id it has no name for as it is", () => {
    renderReceipt({ getModelName: () => undefined });

    expect(screen.getAllByText(/GLM-5\.1/).length).toBeGreaterThan(0);
  });

  it("shows one page of lines", () => {
    renderReceipt({ rowsPerPage: 5, page: 0, transactions: Array.from({ length: 7 }, (_, i) => transaction({ id: `p${i}` })) });

    expect(within(screen.getByRole("list", { name: "Transactions" })).getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByText("1-5 of 7")).toBeInTheDocument();
  });

  it("filters by kind with the chips", () => {
    const onCategoryChange = jest.fn();
    renderReceipt({ onCategoryChange });

    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Usage" }));

    expect(onCategoryChange).toHaveBeenCalledWith("DEDUCTION");
  });

  it("says when there is nothing yet", () => {
    renderReceipt({ transactions: [] });

    expect(screen.getByText("No transactions yet")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Transactions" })).not.toBeInTheDocument();
  });

  it("shows loading and errors", () => {
    const { unmount } = renderReceipt({ isLoading: true });
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    unmount();

    renderReceipt({ error: "Failed to load transactions" });
    expect(screen.getByText("Failed to load transactions")).toBeInTheDocument();
  });
});
