import { axiosInstance } from './client';
import type {
  Subscription,
  SubscriptionTierConfig,
} from '@/types/billing.types';

/**
 * Get current subscription
 */
export const getCurrentSubscription = async (): Promise<{
  subscription: Subscription | null;
  tierConfig: SubscriptionTierConfig;
}> => {
  const response = await axiosInstance.get<{
    subscription: Subscription | null;
    tierConfig: SubscriptionTierConfig;
  }>('/api/v1/subscription/current');
  return response.data;
};

/**
 * Create subscription checkout
 */
export const createSubscriptionCheckout = async (
  variantId: string
): Promise<{ checkoutId: string; checkoutUrl: string }> => {
  const response = await axiosInstance.post<{
    checkoutId: string;
    checkoutUrl: string;
  }>('/api/v1/subscription/checkout', { variantId });
  return response.data;
};

/**
 * Get subscription tiers (public endpoint)
 */
export const getSubscriptionTiers =
  async (): Promise<SubscriptionTierConfig[]> => {
    const response =
      await axiosInstance.get<SubscriptionTierConfig[]>(
        '/api/v1/subscription/tiers'
      );
    return response.data;
  };

/**
 * Cancel subscription
 */
export const cancelSubscription = async (): Promise<{ message: string }> => {
  const response = await axiosInstance.post<{ message: string }>(
    '/api/v1/subscription/cancel'
  );
  return response.data;
};

/**
 * Reactivate subscription
 */
export const reactivateSubscription = async (): Promise<{ message: string }> => {
  const response = await axiosInstance.post<{ message: string }>(
    '/api/v1/subscription/reactivate'
  );
  return response.data;
};

/**
 * Update subscription plan
 */
export const updateSubscriptionPlan = async (
  newVariantId: string
): Promise<{ message: string }> => {
  const response = await axiosInstance.post<{ message: string }>(
    '/api/v1/subscription/update-plan',
    { newVariantId }
  );
  return response.data;
};

/**
 * Get subscription management URL
 */
export const getSubscriptionManagementUrl = async (): Promise<{
  managementUrl: string;
}> => {
  const response = await axiosInstance.get<{ managementUrl: string }>(
    '/api/v1/subscription/management-url'
  );
  return response.data;
};
