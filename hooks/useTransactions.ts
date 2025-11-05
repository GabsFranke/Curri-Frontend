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

  const cacheKey = `/api/v1/billing/transactions?limit=${limit}&offset=${offset}&category=${category}`;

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
    isLoading,
    refresh: mutate,
  };
};
