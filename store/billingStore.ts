import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import logger from "@/lib/logger";

export interface BillingState {
  balanceCents: number | null;
  isLoading: boolean;
  error: string | null;
}

export interface BillingActions {
  fetchBalance: () => Promise<void>;
  updateBalance: (newBalanceCents: number) => void;
  reset: () => void;
}

const initialState: BillingState = {
  balanceCents: null,
  isLoading: false,
  error: null,
};

export const useBillingStore = create(
  immer<BillingState & BillingActions>((set) => ({
    ...initialState,

    fetchBalance: async () => {
      set((state) => {
        state.isLoading = true;
        state.error = null;
      });

      try {
        // Import dynamically to avoid circular dependencies
        const { getBalance } = await import("@/lib/apiClient");
        const response = await getBalance();
        
        set((state) => {
          state.balanceCents = response.balanceCents;
          state.isLoading = false;
        });
        
        logger.debug("[billingStore] Balance fetched successfully:", response.balanceCents);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Failed to fetch balance";
        
        set((state) => {
          state.error = errorMessage;
          state.isLoading = false;
        });
        
        logger.error("[billingStore] Failed to fetch balance:", error);
      }
    },

    updateBalance: (newBalanceCents: number) => {
      set((state) => {
        state.balanceCents = newBalanceCents;
      });
      
      logger.debug("[billingStore] Balance updated to:", newBalanceCents);
    },

    reset: () => {
      set(initialState);
      logger.debug("[billingStore] Store reset to initial state");
    },
  }))
);
