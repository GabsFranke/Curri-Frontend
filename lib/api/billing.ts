import { axiosInstance, publicAxiosInstance } from "./client";
import type {
  Transaction,
  BillingConfigDto,
  TransactionCategory,
} from "@/types/billing.types";

export const getBalance = async (): Promise<{ balanceCents: number }> => {
  const response = await axiosInstance.get<{ balanceCents: number }>(
    "/api/v1/billing/balance"
  );
  return response.data;
};

export const getTransactions = async (
  limit: number = 50,
  offset: number = 0,
  category: TransactionCategory | "ALL" = "ALL"
): Promise<Transaction[]> => {
  const params: Record<string, string | number> = { limit, offset, category };

  const response = await axiosInstance.get<Transaction[]>(
    "/api/v1/billing/transactions",
    { params }
  );
  return response.data;
};

/**
 * Get billing configuration (public endpoint, no auth required)
 */
export const getBillingConfig = async (): Promise<BillingConfigDto> => {
  const response = await publicAxiosInstance.get<BillingConfigDto>(
    "/api/v1/billing/config"
  );
  return response.data;
};

export const createOneTimePurchaseCheckout = async (
  priceId: string
): Promise<{ transactionId: string; checkoutUrl: string }> => {
  const response = await axiosInstance.post<{
    transactionId: string;
    checkoutUrl: string;
  }>("/api/v1/billing/checkout", { priceId });
  return response.data;
};
