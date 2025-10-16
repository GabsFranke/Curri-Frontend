"use client";

import React from "react";
import {
  Box,
  Typography,
  Chip,
  CircularProgress,
  Alert,
  Stack,
} from "@mui/material";
import type { Subscription, SubscriptionTierConfig, SubscriptionStatus } from "@/types/billing.types";
import { formatCurrency, formatShortDate } from "@/lib/formatters";

const getStatusColor = (
  status: SubscriptionStatus
): "success" | "error" | "warning" | "info" | "default" => {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "TRIALING":
      return "info";
    case "CANCELED":
      return "error";
    case "PASTDUE":
      return "warning";
    case "PAUSED":
      return "warning";
    case "INCOMPLETE":
      return "default";
    default:
      return "default";
  }
};

const getStatusLabel = (status: SubscriptionStatus): string => {
  switch (status) {
    case "ACTIVE":
      return "Active";
    case "TRIALING":
      return "Trial";
    case "CANCELED":
      return "Canceled";
    case "PASTDUE":
      return "Past Due";
    case "PAUSED":
      return "Paused";
    case "INCOMPLETE":
      return "Incomplete";
    default:
      return status;
  }
};

interface SubscriptionDisplayProps {
  /**
   * Current subscription (null if no active subscription)
   */
  subscription: Subscription | null;
  /**
   * Tier configuration
   */
  tierConfig: SubscriptionTierConfig | null;
  /**
   * Whether data is loading
   */
  isLoading?: boolean;
  /**
   * Error message if any
   */
  error?: string | null;
}

export const SubscriptionDisplay: React.FC<SubscriptionDisplayProps> = ({
  subscription,
  tierConfig,
  isLoading = false,
  error = null,
}) => {
  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" py={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  // No active subscription - show FREE tier
  if (!subscription) {
    return (
      <Box>
        <Box display="flex" alignItems="center" gap={1.5} mb={2}>
          <Typography variant="h5" fontWeight={700}>
            Free
          </Typography>
          <Chip label="Pay as you go" size="small" color="default" variant="outlined" />
        </Box>
        <Typography variant="body2" color="text.secondary">
          {tierConfig?.description || "Purchase credits when needed"}
        </Typography>
      </Box>
    );
  }

  // Active subscription
  const nextBillingDate = subscription.current_period_end
    ? formatShortDate(subscription.current_period_end)
    : "N/A";

  const monthlyCreditAmount = tierConfig
    ? formatCurrency(tierConfig.monthlyCreditsCents)
    : "$0.00";

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={1.5} mb={2}>
        <Typography variant="h5" fontWeight={700}>
          {subscription.tier}
        </Typography>
        <Chip
          label={getStatusLabel(subscription.status)}
          color={getStatusColor(subscription.status)}
          size="small"
        />
      </Box>

      <Stack spacing={1.5}>
        <Box>
          <Typography variant="caption" color="text.secondary" display="block">
            Monthly Credits
          </Typography>
          <Typography variant="body1" fontWeight={600}>
            {monthlyCreditAmount}
          </Typography>
        </Box>

        {subscription.status === "ACTIVE" && (
          <Box>
            <Typography variant="caption" color="text.secondary" display="block">
              Next Billing
            </Typography>
            <Typography variant="body1" fontWeight={600}>
              {nextBillingDate}
            </Typography>
          </Box>
        )}

        {subscription.trial_ends_at && (
          <Box>
            <Typography variant="caption" color="text.secondary" display="block">
              Trial Ends
            </Typography>
            <Typography variant="body1" fontWeight={600}>
              {formatShortDate(subscription.trial_ends_at)}
            </Typography>
          </Box>
        )}
      </Stack>

      {subscription.cancel_at_period_end && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          Cancels on {nextBillingDate}
        </Alert>
      )}

      {subscription.status === "PASTDUE" && (
        <Alert severity="error" sx={{ mt: 2 }}>
          Payment past due. Please update your payment method.
        </Alert>
      )}
    </Box>
  );
};
