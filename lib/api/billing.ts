import { axiosInstance } from './client';
import type { BillingConfig, Balance, Transaction } from '@/types/billing.types';

/**
 * Get billing configuration (public endpoint)
 */
export const getBillingConfig = async (): Promise<BillingConfig> => {
  const response = await axiosInstance.get<BillingConfig>(
    '/api/v1/billing/config'
  );
  return response.data;
};

/**
 * Get current balance
 */
export const getBalance = async (): Promise<Balance> => {
  const response = await axiosInstance.get<Balance>('/api/v1/billing/balance');
  return response.data;
};

/**
 * Get transaction history
 */
export const getTransactions = async (
  limit = 50,
  offset = 0,
  category: 'ALL' | 'CREDIT' | 'DEDUCTION' = 'ALL'
): Promise<Transaction[]> => {
  const response = await axiosInstance.get<Transaction[]>(
    '/api/v1/billing/transactions',
    {
      params: { limit, offset, category },
    }
  );
  return response.data;
};

/**
 * Create one-time purchase checkout
 */
export const createOneTimePurchaseCheckout = async (
  variantId: string
): Promise<{ checkoutId: string; checkoutUrl: string }> => {
  const response = await axiosInstance.post<{
    checkoutId: string;
    checkoutUrl: string;
  }>('/api/v1/billing/checkout', { variantId });
  return response.data;
};
