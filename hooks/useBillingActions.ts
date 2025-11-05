import { useState, useCallback } from "react";
import {
  createSubscriptionCheckout,
  createOneTimePurchaseCheckout,
  updateSubscriptionPlan,
  cancelSubscription as cancelSubscriptionApi,
  reactivateSubscription as reactivateSubscriptionApi,
  getSubscriptionManagementUrl,
} from "@/lib/api";
import { openPaddleCheckout } from "@/lib/paddle";
import { useBillingStore } from "@/store/billingStore";
import logger from "@/lib/logger";
import { mutate } from "swr";

export interface UseBillingActionsReturn {
  subscribeToPlan: (priceId: string, tier: string) => Promise<void>;
  purchaseCredits: (priceId: string) => Promise<void>;
  changePlan: (newPriceId: string) => Promise<void>;
  cancelSubscription: () => Promise<void>;
  reactivateSubscription: () => Promise<void>;
  getManagementUrl: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
}

/**
 * Custom hook for handling all billing-related actions
 * Centralizes business logic for purchases, subscriptions, and payment management
 */
export const useBillingActions = (): UseBillingActionsReturn => {
  const { subscription, fetchBalance, fetchSubscription } = useBillingStore();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  /**
   * Subscribe to a plan (create new or update existing)
   */
  const subscribeToPlan = useCallback(
    async (priceId: string, tier: string) => {
      try {
        setIsLoading(true);
        setError(null);
        logger.debug(`[useBillingActions] Subscribing to plan: ${tier}`);

        if (!subscription) {
          // Create new subscription
          const response = await createSubscriptionCheckout(priceId);
          logger.debug(
            `[useBillingActions] Subscription checkout created: ${response.transactionId}`
          );

          await openPaddleCheckout(response.transactionId);

          // Refresh data after successful purchase
          await Promise.all([fetchBalance(), fetchSubscription()]);
          mutate(() => true);
        } else {
          // Update existing subscription
          await updateSubscriptionPlan(priceId);
          await Promise.all([fetchBalance(), fetchSubscription()]);
          mutate(() => true);
        }
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to subscribe to plan";
        setError(errorMessage);
        logger.error("[useBillingActions] Subscribe to plan failed:", err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [subscription, fetchBalance, fetchSubscription]
  );

  /**
   * Purchase credits (one-time purchase)
   */
  const purchaseCredits = useCallback(
    async (priceId: string) => {
      try {
        setIsLoading(true);
        setError(null);
        logger.debug(
          `[useBillingActions] Purchasing credits with priceId: ${priceId}`
        );

        // Create transaction on backend (includes auth0_user_id in customData)
        const response = await createOneTimePurchaseCheckout(priceId);
        logger.debug(
          `[useBillingActions] One-time purchase checkout created: ${response.transactionId}`
        );

        // Open Paddle checkout with transaction ID
        await openPaddleCheckout(response.transactionId);

        // Note: Balance will be refreshed after webhook processes the purchase
        logger.debug(
          "[useBillingActions] Checkout opened, balance will update after payment"
        );
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to purchase credits";
        setError(errorMessage);
        logger.error("[useBillingActions] Purchase credits failed:", err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  /**
   * Change subscription plan
   */
  const changePlan = useCallback(
    async (newPriceId: string) => {
      try {
        setIsLoading(true);
        setError(null);
        logger.debug(`[useBillingActions] Changing plan to: ${newPriceId}`);

        await updateSubscriptionPlan(newPriceId);
        await Promise.all([fetchBalance(), fetchSubscription()]);
        mutate(() => true);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to change plan";
        setError(errorMessage);
        logger.error("[useBillingActions] Change plan failed:", err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchBalance, fetchSubscription]
  );

  /**
   * Cancel current subscription
   */
  const cancelSubscription = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      logger.debug("[useBillingActions] Canceling subscription");

      await cancelSubscriptionApi();
      await fetchSubscription();
      mutate(() => true);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to cancel subscription";
      setError(errorMessage);
      logger.error("[useBillingActions] Cancel subscription failed:", err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [fetchSubscription]);

  /**
   * Reactivate canceled subscription
   */
  const reactivateSubscription = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      logger.debug("[useBillingActions] Reactivating subscription");

      await reactivateSubscriptionApi();
      await fetchSubscription();
      mutate(() => true);
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to reactivate subscription";
      setError(errorMessage);
      logger.error("[useBillingActions] Reactivate subscription failed:", err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [fetchSubscription]);

  /**
   * Get subscription management URL and open in new tab
   */
  const getManagementUrl = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      logger.debug("[useBillingActions] Getting management URL");

      const response = await getSubscriptionManagementUrl();
      window.open(response.managementUrl, "_blank");
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to get management URL";
      setError(errorMessage);
      logger.error("[useBillingActions] Get management URL failed:", err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    subscribeToPlan,
    purchaseCredits,
    changePlan,
    cancelSubscription,
    reactivateSubscription,
    getManagementUrl,
    isLoading,
    error,
    clearError,
  };
};
