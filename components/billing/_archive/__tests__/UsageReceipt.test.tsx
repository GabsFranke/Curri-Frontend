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

const MODELS = [
  { id: "GLM-5.1", name: "GLM" },
  { id: "claude-sonnet-5-5", name: "Sonnet 5.5" },
];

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
        models={MODELS}
        {...props}
      />
    </ThemeProvider>
  );

describe("formatLineAmount", () => {
  it("shows usage in dollars and cents, a credit with a plus, and usage under a cent as <$0.01", () => {
    expect(formatLineAmount(-46.21, "DEDUCTION")).toBe("$0.46");
    expect(formatLineAmount(-154.9, "DEDUCTION")).toBe("$1.55");
    expect(formatLineAmount(1000, "PURCHASE")).toBe("+$10.00");
    expect(formatLineAmount(-0.096, "DEDUCTION")).toBe("<$0.01");
    expect(formatLineAmount(0, "DEDUCTION")).toBe("$0.00");
  });

  it("shows a refund and an adjustment that take money out with a minus", () => {
    expect(formatLineAmount(-1000, "REFUND")).toBe("-$10.00");
    expect(formatLineAmount(-1100, "ADJUSTMENT")).toBe("-$11.00");
    expect(formatLineAmount(500, "ADJUSTMENT")).toBe("+$5.00");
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

  it("says what each amount is to screen readers", () => {
    renderReceipt();

    const lines = within(screen.getByRole("list", { name: "Transactions" })).getAllByRole("listitem");
    expect(lines[0]).toHaveTextContent("$0.46 cost");
    expect(lines[2]).toHaveTextContent("+$10.00 credit");
  });

  it("prints a refund as money taken out of the balance, not received", () => {
    renderReceipt({
      transactions: [
        transaction({ id: "r1", amount_cents: "-1000.0000", balance_after_cents: "482.3700", type: "REFUND", description: "Refund processed", metadata: null }),
      ],
    });

    const [line] = within(screen.getByRole("list", { name: "Transactions" })).getAllByRole("listitem");
    expect(line).toHaveTextContent("Refund processed-$10.00 removed from balance");
    expect(line).toHaveTextContent("Refund");
    expect(line).not.toHaveTextContent("+$10.00");
  });

  it("names every kind in plain words", () => {
    renderReceipt({
      transactions: [
        transaction({ id: "w1", amount_cents: "500", balance_after_cents: "500", type: "PROMOTIONAL_CREDIT", description: "Welcome bonus", metadata: null }),
        transaction({ id: "s1", amount_cents: "1100", balance_after_cents: "1600", type: "SUBSCRIPTION_CREDIT", description: "Monthly credits", metadata: null }),
      ],
    });

    const lines = within(screen.getByRole("list", { name: "Transactions" })).getAllByRole("listitem");
    expect(lines[0]).toHaveTextContent("Promotional credit");
    expect(lines[0]).not.toHaveTextContent("PROMOTIONAL_CREDIT");
    expect(lines[1]).toHaveTextContent("Subscription");
  });

  it("names a line without a description by its kind", () => {
    renderReceipt();

    const lines = within(screen.getByRole("list", { name: "Transactions" })).getAllByRole("listitem");
    expect(lines[3]).toHaveTextContent(/^Adjustment\+\$5\.00/);
  });

  it("shows a model id it has no name for as it is", () => {
    renderReceipt({ models: [] });

    expect(screen.getAllByText(/GLM-5\.1/).length).toBeGreaterThan(0);
  });

  it("names a model whose id differs only in case, and leaves out an unknown one", () => {
    renderReceipt({
      transactions: [
        transaction({ id: "c1", metadata: { modelName: "glm-5.1" } }),
        transaction({ id: "c2", metadata: { modelName: "unknown" } }),
        transaction({ id: "c3", metadata: { modelName: "unknown,claude-sonnet-5-5" } }),
      ],
    });

    const lines = within(screen.getByRole("list", { name: "Transactions" })).getAllByRole("listitem");
    expect(lines[0]).toHaveTextContent("Usage · GLM");
    expect(lines[0]).not.toHaveTextContent("glm-5.1");
    expect(lines[1]).not.toHaveTextContent(/unknown/i);
    expect(lines[1]).toHaveTextContent(/Usage\s*balance/);
    expect(lines[2]).toHaveTextContent("Usage · Sonnet 5.5");
    expect(lines[2]).not.toHaveTextContent(/unknown/i);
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

  it("says when there is nothing yet, with one way to add credit", () => {
    renderReceipt({ transactions: [] });

    expect(screen.getByRole("heading", { name: "No transactions yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add credit" })).toHaveAttribute("href", "#add-credit");
    expect(screen.queryByRole("list", { name: "Transactions" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("usage-receipt")).not.toBeInTheDocument();
  });

  it("shows loading and errors", () => {
    const { unmount } = renderReceipt({ isLoading: true });
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    unmount();

    renderReceipt({ error: "Failed to load transactions" });
    expect(screen.getByText("Failed to load transactions")).toBeInTheDocument();
  });
});
