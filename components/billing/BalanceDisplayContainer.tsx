"use client";

import React, { useEffect } from "react";
import { useBillingStore } from "@/store/billingStore";
import BalanceDisplay from "./BalanceDisplay";
import type { SxProps, Theme } from "@mui/material/styles";

interface BalanceDisplayContainerProps {
  /**
   * Whether to show the refresh button
   * @default true
   */
  showRefresh?: boolean;
  /**
   * Whether to show the low balance indicator
   * @default true
   */
  showLowBalanceIndicator?: boolean;
  /**
   * Threshold in cents below which to show low balance warning
   * @default 500 ($5.00)
   */
  lowBalanceThresholdCents?: number;
  /**
   * Variant for display style
   * @default "default"
   */
  variant?: "default" | "compact";
  /**
   * Whether to show subscription context
   * @default true
   */
  showSubscriptionContext?: boolean;
  /**
   * Custom styles
   */
  sx?: SxProps<Theme>;
}

/**
 * Container component that fetches billing data and passes it to BalanceDisplay
 * Use this in components that need to display balance with automatic data fetching
 */
export const BalanceDisplayContainer: React.FC<BalanceDisplayContainerProps> = (props) => {
  const {
    balanceCents,
    isLoading,
    error,
    fetchBalance,
    subscription,
    tierConfig,
    fetchSubscription,
  } = useBillingStore();

  const { showSubscriptionContext = true } = props;

  // Fetch balance and subscription on mount
  useEffect(() => {
    fetchBalance();
    if (showSubscriptionContext) {
      fetchSubscription();
    }
  }, [fetchBalance, fetchSubscription, showSubscriptionContext]);

  const handleRefresh = () => {
    fetchBalance();
    if (showSubscriptionContext) {
      fetchSubscription();
    }
  };

  return (
    <BalanceDisplay
      {...props}
      balanceCents={balanceCents}
      subscription={subscription}
      tierConfig={tierConfig}
      isLoading={isLoading}
      error={error}
      onRefresh={handleRefresh}
    />
  );
};
