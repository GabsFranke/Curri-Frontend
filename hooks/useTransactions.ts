import useSWR from "swr";
import { useApiClient } from "./useApiClient";
import type { Transaction, TransactionCategory } from "@/types/billing.types";

interface UseTransactionsOptions {
  limit?: number;
  offset?: number;
  category?: TransactionCategory | "ALL";
  revalidateOnFocus?: boolean;
}

export const useTransactions = ({
  limit = 50,
  offset = 0,
  category = "ALL",
  revalidateOnFocus = false,
}: UseTransactionsOptions = {}) => {
  const apiClient = useApiClient();

  // Only fetch if user is authenticated (apiClient exposes this)
  const shouldFetch = apiClient.isAuthenticated && !apiClient.isAuthLoading;

  const cacheKey = shouldFetch
    ? `/api/v1/billing/transactions?limit=${limit}&offset=${offset}&category=${category}`
    : null;

  const { data, error, isLoading, mutate } = useSWR<Transaction[]>(
    cacheKey,
    () => apiClient.getTransactions(limit, offset, category),
    {
      revalidateOnFocus,
      revalidateOnReconnect: false,
      dedupingInterval: 5000, // Dedupe requests within 5 seconds
    }
  );

  return {
    transactions: data || [],
    error,
    isLoading: isLoading || apiClient.isAuthLoading,
    refresh: mutate,
  };
};
