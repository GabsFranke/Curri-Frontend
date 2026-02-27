import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import logger from "@/lib/logger";
import { getBalance, getCurrentSubscription } from "@/lib/api";
import type {
  Subscription,
  SubscriptionTierConfig,
} from "@/types/billing.types";

export interface BillingState {
  balanceCents: number | null;
  subscriptionBalanceCents: number | null;
  purchasedBalanceCents: number | null;
  isLoading: boolean;
  error: string | null;
  subscription: Subscription | null;
  tierConfig: SubscriptionTierConfig | null;
  isLoadingSubscription: boolean;
  subscriptionError: string | null;
}

export interface BillingActions {
  fetchBalance: () => Promise<void>;
  updateBalance: (newBalanceCents: number) => void;
  fetchSubscription: () => Promise<void>;
  reset: () => void;
}

const initialState: BillingState = {
  balanceCents: null,
  subscriptionBalanceCents: null,
  purchasedBalanceCents: null,
  isLoading: false,
  error: null,
  subscription: null,
  tierConfig: null,
  isLoadingSubscription: false,
  subscriptionError: null,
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
        const response = await getBalance();

        set((state) => {
          state.balanceCents = response.balanceCents;
          state.subscriptionBalanceCents = response.subscriptionBalanceCents;
          state.purchasedBalanceCents = response.purchasedBalanceCents;
          state.isLoading = false;
        });

        logger.debug(
          "[billingStore] Balance fetched successfully:",
          response
        );
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to fetch balance";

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

    fetchSubscription: async () => {
      set((state) => {
        state.isLoadingSubscription = true;
        state.subscriptionError = null;
      });

      try {
        const response = await getCurrentSubscription();

        set((state) => {
          state.subscription = response.subscription;
          state.tierConfig = response.tierConfig;
          state.isLoadingSubscription = false;
        });

        logger.debug(
          "[billingStore] Subscription fetched successfully:",
          response
        );
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Failed to fetch subscription";

        set((state) => {
          state.subscriptionError = errorMessage;
          state.isLoadingSubscription = false;
        });

        logger.error("[billingStore] Failed to fetch subscription:", error);
      }
    },

    reset: () => {
      set(initialState);
      logger.debug("[billingStore] Store reset to initial state");
    },
  }))
);
