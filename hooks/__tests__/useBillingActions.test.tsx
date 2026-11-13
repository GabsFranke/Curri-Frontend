import { act, renderHook } from "@testing-library/react";
import { useBillingActions } from "../useBillingActions";

const mockCreateSubscriptionCheckout = jest.fn();
jest.mock("@/lib/api/subscription", () => ({
  createSubscriptionCheckout: (...args: unknown[]) => mockCreateSubscriptionCheckout(...args),
  updateSubscriptionPlan: jest.fn(),
  cancelSubscription: jest.fn(),
  reactivateSubscription: jest.fn(),
  getSubscriptionManagementUrl: jest.fn(),
}));
jest.mock("@/lib/api/billing", () => ({ createOneTimePurchaseCheckout: jest.fn() }));
jest.mock("@/lib/lemon-squeezy", () => ({ openLemonSqueezyCheckout: jest.fn() }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/lib/logger", () => ({ __esModule: true, default: { debug: jest.fn(), info: jest.fn(), error: jest.fn() } }));

let mockStore: { subscription: unknown; subscriptionError: string | null };
jest.mock("@/store/billingStore", () => ({
  useBillingStore: () => ({ ...mockStore, fetchBalance: jest.fn(), fetchSubscription: jest.fn() }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockStore = { subscription: null, subscriptionError: null };
});

describe("useBillingActions subscribeToPlan", () => {
  it("opens a new checkout for an account without a subscription", async () => {
    mockCreateSubscriptionCheckout.mockResolvedValue({ checkoutUrl: "https://pay.example/c" });
    const { result } = renderHook(() => useBillingActions());

    await act(async () => result.current.subscribeToPlan("variant-1", "BASIC"));

    expect(mockCreateSubscriptionCheckout).toHaveBeenCalledWith("variant-1");
  });

  it("refuses to open a checkout when reading the subscription failed", async () => {
    mockStore = { subscription: null, subscriptionError: "Network Error" };
    const { result } = renderHook(() => useBillingActions());

    await expect(act(async () => result.current.subscribeToPlan("variant-1", "BASIC"))).rejects.toThrow(
      "Could not load your subscription"
    );
    expect(mockCreateSubscriptionCheckout).not.toHaveBeenCalled();
  });
});
