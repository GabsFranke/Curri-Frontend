"use client";

import React from "react";
import { Alert, AlertTitle, Button, Box } from "@mui/material";
import {
  WarningAmber as WarningIcon,
  Info as InfoIcon,
  Error as ErrorIcon,
} from "@mui/icons-material";
import type { Subscription } from "@/types/billing.types";
import { formatShortDate } from "@/lib/formatters";

interface PaymentStatusAlertsProps {
  /**
   * Current subscription
   */
  subscription: Subscription | null;
  /**
   * Current balance in cents
   */
  balanceCents: number | null;
  /**
   * Low balance threshold in cents
   */
  lowBalanceThresholdCents?: number;
  /**
   * Callback to manage payment method
   */
  onManagePayment?: () => void;
  /**
   * Whether actions are loading
   */
  isLoading?: boolean;
}

export const PaymentStatusAlerts: React.FC<PaymentStatusAlertsProps> = ({
  subscription,
  balanceCents,
  lowBalanceThresholdCents = 500,
  onManagePayment,
  isLoading = false,
}) => {
  const alerts: React.ReactNode[] = [];

  // 1. PAST DUE - Critical
  if (subscription?.status === "PASTDUE") {
    alerts.push(
      <Alert
        key="pastdue"
        severity="error"
        icon={<ErrorIcon />}
        variant="outlined"
        action={
          onManagePayment && (
            <Button
              color="inherit"
              size="small"
              onClick={onManagePayment}
              disabled={isLoading}
              sx={{ fontWeight: 600 }}
            >
              Update Payment
            </Button>
          )
        }
        sx={{ mb: 1.5 }}
      >
        <AlertTitle sx={{ fontWeight: 700 }}>Payment Past Due</AlertTitle>
        Your subscription payment has failed. Please update your payment method
        immediately to avoid service interruption.
      </Alert>
    );
  }

  // 2. TRIAL ENDING SOON - Warning (3 days before)
  if (
    subscription?.status === "TRIALING" &&
    subscription.trial_ends_at
  ) {
    const trialEndDate = new Date(subscription.trial_ends_at);
    const daysUntilEnd = Math.ceil(
      (trialEndDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );

    if (daysUntilEnd <= 3 && daysUntilEnd > 0) {
      alerts.push(
        <Alert
          key="trial-ending"
          severity="warning"
          icon={<WarningIcon />}
          variant="outlined"
          sx={{ mb: 1.5 }}
        >
          <AlertTitle sx={{ fontWeight: 700 }}>Trial Ending Soon</AlertTitle>
          Your trial ends on {formatShortDate(subscription.trial_ends_at)} (
          {daysUntilEnd} {daysUntilEnd === 1 ? "day" : "days"} remaining).
          Ensure your payment method is set up to continue service.
        </Alert>
      );
    }
  }

  // 3. SUBSCRIPTION ENDING - Info
  if (subscription?.cancel_at_period_end && subscription.current_period_end) {
    const endDate = new Date(subscription.current_period_end);
    const daysUntilEnd = Math.ceil(
      (endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );

    alerts.push(
      <Alert
        key="subscription-ending"
        severity="info"
        icon={<InfoIcon />}
        variant="outlined"
        sx={{ mb: 1.5 }}
      >
        <AlertTitle sx={{ fontWeight: 700 }}>Subscription Ending</AlertTitle>
        Your subscription will end on{" "}
        {formatShortDate(subscription.current_period_end)} (
        {daysUntilEnd > 0 ? `${daysUntilEnd} days remaining` : "ending today"}).
        You&apos;ll retain access until then.
      </Alert>
    );
  }

  // 4. LOW BALANCE - Warning
  if (
    balanceCents !== null &&
    balanceCents < lowBalanceThresholdCents &&
    balanceCents > 0
  ) {
    alerts.push(
      <Alert
        key="low-balance"
        severity="warning"
        icon={<WarningIcon />}
        variant="outlined"
        sx={{ mb: 1.5 }}
      >
        <AlertTitle sx={{ fontWeight: 700 }}>Low Balance</AlertTitle>
        Your balance is running low (${(balanceCents / 100).toFixed(2)}).
        Consider purchasing more credits to avoid service interruption.
      </Alert>
    );
  }

  // 5. ZERO BALANCE - Warning
  if (balanceCents === 0) {
    alerts.push(
      <Alert
        key="zero-balance"
        severity="warning"
        icon={<WarningIcon />}
        variant="outlined"
        sx={{ mb: 1.5 }}
      >
        <AlertTitle sx={{ fontWeight: 700 }}>No Credits Available</AlertTitle>
        Your balance is empty. Purchase credits or subscribe to continue using
        AI features and PDF generation.
      </Alert>
    );
  }

  // 6. INCOMPLETE SUBSCRIPTION - Error
  if (subscription?.status === "INCOMPLETE") {
    alerts.push(
      <Alert
        key="incomplete"
        severity="error"
        icon={<ErrorIcon />}
        variant="outlined"
        action={
          onManagePayment && (
            <Button
              color="inherit"
              size="small"
              onClick={onManagePayment}
              disabled={isLoading}
              sx={{ fontWeight: 600 }}
            >
              Complete Setup
            </Button>
          )
        }
        sx={{ mb: 1.5 }}
      >
        <AlertTitle sx={{ fontWeight: 700 }}>
          Subscription Incomplete
        </AlertTitle>
        Your subscription setup is incomplete. Please complete the payment setup
        to activate your subscription.
      </Alert>
    );
  }

  if (alerts.length === 0) {
    return null;
  }

  return <Box>{alerts}</Box>;
};
