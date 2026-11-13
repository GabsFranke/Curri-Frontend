import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Transaction } from "@/types/billing.types";
import { BillingView } from "../BillingView";

const mockUseTransactions = jest.fn();
jest.mock("@/hooks/useTransactions", () => ({ useTransactions: (...args: unknown[]) => mockUseTransactions(...args) }));
jest.mock("@/hooks/useModelConfig", () => ({ useModelConfig: () => ({ models: [] }) }));
jest.mock("@/hooks/useBillingActions", () => ({
  useBillingActions: () => ({ getManagementUrl: jest.fn(), isLoading: false }),
}));
jest.mock("@/lib/logger", () => ({ __esModule: true, default: { debug: jest.fn(), error: jest.fn() } }));
jest.mock("../BalancePanel", () => ({ BalancePanel: () => null }));
jest.mock("../AddCredit", () => ({ AddCredit: () => null }));
jest.mock("../PaymentStatusAlerts", () => ({ PaymentStatusAlerts: () => null }));

const mockStore = {
  balanceCents: 100,
  subscriptionBalanceCents: 0,
  purchasedBalanceCents: 100,
  subscription: null,
  tierConfig: null,
  fetchBalance: jest.fn(() => Promise.resolve()),
  fetchSubscription: jest.fn(() => Promise.resolve()),
};
jest.mock("@/store/billingStore", () => ({ useBillingStore: () => mockStore }));

const transaction = (id: string) =>
  ({
    id,
    type: "DEDUCTION",
    amount_cents: "-10",
    balance_after_cents: "90",
    description: `Usage ${id}`,
    created_at: "2026-11-01T10:00:00.000Z",
    metadata: null,
  }) as unknown as Transaction;

describe("BillingView usage history paging", () => {
  it("asks the server for each page, with one row more than shown", async () => {
    // 11 rows for 10 per page: the eleventh says a next page exists.
    mockUseTransactions.mockReturnValue({
      transactions: Array.from({ length: 11 }, (_, i) => transaction(`t${i}`)),
      isLoading: false,
      error: undefined,
      refresh: jest.fn(),
    });

    render(
      <ThemeProvider theme={createAppTheme()}>
        <BillingView />
      </ThemeProvider>
    );

    await waitFor(() => expect(screen.getByRole("button", { name: "Go to next page" })).toBeEnabled());
    expect(mockUseTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 11, offset: 0 }));

    fireEvent.click(screen.getByRole("button", { name: "Go to next page" }));

    expect(mockUseTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 11, offset: 10 }));
  });
});
