/**
 * Transaction types matching backend Prisma schema
 */
export type TransactionType =
  | "PURCHASE"
  | "DEDUCTION"
  | "REFUND"
  | "SUBSCRIPTION_CREDIT"
  | "ADJUSTMENT";

/**
 * Transaction category for high-level filtering
 */
export type TransactionCategory = "CREDIT" | "DEDUCTION";

/**
 * Transaction interface matching backend response
 */
export interface Transaction {
  id: string;
  auth0_user_id: string;
  type: TransactionType;
  category: TransactionCategory;
  amount_cents: number;
  balance_after_cents: number;
  description: string | null;
  metadata: Record<string, unknown> | null;
  paddle_transaction_id: string | null;
  paddle_subscription_id: string | null;
  agent_task_id: string | null;
  session_id: string | null;
  created_at: string;
}

/**
 * Billing configuration response
 */
export interface BillingConfigDto {
  fundingOptions: Array<{
    amountCents: number;
    label: string;
    priceId: string;
  }>;
  lowBalanceThresholdCents: number;
}

/**
 * Create checkout request DTO
 */
export interface CreateCheckoutDto {
  priceId: string;
}

/**
 * Create checkout response
 */
export interface CreateCheckoutResponse {
  transactionId: string;
  checkoutUrl: string;
}

/**
 * Subscription status matching backend Prisma schema
 */
export type SubscriptionStatus =
  | "ACTIVE"
  | "CANCELED"
  | "TRIALING"
  | "PASTDUE"
  | "INCOMPLETE"
  | "PAUSED";

/**
 * Subscription tier matching backend Prisma schema
 */
export type SubscriptionTier =
  | "FREE"
  | "BASIC"
  | "STANDARD"
  | "PREMIUM"
  | "PRO";

/**
 * Subscription interface matching backend response
 */
export interface Subscription {
  paddle_subscription_id: string;
  auth0_user_id: string;
  paddle_plan_id: string;
  status: SubscriptionStatus;
  tier: SubscriptionTier;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  canceled_at: string | null;
  trial_ends_at: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Subscription tier configuration
 */
export interface SubscriptionTierConfig {
  tier: SubscriptionTier;
  monthlyCreditsCents: number;
  pricePerMonth: number;
  priceId: string;
  description: string;
  totalCreditsCents: number; // Total credits per billing cycle
  billingIntervalMonths: number; // Billing interval (1=monthly, 3=quarterly, 12=yearly)
  totalPrice: number; // Total price per billing cycle
}
