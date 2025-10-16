"use client";

import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import { useBillingStore } from "@/store/billingStore";
import { getTransactions } from "@/lib/apiClient";
import type { Transaction } from "@/types/billing.types";
import logger from "@/lib/logger";
import BalanceDisplay from "./BalanceDisplay";
import { SubscriptionDisplay } from "./SubscriptionDisplay";
import TransactionHistory from "./TransactionHistory";
import { PurchaseOptions } from "./PurchaseOptions";
import { SubscriptionActions } from "./SubscriptionActions";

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

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch all billing data on mount
  useEffect(() => {
    const fetchAllData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Fetch all data in parallel
        await Promise.all([
          fetchBalance(),
          fetchSubscription(),
          getTransactions(50).then(setTransactions),
        ]);

        logger.debug("[BillingView] All billing data loaded successfully");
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

    fetchAllData();
  }, [fetchBalance, fetchSubscription]);

  // Refresh handler for balance display
  const handleRefresh = async () => {
    try {
      await Promise.all([fetchBalance(), fetchSubscription()]);
      logger.debug("[BillingView] Data refreshed successfully");
    } catch (err) {
      logger.error("[BillingView] Failed to refresh data:", err);
    }
  };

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

  const hasActiveSubscription =
    subscription && ["ACTIVE", "TRIALING"].includes(subscription.status);

  return (
    <>
      {/* Billing Overview Section */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
          gap: 3,
          mb: 3,
        }}
      >
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>
            Balance
          </Typography>
          <BalanceDisplay
            balanceCents={balanceCents}
            subscription={subscription}
            tierConfig={tierConfig}
            isLoading={false}
            error={null}
            onRefresh={handleRefresh}
            variant="default"
            showRefresh={true}
            showLowBalanceIndicator={true}
          />
        </Paper>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom sx={{ mb: 2 }}>
            Subscription
          </Typography>
          <SubscriptionDisplay
            subscription={subscription}
            tierConfig={tierConfig}
            isLoading={false}
            error={null}
          />
        </Paper>
      </Box>

      {/* Subscription Management - Only show for active subscribers */}
      {hasActiveSubscription && (
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom sx={{ mb: 2 }}>
            Manage Subscription
          </Typography>
          <SubscriptionActions />
        </Paper>
      )}

      {/* Purchase Options - Unified Subscriptions & Top-ups */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <PurchaseOptions
          preselectedPriceId={preselectedPriceId}
          onPurchaseSuccess={onPurchaseSuccess}
          onPurchaseError={onPurchaseError}
        />
      </Paper>

      {/* Transaction History */}
      <Paper sx={{ p: 3 }}>
        <TransactionHistory
          transactions={transactions}
          isLoading={false}
          error={null}
        />
      </Paper>
    </>
  );
};
