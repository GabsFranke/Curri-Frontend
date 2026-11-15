"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert, AlertTitle, Button, Box } from "@mui/material";
import {
  WarningAmber as WarningIcon,
  Info as InfoIcon,
  Error as ErrorIcon,
} from "@mui/icons-material";
import type { Subscription } from "@/types/billing.types";
import { formatCredit, formatShortDate } from "@/lib/formatters";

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
  const t = useTranslations("app.billing.alerts");
  const locale = useLocale();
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
              {t("updatePayment")}
            </Button>
          )
        }
        sx={{ mb: 1.5 }}
      >
        <AlertTitle sx={{ fontWeight: 600 }}>{t("pastDueTitle")}</AlertTitle>
        {t("pastDueBody")}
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
          <AlertTitle sx={{ fontWeight: 600 }}>{t("trialTitle")}</AlertTitle>
          {t("trialBody", { date: formatShortDate(subscription.trial_ends_at, locale), days: daysUntilEnd })}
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
        <AlertTitle sx={{ fontWeight: 600 }}>{t("endingTitle")}</AlertTitle>
        {t("endingBody", { date: formatShortDate(subscription.current_period_end, locale), days: daysUntilEnd, state: daysUntilEnd > 0 ? "later" : "today" })}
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
        <AlertTitle sx={{ fontWeight: 600 }}>{t("lowTitle")}</AlertTitle>
        {t("lowBody", { balance: formatCredit(balanceCents, locale) })}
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
        <AlertTitle sx={{ fontWeight: 600 }}>{t("zeroTitle")}</AlertTitle>
        {t("zeroBody")}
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
              {t("completeSetup")}
            </Button>
          )
        }
        sx={{ mb: 1.5 }}
      >
        <AlertTitle sx={{ fontWeight: 600 }}>
          {t("incompleteTitle")}
        </AlertTitle>
        {t("incompleteBody")}
      </Alert>
    );
  }

  if (alerts.length === 0) {
    return null;
  }

  return <Box>{alerts}</Box>;
};
