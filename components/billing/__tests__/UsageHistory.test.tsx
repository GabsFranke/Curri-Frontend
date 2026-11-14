import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Transaction } from "@/types/billing.types";
import { UsageHistory, formatLineAmount, rowGridSx, type UsageHistoryProps } from "../UsageHistory";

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

const theme = createAppTheme();
const renderHistory = (props: Partial<UsageHistoryProps> = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <UsageHistory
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

const rows = () => within(screen.getByRole("list", { name: "Transactions" })).getAllByRole("listitem");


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

describe("UsageHistory", () => {
  it("shows each row's date, action with its kind and model, amount and the balance after it", () => {
    renderHistory();

    expect(rows()).toHaveLength(4);
    const first = rows()[0];
    expect(first).toHaveTextContent("Oct 28, 2026");
    expect(first).toHaveTextContent("CV tailored");
    expect(first).toHaveTextContent("Usage · GLM");
    expect(first).toHaveTextContent("$0.46");
    expect(first).toHaveTextContent("balance $4.82");
    expect(rows()[1]).toHaveTextContent("<$0.01");
    expect(rows()[1]).toHaveTextContent("Usage · Sonnet 5.5, GLM");
    expect(rows()[2]).toHaveTextContent("+$10.00");
    expect(rows()[2]).toHaveTextContent("Purchase");
  });

  it("labels the columns for sighted readers only", () => {
    renderHistory();

    const header = screen.getByText("Balance after").parentElement as HTMLElement;
    expect(header).toHaveAttribute("aria-hidden", "true");
    expect(within(header).getByText("Date")).toBeInTheDocument();
    expect(within(header).getByText("Action")).toBeInTheDocument();
    expect(within(header).getByText("Amount")).toBeInTheDocument();
  });

  it("marks credits in green with a plus and leaves costs plain", () => {
    renderHistory();

    const amount = (row: HTMLElement, text: string) => within(row).getByText(text);
    const purchase = amount(rows()[2], "+$10.00");
    const cost = amount(rows()[0], "$0.46");
    expect(purchase).toHaveAttribute("data-credit", "true");
    expect(getComputedStyle(purchase).color).not.toBe(getComputedStyle(cost).color);
    expect(cost).not.toHaveAttribute("data-credit");
  });

  it("says what each amount is to screen readers", () => {
    renderHistory();

    expect(rows()[0]).toHaveTextContent("$0.46 cost");
    expect(rows()[2]).toHaveTextContent("+$10.00 credit");
  });

  it("shows a refund as money taken out of the balance, negative and not as a credit", () => {
    renderHistory({
      transactions: [
        transaction({ id: "r1", amount_cents: "-1000.0000", balance_after_cents: "482.3700", type: "REFUND", description: "Refund processed", metadata: null }),
      ],
    });

    const [row] = rows();
    expect(row).toHaveTextContent("-$10.00 removed from balance");
    expect(row).toHaveTextContent("Refund");
    expect(row).not.toHaveTextContent("+$10.00");
    expect(within(row).getByText("-$10.00")).not.toHaveAttribute("data-credit");
  });

  it("names every kind in plain words", () => {
    renderHistory({
      transactions: [
        transaction({ id: "w1", amount_cents: "500", balance_after_cents: "500", type: "PROMOTIONAL_CREDIT", description: "Welcome bonus", metadata: null }),
        transaction({ id: "s1", amount_cents: "1100", balance_after_cents: "1600", type: "SUBSCRIPTION_CREDIT", description: "Monthly credits", metadata: null }),
      ],
    });

    expect(rows()[0]).toHaveTextContent("Promotional credit");
    expect(rows()[0]).not.toHaveTextContent("PROMOTIONAL_CREDIT");
    expect(rows()[1]).toHaveTextContent("Subscription");
  });

  it("names a row without a description by its kind", () => {
    renderHistory();

    expect(rows()[3]).toHaveTextContent(/Adjustment.*\+\$5\.00/);
  });

  it("shows a model id it has no name for as it is", () => {
    renderHistory({ models: [] });

    expect(screen.getAllByText(/GLM-5\.1/).length).toBeGreaterThan(0);
  });

  it("names a model whose id differs only in case, and leaves out an unknown one", () => {
    renderHistory({
      transactions: [
        transaction({ id: "c1", metadata: { modelName: "glm-5.1" } }),
        transaction({ id: "c2", metadata: { modelName: "unknown" } }),
        transaction({ id: "c3", metadata: { modelName: "unknown,claude-sonnet-5-5" } }),
      ],
    });

    expect(rows()[0]).toHaveTextContent("Usage · GLM");
    expect(rows()[0]).not.toHaveTextContent("glm-5.1");
    expect(rows()[1]).not.toHaveTextContent(/unknown/i);
    expect(within(rows()[1]).getByText("Usage")).toBeInTheDocument();
    expect(rows()[2]).toHaveTextContent("Usage · Sonnet 5.5");
  });

  it("folds each row into two lines in a panel under 560px", () => {
    renderHistory();

    // Wide: one row of four columns, the kind and model under the action. Folded (jsdom has no
    // container queries, so the rule itself): the action and amount, then the date with the kind and model, and balance.
    const grid = rowGridSx(theme) as Record<string, unknown>;
    expect(grid.gridTemplateAreas).toBe(`"date action amount balance" "date meta amount balance"`);
    const folded = grid[theme.containerQueries.down(560)] as Record<string, unknown>;
    expect(folded.gridTemplateAreas).toBe(`"action amount" "sub balance"`);
    expect(screen.getByTestId("usage-history")).toHaveStyle({ containerType: "inline-size" });
    // Folded, the column header is hidden, so the balance names itself.
    expect(within(rows()[0]).getByText("balance")).toBeInTheDocument();
  });

  it("shows one page of rows, and a next page when the server sent a row more", () => {
    // 6 rows for 5 per page: the sixth only says that another page follows.
    renderHistory({ rowsPerPage: 5, page: 0, transactions: Array.from({ length: 6 }, (_, i) => transaction({ id: `p${i}` })) });

    expect(rows()).toHaveLength(5);
    expect(screen.getByText("1-5 of more than 5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to next page" })).toBeEnabled();
  });

  it("counts the rows of the last page, with no next page", () => {
    renderHistory({ rowsPerPage: 5, page: 2, transactions: Array.from({ length: 3 }, (_, i) => transaction({ id: `l${i}` })) });

    expect(rows()).toHaveLength(3);
    expect(screen.getByText("11-13 of 13")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to next page" })).toBeDisabled();
  });

  it("filters by kind with the chips", () => {
    const onCategoryChange = jest.fn();
    renderHistory({ onCategoryChange });

    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Usage" }));

    expect(onCategoryChange).toHaveBeenCalledWith("DEDUCTION");
  });

  it("says when there is nothing yet, with one way to add credit", () => {
    renderHistory({ transactions: [] });

    expect(screen.getByRole("heading", { name: "No transactions yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add credit" })).toHaveAttribute("href", "#add-credit");
    expect(screen.queryByRole("list", { name: "Transactions" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("usage-history")).not.toBeInTheDocument();
  });

  it("shows loading and errors", () => {
    const { unmount } = renderHistory({ isLoading: true });
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    unmount();

    renderHistory({ error: "Failed to load transactions" });
    expect(screen.getByText("Failed to load transactions")).toBeInTheDocument();
  });
});
