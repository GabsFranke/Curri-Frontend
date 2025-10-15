"use client";

import React, { useEffect } from "react";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  CircularProgress,
  Alert,
  Stack,
  Divider,
} from "@mui/material";
import { useBillingStore } from "@/store/billingStore";
import { format } from "date-fns";
import type { SubscriptionStatus } from "@/types/billing.types";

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

const formatCurrency = (cents: number): string => {
  return `$${(cents / 100).toFixed(2)}`;
};

export const SubscriptionDisplay: React.FC = () => {
  const {
    subscription,
    tierConfig,
    isLoadingSubscription,
    subscriptionError,
    fetchSubscription,
  } = useBillingStore();

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  if (isLoadingSubscription) {
    return (
      <Card>
        <CardContent>
          <Box display="flex" justifyContent="center" alignItems="center" py={4}>
            <CircularProgress />
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (subscriptionError) {
    return (
      <Card>
        <CardContent>
          <Alert severity="error">{subscriptionError}</Alert>
        </CardContent>
      </Card>
    );
  }

  // No active subscription - show FREE tier
  if (!subscription) {
    return (
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">Current Plan</Typography>
              <Chip label="Free" color="default" />
            </Box>
            <Divider />
            <Typography variant="body2" color="text.secondary">
              {tierConfig?.description || "Pay as you go - Purchase credits when needed"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              You can purchase credits anytime or subscribe to a plan for automatic monthly credits.
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  // Active subscription
  const nextBillingDate = subscription.current_period_end
    ? format(new Date(subscription.current_period_end), "MMMM d, yyyy")
    : "N/A";

  const monthlyCreditAmount = tierConfig
    ? formatCurrency(tierConfig.monthlyCreditsCents)
    : "$0.00";

  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">Current Plan</Typography>
            <Chip
              label={getStatusLabel(subscription.status)}
              color={getStatusColor(subscription.status)}
            />
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Subscription Tier
            </Typography>
            <Typography variant="h5" fontWeight="bold">
              {subscription.tier}
            </Typography>
            <Typography variant="body2" color="text.secondary" mt={0.5}>
              {tierConfig?.description}
            </Typography>
          </Box>

          <Box>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Monthly Credits
            </Typography>
            <Typography variant="h6">{monthlyCreditAmount}</Typography>
            <Typography variant="caption" color="text.secondary">
              Credits are added automatically at the start of each billing period
            </Typography>
          </Box>

          {subscription.status === "ACTIVE" && (
            <Box>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Next Billing Date
              </Typography>
              <Typography variant="body1">{nextBillingDate}</Typography>
            </Box>
          )}

          {subscription.cancel_at_period_end && (
            <Alert severity="warning">
              Your subscription will be canceled at the end of the current billing period on{" "}
              {nextBillingDate}. You will retain access until then.
            </Alert>
          )}

          {subscription.status === "PASTDUE" && (
            <Alert severity="error">
              Your subscription payment is past due. Please update your payment method to continue
              receiving monthly credits.
            </Alert>
          )}

          {subscription.trial_ends_at && (
            <Box>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Trial Ends
              </Typography>
              <Typography variant="body1">
                {format(new Date(subscription.trial_ends_at), "MMMM d, yyyy")}
              </Typography>
            </Box>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};
