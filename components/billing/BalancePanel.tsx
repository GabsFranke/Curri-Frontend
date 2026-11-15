"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningIcon from "@mui/icons-material/WarningAmber";
import type { Theme } from "@mui/material/styles";
import type { Subscription, SubscriptionStatus, SubscriptionTierConfig } from "@/types/billing.types";
import { formatCredit, formatShortDate } from "@/lib/formatters";
import logger from "@/lib/logger";
import SettingsSection from "@/components/ui/SettingsSection";
import InlineConfirm from "@/components/ui/InlineConfirm";
import { useBillingStore } from "@/store/billingStore";
import { useBillingActions } from "@/hooks/useBillingActions";
import { useSnackbar } from "@/hooks/useSnackbar";
import { tierName } from "./PlanChangeDialog";

type StatusTone = "success" | "info" | "warning" | "error" | "default";

/** The status colours; the labels are the `app.billing.balance.status` messages. */
const STATUS_TONES: Record<SubscriptionStatus, StatusTone> = {
  ACTIVE: "success",
  TRIALING: "info",
  CANCELED: "error",
  PASTDUE: "warning",
  PAUSED: "warning",
  INCOMPLETE: "default",
};

const monoSx = (theme: Theme) => ({ fontFamily: theme.tokens.font.mono });

/** A subscription status as a small soft label in its status colour. */
function StatusLabel({ status }: { status: SubscriptionStatus }) {
  const t = useTranslations("app.billing.balance");
  const known = status in STATUS_TONES;
  const tone = STATUS_TONES[status] ?? "default";
  const label = known ? t(`status.${status}`) : status;
  return (
    <Box
      component="span"
      sx={(theme) => ({
        display: "inline-flex",
        px: 0.75,
        borderRadius: `${theme.tokens.radius.pill}px`,
        border: 1,
        borderColor: tone === "default" ? "divider" : theme.palette[tone].line,
        bgcolor: tone === "default" ? "background.alternate" : theme.palette[tone].soft,
        color: tone === "default" ? "text.secondary" : theme.palette[tone].text,
        typography: "caption",
        fontWeight: 600,
      })}
    >
      {label}
    </Box>
  );
}

/** A label and a value in mono: one line of the balance or the plan. */
function Figure({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25, minWidth: 0 }}>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {label}
      </Typography>
      <Typography variant="body1" sx={(theme) => ({ ...monoSx(theme), fontWeight: 500 })}>
        {value}
      </Typography>
    </Box>
  );
}

export interface BalancePanelProps {
  subscription: Subscription | null;
  tierConfig: SubscriptionTierConfig | null;
  balanceCents: number | null;
  subscriptionBalanceCents: number | null;
  purchasedBalanceCents: number | null;
  /** Refreshes the balance, the plan and the usage history. */
  onRefresh?: () => void;
  /** Below this the balance shows a warning. */
  lowBalanceThresholdCents?: number;
}

/**
 * The balance in dollars and cents, its subscription and purchased parts,
 * and the plan: its status, credits, dates and actions (payment method,
 * reactivate, cancel with an inline confirmation).
 */
export function BalancePanel({
  subscription,
  tierConfig,
  balanceCents,
  subscriptionBalanceCents,
  purchasedBalanceCents,
  onRefresh,
  lowBalanceThresholdCents = 500,
}: BalancePanelProps) {
  const t = useTranslations("app.billing.balance");
  const locale = useLocale();
  const { fetchSubscription } = useBillingStore();
  const { cancelSubscription, reactivateSubscription, getManagementUrl, isLoading: isActionLoading } = useBillingActions();
  const { showSnackbar } = useSnackbar();
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  const handleCancel = async () => {
    try {
      await cancelSubscription();
      setConfirmingCancel(false);
      await fetchSubscription();
      showSnackbar(t("cancelled"), "success");
    } catch (err) {
      setConfirmingCancel(false);
      showSnackbar(err instanceof Error ? err.message : t("cancelFailed"), "error");
      logger.error("[BalancePanel] Cancel failed:", err);
    }
  };

  const handleReactivate = async () => {
    try {
      await reactivateSubscription();
      await fetchSubscription();
      showSnackbar(t("reactivated"), "success");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : t("reactivateFailed"), "error");
      logger.error("[BalancePanel] Reactivate failed:", err);
    }
  };

  const handleManagePayment = async () => {
    try {
      // Opens the payment provider's management page in a new tab.
      await getManagementUrl();
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : t("managementFailed"), "error");
      logger.error("[BalancePanel] Manage payment failed:", err);
    }
  };

  const isLowBalance = balanceCents !== null && balanceCents < lowBalanceThresholdCents;
  const isActive = subscription?.status === "ACTIVE";
  const canCancel = !!subscription && !subscription.cancel_at_period_end && isActive;
  const canReactivate = !!subscription && subscription.cancel_at_period_end;

  return (
    <SettingsSection
      id="balance"
      title={t("title")}
      actions={
        onRefresh && (
          <Tooltip title={t("refresh")}>
            <IconButton size="small" onClick={onRefresh} aria-label={t("refreshBalance")}>
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )
      }
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Typography
          variant="h3"
          component="p"
          data-testid="billing-balance"
          sx={(theme) => ({ ...monoSx(theme), fontWeight: 500, letterSpacing: "-0.02em" })}
        >
          {formatCredit(balanceCents ?? 0, locale)}
        </Typography>
        {isLowBalance && (
          <Tooltip title={t("lowBalance")}>
            <WarningIcon titleAccess={t("lowBalance")} sx={{ color: "warning.text" }} />
          </Tooltip>
        )}
      </Box>

      {subscriptionBalanceCents !== null && purchasedBalanceCents !== null && (
        <Box sx={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <Figure label={t("subscription")} value={formatCredit(subscriptionBalanceCents, locale)} />
          <Figure label={t("purchased")} value={formatCredit(purchasedBalanceCents, locale)} />
        </Box>
      )}

      <Box
        sx={{ display: "flex", flexDirection: "column", gap: 1.5, pt: 2, borderTop: 1, borderColor: "divider" }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {t("currentPlan")}
          </Typography>
          <Typography variant="body1" component="p" sx={{ fontWeight: 600 }}>
            {subscription ? tierName(subscription.tier) : t("freePlan")}
          </Typography>
          {subscription && <StatusLabel status={subscription.status} />}
        </Box>

        {!subscription ? (
          tierConfig?.description && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {tierConfig.description}
            </Typography>
          )
        ) : (
          <Box sx={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            <Figure label={t("monthlyCredits")} value={formatCredit(tierConfig?.monthlyCreditsCents ?? 0, locale)} />
            {isActive && (
              <Figure
                label={subscription.cancel_at_period_end ? t("endsOn") : t("nextBilling")}
                value={subscription.current_period_end ? formatShortDate(subscription.current_period_end, locale) : t("notAvailable")}
              />
            )}
            {subscription.trial_ends_at && (
              <Figure label={t("trialEnds")} value={formatShortDate(subscription.trial_ends_at, locale)} />
            )}
          </Box>
        )}

        {subscription && (isActive || canReactivate) && !confirmingCancel && (
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {isActive && (
              <Button variant="outlined" size="small" onClick={handleManagePayment} disabled={isActionLoading}>
                {t("paymentMethod")}
              </Button>
            )}
            {canReactivate && (
              <Button
                variant="outlined"
                size="small"
                color="success"
                onClick={handleReactivate}
                disabled={isActionLoading}
                startIcon={isActionLoading ? <CircularProgress size={14} color="inherit" /> : <RefreshIcon />}
              >
                {t("reactivate")}
              </Button>
            )}
            {canCancel && (
              <Button
                ref={cancelButtonRef}
                variant="outlined"
                size="small"
                color="error"
                onClick={() => setConfirmingCancel(true)}
              >
                {t("cancelPlan")}
              </Button>
            )}
          </Box>
        )}

        {confirmingCancel && (
          <InlineConfirm
            label={t("cancelTitle")}
            tone="error"
            onClose={() => !isActionLoading && setConfirmingCancel(false)}
            returnFocusRef={cancelButtonRef}
            actions={
              <>
                <Button variant="outlined" size="small" color="error" onClick={handleCancel} disabled={isActionLoading}>
                  {isActionLoading ? <CircularProgress size={16} color="inherit" /> : t("cancelSubscription")}
                </Button>
                <Button size="small" onClick={() => setConfirmingCancel(false)} disabled={isActionLoading}>
                  {t("keepSubscription")}
                </Button>
              </>
            }
          >
            <Typography variant="body2">
              {t("cancelBody")}
            </Typography>
          </InlineConfirm>
        )}
      </Box>
    </SettingsSection>
  );
}
