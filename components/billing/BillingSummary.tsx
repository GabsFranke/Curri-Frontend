"use client";

import React, { useEffect } from "react";
import {
  Box,
  Typography,
  Button,
  CircularProgress,
  Alert,
} from "@mui/material";
import { ArrowForward as ArrowForwardIcon } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import { useBillingStore } from "@/store/billingStore";
import { useBillingActions } from "@/hooks/useBillingActions";
import { BalanceBreakdown } from "./BalanceBreakdown";
import { PaymentStatusAlerts } from "./PaymentStatusAlerts";
import logger from "@/lib/logger";

/**
 * Lightweight billing summary for Settings page
 * Shows key info with link to full billing page
 */
export const BillingSummary: React.FC = () => {
  const router = useRouter();
  const {
    balanceCents,
    subscriptionBalanceCents,
    purchasedBalanceCents,
    subscription,
    fetchBalance,
    fetchSubscription,
  } = useBillingStore();

  const { getManagementUrl, isLoading: isActionLoading } = useBillingActions();

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Fetch billing data on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        setError(null);
        await Promise.all([fetchBalance(), fetchSubscription()]);
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : "Failed to load billing information";
        setError(errorMessage);
        logger.error("[BillingSummary] Failed to load billing data:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [fetchBalance, fetchSubscription]);

  const handleRefresh = async () => {
    try {
      await Promise.all([fetchBalance(), fetchSubscription()]);
    } catch (err) {
      logger.error("[BillingSummary] Failed to refresh data:", err);
    }
  };

  const handleManagePayment = async () => {
    try {
      await getManagementUrl();
    } catch (err) {
      logger.error("[BillingSummary] Failed to get management URL:", err);
    }
  };

  const handleViewFullBilling = () => {
    router.push("/dashboard/billing");
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" py={4}>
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
    <Box>
      {/* Payment Status Alerts */}
      <PaymentStatusAlerts
        subscription={subscription}
        balanceCents={balanceCents}
        lowBalanceThresholdCents={500}
        onManagePayment={handleManagePayment}
        isLoading={isActionLoading}
      />

      {/* Balance Breakdown */}
      {balanceCents !== null &&
        subscriptionBalanceCents !== null &&
        purchasedBalanceCents !== null && (
          <Box sx={{ mb: 3 }}>
            <BalanceBreakdown
              totalBalanceCents={balanceCents}
              subscriptionBalanceCents={subscriptionBalanceCents}
              purchasedBalanceCents={purchasedBalanceCents}
              isLoading={false}
              onRefresh={handleRefresh}
            />
          </Box>
        )}

      {/* Quick Subscription Info */}
      {subscription && (
        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            border: "1px solid",
            borderColor: "divider",
            bgcolor: "action.hover",
            mb: 2,
          }}
        >
          <Box
            display="flex"
            alignItems="center"
            justifyContent="space-between"
          >
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Current Plan
              </Typography>
              <Typography variant="h6" fontWeight={600}>
                {subscription.tier}
              </Typography>
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Status
              </Typography>
              <Typography variant="body1" fontWeight={600}>
                {subscription.status}
              </Typography>
            </Box>
          </Box>
        </Box>
      )}

      {/* View Full Billing Button */}
      <Button
        variant="outlined"
        fullWidth
        endIcon={<ArrowForwardIcon />}
        onClick={handleViewFullBilling}
        sx={{ mt: 2 }}
      >
        View Full Billing & Transactions
      </Button>
    </Box>
  );
};
