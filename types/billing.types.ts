/**
 * Billing and subscription types for the frontend
 */

export type SubscriptionTier = 'FREE' | 'BASIC' | 'STANDARD' | 'PREMIUM' | 'PRO';

export type SubscriptionStatus =
  | 'ACTIVE'
  | 'CANCELED'
  | 'TRIALING'
  | 'PASTDUE'
  | 'PAUSED'
  | 'INCOMPLETE';

export interface Subscription {
  subscription_id: string | null;
  auth0_user_id: string;
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  canceled_at: string | null;
  trial_ends_at: string | null;
  created_at: string;
  updated_at: string;
  plan_id: string | null;
}

export interface Balance {
  balanceCents: number;
  subscriptionBalanceCents: number;
  purchasedBalanceCents: number;
}

/**
 * Billing configuration from backend
 */
export interface BillingConfig {
  fundingOptions: Array<{
    amountCents: number;
    label: string;
    variantId: string;
  }>;
  lowBalanceThresholdCents: number;
}

/**
 * DTO for creating checkout
 */
export interface CreateCheckoutDto {
  variantId: string;
}

/**
 * Transaction type
 */
export type TransactionType =
  | 'PURCHASE'
  | 'DEDUCTION'
  | 'REFUND'
  | 'SUBSCRIPTION_CREDIT'
  | 'ADJUSTMENT'
  | 'PROMOTIONAL_CREDIT';

/**
 * Transaction category for filtering
 */
export type TransactionCategory = 'CREDIT' | 'DEDUCTION';

/**
 * Transaction from backend
 */
export interface Transaction {
  id: string;
  auth0_user_id: string;
  amount_cents: number;
  balance_after_cents: number;
  type: TransactionType;
  description: string | null;
  order_id: string | null;
  subscription_id: string | null;
  created_at: string;
  category?: 'CREDIT' | 'DEDUCTION';
  /** Context of a usage charge; `modelName` is the model id charged for (several are joined by commas). */
  metadata?: { modelName?: string | null } | null;
}

/**
 * Subscription tier configuration
 */
export interface SubscriptionTierConfig {
  tier: SubscriptionTier;
  monthlyCreditsCents: number;
  pricePerMonth: number;
  variantId: string;
  description: string;
  totalCreditsCents: number; // Total credits per billing cycle
  billingIntervalMonths: number; // Billing interval
  totalPrice: number; // Total price per billing cycle
}
