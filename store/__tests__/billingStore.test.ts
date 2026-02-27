import { renderHook, act, waitFor } from "@testing-library/react";
import { useBillingStore } from "../billingStore";
import * as billingApi from "@/lib/api/billing";
import * as subscriptionApi from "@/lib/api/subscription";

// Mock the API modules
jest.mock("@/lib/api/billing");
jest.mock("@/lib/api/subscription");

describe("billingStore", () => {
  beforeEach(() => {
    // Reset store before each test
    const { result } = renderHook(() => useBillingStore());
    act(() => {
      result.current.reset();
    });
    jest.clearAllMocks();
  });

  describe("initial state", () => {
    it("should have correct initial state", () => {
      const { result } = renderHook(() => useBillingStore());

      expect(result.current.balanceCents).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.subscription).toBeNull();
      expect(result.current.tierConfig).toBeNull();
      expect(result.current.isLoadingSubscription).toBe(false);
      expect(result.current.subscriptionError).toBeNull();
    });
  });

  describe("fetchBalance", () => {
    it("should fetch balance successfully", async () => {
      const mockBalance = { balanceCents: 1000 };
      (billingApi.getBalance as jest.Mock).mockResolvedValue(mockBalance);

      const { result } = renderHook(() => useBillingStore());

      await act(async () => {
        await result.current.fetchBalance();
      });

      await waitFor(() => {
        expect(result.current.balanceCents).toBe(1000);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.error).toBeNull();
      });
    });

    it("should set loading state while fetching", async () => {
      const mockBalance = { balanceCents: 1000 };
      (billingApi.getBalance as jest.Mock).mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => resolve(mockBalance), 100);
          })
      );

      const { result } = renderHook(() => useBillingStore());

      act(() => {
        result.current.fetchBalance();
      });

      // Should be loading immediately
      expect(result.current.isLoading).toBe(true);

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    it("should handle fetch errors", async () => {
      const mockError = new Error("Network error");
      (billingApi.getBalance as jest.Mock).mockRejectedValue(mockError);

      const { result } = renderHook(() => useBillingStore());

      await act(async () => {
        await result.current.fetchBalance();
      });

      await waitFor(() => {
        expect(result.current.error).toBe("Network error");
        expect(result.current.isLoading).toBe(false);
        expect(result.current.balanceCents).toBeNull();
      });
    });
  });

  describe("updateBalance", () => {
    it("should update balance directly", () => {
      const { result } = renderHook(() => useBillingStore());

      act(() => {
        result.current.updateBalance(2500);
      });

      expect(result.current.balanceCents).toBe(2500);
    });

    it("should update balance multiple times", () => {
      const { result } = renderHook(() => useBillingStore());

      act(() => {
        result.current.updateBalance(1000);
      });
      expect(result.current.balanceCents).toBe(1000);

      act(() => {
        result.current.updateBalance(1500);
      });
      expect(result.current.balanceCents).toBe(1500);
    });
  });

  describe("fetchSubscription", () => {
    it("should fetch subscription successfully", async () => {
      const mockSubscription = {
        subscription: {
          id: "sub_123",
          userId: "user_123",
          lemonSqueezySubscriptionId: "ls_sub_123",
          tier: "STANDARD",
          status: "active",
          currentPeriodStart: new Date("2024-01-01"),
          currentPeriodEnd: new Date("2024-02-01"),
          cancelAtPeriodEnd: false,
          createdAt: new Date("2024-01-01"),
          updatedAt: new Date("2024-01-01"),
        },
        tierConfig: {
          tier: "STANDARD",
          name: "Standard",
          priceMonthly: 600,
          creditsPerMonth: 100,
          features: ["Feature 1", "Feature 2"],
        },
      };
      (subscriptionApi.getCurrentSubscription as jest.Mock).mockResolvedValue(mockSubscription);

      const { result } = renderHook(() => useBillingStore());

      await act(async () => {
        await result.current.fetchSubscription();
      });

      await waitFor(() => {
        expect(result.current.subscription).toEqual(mockSubscription.subscription);
        expect(result.current.tierConfig).toEqual(mockSubscription.tierConfig);
        expect(result.current.isLoadingSubscription).toBe(false);
        expect(result.current.subscriptionError).toBeNull();
      });
    });

    it("should set loading state while fetching subscription", async () => {
      const mockSubscription = {
        subscription: {
          id: "sub_123",
          userId: "user_123",
          lemonSqueezySubscriptionId: "ls_sub_123",
          tier: "STANDARD",
          status: "active",
          currentPeriodStart: new Date("2024-01-01"),
          currentPeriodEnd: new Date("2024-02-01"),
          cancelAtPeriodEnd: false,
          createdAt: new Date("2024-01-01"),
          updatedAt: new Date("2024-01-01"),
        },
        tierConfig: {
          tier: "STANDARD",
          name: "Standard",
          priceMonthly: 600,
          creditsPerMonth: 100,
          features: ["Feature 1", "Feature 2"],
        },
      };
      (subscriptionApi.getCurrentSubscription as jest.Mock).mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => resolve(mockSubscription), 100);
          })
      );

      const { result } = renderHook(() => useBillingStore());

      act(() => {
        result.current.fetchSubscription();
      });

      // Should be loading immediately
      expect(result.current.isLoadingSubscription).toBe(true);

      await waitFor(() => {
        expect(result.current.isLoadingSubscription).toBe(false);
      });
    });

    it("should handle fetch subscription errors", async () => {
      const mockError = new Error("Subscription not found");
      (subscriptionApi.getCurrentSubscription as jest.Mock).mockRejectedValue(mockError);

      const { result } = renderHook(() => useBillingStore());

      await act(async () => {
        await result.current.fetchSubscription();
      });

      await waitFor(() => {
        expect(result.current.subscriptionError).toBe("Subscription not found");
        expect(result.current.isLoadingSubscription).toBe(false);
        expect(result.current.subscription).toBeNull();
        expect(result.current.tierConfig).toBeNull();
      });
    });
  });

  describe("reset", () => {
    it("should reset store to initial state", async () => {
      const mockBalance = { balanceCents: 1000 };
      const mockSubscription = {
        subscription: {
          id: "sub_123",
          userId: "user_123",
          lemonSqueezySubscriptionId: "ls_sub_123",
          tier: "STANDARD",
          status: "active",
          currentPeriodStart: new Date("2024-01-01"),
          currentPeriodEnd: new Date("2024-02-01"),
          cancelAtPeriodEnd: false,
          createdAt: new Date("2024-01-01"),
          updatedAt: new Date("2024-01-01"),
        },
        tierConfig: {
          tier: "STANDARD",
          name: "Standard",
          priceMonthly: 600,
          creditsPerMonth: 100,
          features: ["Feature 1", "Feature 2"],
        },
      };
      (billingApi.getBalance as jest.Mock).mockResolvedValue(mockBalance);
      (subscriptionApi.getCurrentSubscription as jest.Mock).mockResolvedValue(mockSubscription);

      const { result } = renderHook(() => useBillingStore());

      // Set some state
      await act(async () => {
        await result.current.fetchBalance();
        await result.current.fetchSubscription();
      });

      await waitFor(() => {
        expect(result.current.balanceCents).toBe(1000);
        expect(result.current.subscription).toEqual(mockSubscription.subscription);
      });

      // Reset
      act(() => {
        result.current.reset();
      });

      expect(result.current.balanceCents).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.subscription).toBeNull();
      expect(result.current.tierConfig).toBeNull();
      expect(result.current.isLoadingSubscription).toBe(false);
      expect(result.current.subscriptionError).toBeNull();
    });
  });
});
