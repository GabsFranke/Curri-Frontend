"use client";

import React, { useEffect, useState, useCallback } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import { useBillingStore } from "@/store/billingStore";
import { useTransactions } from "@/hooks/useTransactions";
import type { TransactionCategory } from "@/types/billing.types";
import logger from "@/lib/logger";
import { SubscriptionDisplay } from "./SubscriptionDisplay";
import TransactionHistory from "./TransactionHistory";
import { PurchaseOptions } from "./PurchaseOptions";

interface BillingViewProps {
  /**
   * Pre-selected price ID (e.g., from URL parameter)
   */
  preselectedPriceId?: string;
  /**
   * Callback when purchase is successfully completed
   */
  onPurchaseSuccess?: () => void;
  /**
   * Callback when purchase encounters an error
   */
  onPurchaseError?: (error: Error) => void;
}

/**
 * BillingView orchestrates all billing data fetching and UI rendering
 * This is the main component for the billing/settings page
 */
export const BillingView: React.FC<BillingViewProps> = ({
  preselectedPriceId,
  onPurchaseSuccess,
  onPurchaseError,
}) => {
  const {
    balanceCents,
    subscription,
    tierConfig,
    fetchBalance,
    fetchSubscription,
  } = useBillingStore();

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transactionCategory, setTransactionCategory] = useState<
    TransactionCategory | "ALL"
  >("ALL");

  // Use the transactions hook with category filter
  const {
    transactions,
    isLoading: transactionsLoading,
    error: transactionsError,
    refresh: refreshTransactions,
  } = useTransactions({
    limit: 50,
    offset: 0,
    category: transactionCategory,
    revalidateOnFocus: false,
  });

  // Fetch billing data on mount (balance and subscription only)
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Fetch balance and subscription
        await Promise.all([fetchBalance(), fetchSubscription()]);

        logger.debug("[BillingView] Initial billing data loaded successfully");
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Failed to load billing information";
        setError(errorMessage);
        logger.error("[BillingView] Failed to load billing data:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchInitialData();
  }, [fetchBalance, fetchSubscription]);

  // Refresh handler for balance display
  const handleRefresh = useCallback(async () => {
    try {
      await Promise.all([
        fetchBalance(),
        fetchSubscription(),
        refreshTransactions(),
      ]);
      logger.debug("[BillingView] Data refreshed successfully");
    } catch (err) {
      logger.error("[BillingView] Failed to refresh data:", err);
    }
  }, [fetchBalance, fetchSubscription, refreshTransactions]);

  // Memoized category change handler
  const handleCategoryChange = useCallback(
    (category: TransactionCategory | "ALL") => {
      setTransactionCategory(category);
    },
    []
  );

  if (isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          py: 8,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error}
      </Alert>
    );
  }

  return (
    <>
      {/* Billing Overview Section */}
      <Paper sx={{ mb: 3 }}>
        <SubscriptionDisplay
          subscription={subscription}
          tierConfig={tierConfig}
          balanceCents={balanceCents}
          isLoading={false}
          error={null}
          onRefresh={handleRefresh}
        />
      </Paper>

      {/* Purchase Options - Unified Subscriptions & Top-ups */}
      <Paper sx={{ p: 2, mb: 2 }}>
        <PurchaseOptions
          preselectedPriceId={preselectedPriceId}
          onPurchaseSuccess={() => {
            // Refresh transactions after successful purchase
            refreshTransactions();
            onPurchaseSuccess?.();
          }}
          onPurchaseError={onPurchaseError}
        />
      </Paper>

      {/* Transaction History */}
      <Paper sx={{ mb: 2 }}>
        <TransactionHistory
          transactions={transactions}
          isLoading={transactionsLoading}
          error={transactionsError?.message || null}
          category={transactionCategory}
          onCategoryChange={handleCategoryChange}
        />
      </Paper>
    </>
  );
};
