import { renderHook, act, waitFor } from "@testing-library/react";
import { useBillingStore } from "../billingStore";
import * as apiClient from "@/lib/apiClient";

// Mock the API client
jest.mock("@/lib/apiClient");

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
    });
  });

  describe("fetchBalance", () => {
    it("should fetch balance successfully", async () => {
      const mockBalance = { balanceCents: 1000 };
      (apiClient.getBalance as jest.Mock).mockResolvedValue(mockBalance);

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
      (apiClient.getBalance as jest.Mock).mockImplementation(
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
      (apiClient.getBalance as jest.Mock).mockRejectedValue(mockError);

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

  describe("reset", () => {
    it("should reset store to initial state", async () => {
      const mockBalance = { balanceCents: 1000 };
      (apiClient.getBalance as jest.Mock).mockResolvedValue(mockBalance);

      const { result } = renderHook(() => useBillingStore());

      // Set some state
      await act(async () => {
        await result.current.fetchBalance();
      });

      await waitFor(() => {
        expect(result.current.balanceCents).toBe(1000);
      });

      // Reset
      act(() => {
        result.current.reset();
      });

      expect(result.current.balanceCents).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });
});
