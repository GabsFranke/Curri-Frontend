import { axiosInstance, publicAxiosInstance } from "./client";
import type {
  Subscription,
  SubscriptionTierConfig,
} from "@/types/billing.types";

export const getCurrentSubscription = async (): Promise<{
  subscription: Subscription | null;
  tierConfig: SubscriptionTierConfig;
}> => {
  const response = await axiosInstance.get<{
    subscription: Subscription | null;
    tierConfig: SubscriptionTierConfig;
  }>("/api/v1/subscription/current");
  return response.data;
};

export const getSubscriptionHistory = async (): Promise<Subscription[]> => {
  const response = await axiosInstance.get<Subscription[]>(
    "/api/v1/subscription/history"
  );
  return response.data;
};

export const createSubscriptionCheckout = async (
  priceId: string
): Promise<{ transactionId: string; checkoutUrl: string }> => {
  const response = await axiosInstance.post<{
    transactionId: string;
    checkoutUrl: string;
  }>("/api/v1/subscription/checkout", { priceId });
  return response.data;
};

export const cancelSubscription = async (): Promise<{ message: string }> => {
  const response = await axiosInstance.post<{ message: string }>(
    "/api/v1/subscription/cancel"
  );
  return response.data;
};

export const reactivateSubscription = async (): Promise<{
  message: string;
}> => {
  const response = await axiosInstance.post<{ message: string }>(
    "/api/v1/subscription/reactivate"
  );
  return response.data;
};

export const updateSubscriptionPlan = async (
  newPriceId: string
): Promise<{ message: string }> => {
  const response = await axiosInstance.post<{ message: string }>(
    "/api/v1/subscription/update-plan",
    { newPriceId }
  );
  return response.data;
};

export const getSubscriptionManagementUrl = async (): Promise<{
  managementUrl: string;
}> => {
  const response = await axiosInstance.get<{ managementUrl: string }>(
    "/api/v1/subscription/management-url"
  );
  return response.data;
};

/**
 * Get subscription tiers (public endpoint, no auth required)
 */
export const getSubscriptionTiers = async (): Promise<
  SubscriptionTierConfig[]
> => {
  const response = await publicAxiosInstance.get<SubscriptionTierConfig[]>(
    "/api/v1/subscription/tiers"
  );
  return response.data;
};

export const createCheckoutSession = (planId: string) =>
  axiosInstance.post("/api/v1/subscriptions/create-checkout-session", {
    planId,
  });

export const getSubscriptionStatus = () =>
  axiosInstance.get("/api/v1/subscriptions/status");
