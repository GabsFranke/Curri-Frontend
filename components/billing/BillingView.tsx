"use client";

import React, { useEffect, useState, useCallback } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import { useBillingStore } from "@/store/billingStore";
import { useTransactions } from "@/hooks/useTransactions";
import { useModelConfig } from "@/hooks/useModelConfig";
import type { TransactionCategory } from "@/types/billing.types";
import logger from "@/lib/logger";
import { BalancePanel } from "./BalancePanel";
import { AddCredit } from "./AddCredit";
import { UsageReceipt } from "./UsageReceipt";
import { PaymentStatusAlerts } from "./PaymentStatusAlerts";
import { useBillingActions } from "@/hooks/useBillingActions";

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
 * BillingView orchestrates all billing data fetching and UI rendering:
 * the payment alerts, the balance and plan, adding credit, and the usage
 * receipt (beside the others when the page is wide enough).
 */
export const BillingView: React.FC<BillingViewProps> = ({
  preselectedPriceId,
  onPurchaseSuccess,
  onPurchaseError,
}) => {
  const {
    balanceCents,
    subscriptionBalanceCents,
    purchasedBalanceCents,
    subscription,
    tierConfig,
    fetchBalance,
    fetchSubscription,
  } = useBillingStore();

  const { getManagementUrl, isLoading: isActionLoading } = useBillingActions();
  const { getModelById } = useModelConfig();

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transactionCategory, setTransactionCategory] = useState<
    TransactionCategory | "ALL"
  >("ALL");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Use real data from store
  const displayBalanceCents = balanceCents;
  const displaySubscriptionBalanceCents = subscriptionBalanceCents;
  const displayPurchasedBalanceCents = purchasedBalanceCents;
  const displaySubscription = subscription;

  // Use the transactions hook with category filter - fetch more than needed for pagination
  const {
    transactions,
    isLoading: transactionsLoading,
    error: transactionsError,
    refresh: refreshTransactions,
  } = useTransactions({
    limit: 100, // Fetch enough for client-side pagination
    offset: 0,
    category: transactionCategory,
    revalidateOnFocus: false,
  });

  // Handler for page change
  const handlePageChange = useCallback((_event: unknown, newPage: number) => {
    setPage(newPage);
  }, []);

  // Handler for rows per page change
  const handleRowsPerPageChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  }, []);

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

  // Handle manage payment
  const handleManagePayment = useCallback(async () => {
    try {
      await getManagementUrl();
    } catch (err) {
      logger.error("[BillingView] Failed to get management URL:", err);
    }
  }, [getManagementUrl]);

  // Memoized category change handler
  const handleCategoryChange = useCallback(
    (category: TransactionCategory | "ALL") => {
      setTransactionCategory(category);
      setPage(0); // Reset to first page when changing category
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
      {/* Payment Status Alerts */}
      <PaymentStatusAlerts
        subscription={displaySubscription}
        balanceCents={displayBalanceCents}
        lowBalanceThresholdCents={500}
        onManagePayment={handleManagePayment}
        isLoading={isActionLoading}
      />

      <Box sx={{ containerType: "inline-size" }}>
        <Box
          sx={(theme) => ({
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 26rem)",
            gap: 2.5,
            alignItems: "start",
            [theme.containerQueries.down(900)]: { gridTemplateColumns: "minmax(0, 1fr)" },
          })}
        >
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5, minWidth: 0 }}>
            <BalancePanel
              subscription={displaySubscription}
              tierConfig={tierConfig}
              balanceCents={displayBalanceCents}
              subscriptionBalanceCents={displaySubscriptionBalanceCents}
              purchasedBalanceCents={displayPurchasedBalanceCents}
              onRefresh={handleRefresh}
            />
            <AddCredit
              preselectedPriceId={preselectedPriceId}
              onPurchaseSuccess={() => {
                // Refresh transactions after successful purchase
                refreshTransactions();
                onPurchaseSuccess?.();
              }}
              onPurchaseError={onPurchaseError}
            />
          </Box>

          <UsageReceipt
            transactions={transactions}
            isLoading={transactionsLoading}
            error={transactionsError?.message || null}
            category={transactionCategory}
            onCategoryChange={handleCategoryChange}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={handlePageChange}
            onRowsPerPageChange={handleRowsPerPageChange}
            getModelName={(modelId) => getModelById(modelId)?.name}
          />
        </Box>
      </Box>
    </>
  );
};
