import { useTranslations } from 'next-intl';
import { useState, useCallback, useRef } from 'react';
import { useBillingStore } from '@/store/billingStore';
import {
  createSubscriptionCheckout,
  updateSubscriptionPlan,
  cancelSubscription as cancelSubscriptionApi,
  reactivateSubscription as reactivateSubscriptionApi,
  getSubscriptionManagementUrl,
} from '@/lib/api/subscription';
import { createOneTimePurchaseCheckout } from '@/lib/api/billing';
import { openLemonSqueezyCheckout } from '@/lib/lemon-squeezy';
import { mutate } from 'swr';
import logger from '@/lib/logger';
import { useSnackbar } from '@/hooks/useSnackbar';

export interface UseBillingActionsReturn {
  subscribeToPlan: (variantId: string, tier: string) => Promise<void>;
  purchaseCredits: (variantId: string) => Promise<void>;
  changePlan: (newVariantId: string) => Promise<void>;
  cancelSubscription: () => Promise<void>;
  reactivateSubscription: () => Promise<void>;
  getManagementUrl: () => Promise<void>;
  isLoading: boolean;
}

export function useBillingActions(): UseBillingActionsReturn {
  const [isLoading, setIsLoading] = useState(false);
  const { subscription, subscriptionError, fetchBalance, fetchSubscription } = useBillingStore();
  const { showSnackbar } = useSnackbar();
  const t = useTranslations('app.hooks.billing');
  // Read when an action runs, not a dependency: the callbacks keep their identity.
  const tRef = useRef(t);
  tRef.current = t;

  /**
   * Subscribe to a plan
   */
  const subscribeToPlan = useCallback(
    async (variantId: string, tier: string) => {
      setIsLoading(true);
      try {
        logger.debug(
          `[useBillingActions] Subscribing to tier: ${tier} with variantId: ${variantId}`
        );

        if (!subscription) {
          // A failed read says nothing about the plan: a subscriber would start a second subscription.
          if (subscriptionError) {
            throw new Error(tRef.current('subscriptionLoadFailed'));
          }
          // Create new subscription
          const response = await createSubscriptionCheckout(variantId);
          logger.debug(
            `[useBillingActions] Subscription checkout created, opening Lemon Squeezy checkout`
          );

          // Show loading feedback while checkout overlay opens
          showSnackbar(tRef.current('openingCheckout'), 'info');

          // Open Lemon Squeezy checkout overlay
          openLemonSqueezyCheckout(response.checkoutUrl);
        } else {
          // Update existing subscription
          await updateSubscriptionPlan(variantId);
          await Promise.all([fetchBalance(), fetchSubscription()]);
          mutate(() => true);
          logger.info(`[useBillingActions] Subscription plan updated to ${tier}`);
        }
      } catch (error) {
        logger.error('[useBillingActions] Subscribe to plan failed:', error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [subscription, subscriptionError, fetchBalance, fetchSubscription, showSnackbar]
  );

  /**
   * Purchase credits (one-time purchase)
   */
  const purchaseCredits = useCallback(async (variantId: string) => {
    setIsLoading(true);
    try {
      logger.debug(
        `[useBillingActions] Purchasing credits with variantId: ${variantId}`
      );

      // Create transaction on backend (includes auth0_user_id in customData)
      const response = await createOneTimePurchaseCheckout(variantId);
      logger.debug(
        `[useBillingActions] One-time purchase checkout created, opening Lemon Squeezy checkout`
      );

      // Show loading feedback while checkout overlay opens
      showSnackbar(tRef.current('openingCheckout'), 'info');

      // Open Lemon Squeezy checkout overlay
      openLemonSqueezyCheckout(response.checkoutUrl);
    } catch (error) {
      logger.error('[useBillingActions] Purchase credits failed:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [showSnackbar]);

  /**
   * Change subscription plan
   */
  const changePlan = useCallback(
    async (newVariantId: string) => {
      setIsLoading(true);
      try {
        logger.debug(`[useBillingActions] Changing plan to: ${newVariantId}`);

        await updateSubscriptionPlan(newVariantId);
        await Promise.all([fetchBalance(), fetchSubscription()]);
        mutate(() => true);
        logger.info('[useBillingActions] Subscription plan changed successfully');
      } catch (error) {
        logger.error('[useBillingActions] Change plan failed:', error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchBalance, fetchSubscription]
  );

  /**
   * Cancel subscription
   */
  const cancelSubscription = useCallback(async () => {
    setIsLoading(true);
    try {
      logger.debug('[useBillingActions] Canceling subscription');

      await cancelSubscriptionApi();
      await fetchSubscription();
      mutate(() => true);
      logger.info('[useBillingActions] Subscription canceled successfully');
    } catch (error) {
      logger.error('[useBillingActions] Cancel subscription failed:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [fetchSubscription]);

  /**
   * Reactivate subscription
   */
  const reactivateSubscription = useCallback(async () => {
    setIsLoading(true);
    try {
      logger.debug('[useBillingActions] Reactivating subscription');

      await reactivateSubscriptionApi();
      await fetchSubscription();
      mutate(() => true);
      logger.info('[useBillingActions] Subscription reactivated successfully');
    } catch (error) {
      logger.error('[useBillingActions] Reactivate subscription failed:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [fetchSubscription]);

  /**
   * Get subscription management URL and open it
   */
  const getManagementUrl = useCallback(async () => {
    setIsLoading(true);
    try {
      logger.debug('[useBillingActions] Getting management URL');

      const response = await getSubscriptionManagementUrl();
      
      // Open management URL in new tab
      window.open(response.managementUrl, '_blank', 'noopener,noreferrer');
      
      logger.info('[useBillingActions] Management URL opened successfully');
    } catch (error) {
      logger.error('[useBillingActions] Get management URL failed:', error);
      throw error;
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
  };
}
