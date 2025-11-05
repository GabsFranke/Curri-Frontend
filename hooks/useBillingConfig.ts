import useSWR from "swr";
import { useApiClient } from "./useApiClient";
import * as apiClient from "@/lib/api";
import type {
  BillingConfigDto,
  SubscriptionTierConfig,
} from "@/types/billing.types";

interface UseBillingConfigOptions {
  /**
   * Whether to fetch data (useful for conditional fetching)
   */
  enabled?: boolean;
  /**
   * Whether the user is authenticated (affects which endpoints to call)
   */
  isAuthenticated?: boolean;
}

export const useBillingConfig = ({ 
  enabled = true, 
  isAuthenticated = true 
}: UseBillingConfigOptions = {}) => {
  const authenticatedApiClient = useApiClient();

  // Fetch billing config (only for authenticated users)
  const {
    data: config,
    error: configError,
    isLoading: configLoading,
    mutate: mutateConfig,
  } = useSWR<BillingConfigDto>(
    enabled && isAuthenticated ? "/api/v1/billing/config" : null,
    enabled && isAuthenticated ? () => authenticatedApiClient.getBillingConfig() : null,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // Cache for 1 minute
    }
  );

  // Fetch subscription tiers (public endpoint, works for both authenticated and non-authenticated)
  const {
    data: tiers,
    error: tiersError,
    isLoading: tiersLoading,
    mutate: mutateTiers,
  } = useSWR<SubscriptionTierConfig[]>(
    enabled ? "/api/v1/subscription/tiers" : null,
    enabled 
      ? isAuthenticated 
        ? () => authenticatedApiClient.getSubscriptionTiers()
        : () => apiClient.getSubscriptionTiers()
      : null,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // Cache for 1 minute
    }
  );

  return {
    config: config || null,
    tiers: tiers || [],
    isLoading: configLoading || tiersLoading,
    error: configError || tiersError,
    refresh: async () => {
      await Promise.all([mutateConfig(), mutateTiers()]);
    },
  };
};

/**
 * Hook for fetching only subscription tiers (public endpoint, no auth required)
 * Useful for pricing pages accessible to non-authenticated users
 */
export const useSubscriptionTiers = () => {
  const apiClient = useApiClient();

  const { data, error, isLoading, mutate } = useSWR<SubscriptionTierConfig[]>(
    "/api/v1/subscription/tiers",
    () => apiClient.getSubscriptionTiers(),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // Cache for 1 minute
    }
  );

  return {
    tiers: data || [],
    error,
    isLoading,
    refresh: mutate,
  };
};
