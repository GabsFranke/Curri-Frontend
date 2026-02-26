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
  lemon_squeezy_subscription_id: string | null;
  paddle_subscription_id: string | null;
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
  lemon_squeezy_plan_id: string | null;
  paddle_plan_id: string | null;
  payment_provider: 'paddle' | 'lemon_squeezy';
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
  | 'ADJUSTMENT';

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
  lemon_squeezy_order_id: string | null;
  paddle_transaction_id: string | null;
  lemon_squeezy_subscription_id: string | null;
  paddle_subscription_id: string | null;
  created_at: string;
  category?: 'CREDIT' | 'DEDUCTION';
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
