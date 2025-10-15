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
 * Transaction interface matching backend response
 */
export interface Transaction {
  id: string;
  auth0_user_id: string;
  type: TransactionType;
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
  checkoutUrl: string;
}
