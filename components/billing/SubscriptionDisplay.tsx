"use client";

import React, { useState } from "react";
import {
  Box,
  Typography,
  Chip,
  CircularProgress,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Tooltip,
  Paper,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  Cancel as CancelIcon,
  Refresh as RefreshIcon,
  Settings as SettingsIcon,
  AccountBalanceWallet as WalletIcon,
  WarningAmber as WarningIcon,
} from "@mui/icons-material";
import type {
  Subscription,
  SubscriptionTierConfig,
  SubscriptionStatus,
} from "@/types/billing.types";
import { formatCurrency, formatShortDate } from "@/lib/formatters";
import { useBillingStore } from "@/store/billingStore";
import { useBillingActions } from "@/hooks/useBillingActions";
import { useSnackbar } from "@/hooks/useSnackbar";
import logger from "@/lib/logger";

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
   * Balance in cents
   */
  balanceCents: number | null;
  /**
   * Subscription balance in cents
   */
  subscriptionBalanceCents: number | null;
  /**
   * Purchased balance in cents
   */
  purchasedBalanceCents: number | null;
  /**
   * Whether data is loading
   */
  isLoading?: boolean;
  /**
   * Error message if any
   */
  error?: string | null;
  /**
   * Callback to refresh data
   */
  onRefresh?: () => void;
  /**
   * Low balance threshold in cents
   * @default 500 ($5.00)
   */
  lowBalanceThresholdCents?: number;
}

export const SubscriptionDisplay: React.FC<SubscriptionDisplayProps> = ({
  subscription,
  tierConfig,
  balanceCents,
  subscriptionBalanceCents,
  purchasedBalanceCents,
  isLoading = false,
  error = null,
  onRefresh,
  lowBalanceThresholdCents = 500,
}) => {
  const theme = useTheme();
  const { fetchSubscription } = useBillingStore();
  const {
    cancelSubscription,
    reactivateSubscription,
    getManagementUrl,
    isLoading: isActionLoading,
  } = useBillingActions();
  const { showSnackbar } = useSnackbar();

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  const handleCancel = async () => {
    try {
      await cancelSubscription();
      setCancelDialogOpen(false);
      await fetchSubscription();
      showSnackbar(
        "Subscription will be canceled at the end of your billing period",
        "success"
      );
    } catch (err) {
      setCancelDialogOpen(false);
      const errorMessage =
        err instanceof Error ? err.message : "Failed to cancel subscription";
      showSnackbar(errorMessage, "error");
      logger.error("[SubscriptionDisplay] Cancel failed:", err);
    }
  };

  const handleReactivate = async () => {
    try {
      await reactivateSubscription();
      await fetchSubscription();
      showSnackbar("Subscription reactivated successfully", "success");
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to reactivate subscription";
      showSnackbar(errorMessage, "error");
      logger.error("[SubscriptionDisplay] Reactivate failed:", err);
    }
  };

  const handleManagePayment = async () => {
    try {
      await getManagementUrl();
      // getManagementUrl opens the URL in a new tab automatically
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to get management URL";
      showSnackbar(errorMessage, "error");
      logger.error("[SubscriptionDisplay] Manage payment failed:", err);
    }
  };

  const canCancel =
    subscription &&
    !subscription.cancel_at_period_end &&
    subscription.status === "ACTIVE";
  const canReactivate = subscription && subscription.cancel_at_period_end;

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" py={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Paper
        sx={{
          p: 3,
          borderRadius: 2,
          border: "1px solid",
          borderColor: "error.main",
          bgcolor: "error.light",
        }}
      >
        <Box display="flex" alignItems="center" gap={1.5}>
          <WarningIcon sx={{ color: "error.main" }} />
          <Typography color="error.dark" fontWeight={500}>
            {error}
          </Typography>
        </Box>
      </Paper>
    );
  }

  // No active subscription - show FREE tier
  if (!subscription) {
    const isLowBalance =
      balanceCents !== null && balanceCents < lowBalanceThresholdCents;
    const formattedBalance =
      balanceCents !== null ? formatCurrency(balanceCents) : "$0.00";

    return (
      <Box
        sx={{
          background: `linear-gradient(135deg, ${theme.palette.primary.main}0D 0%, ${theme.palette.secondary.main}0D 100%)`,
          borderRadius: 2,
          border: "2px solid",
          borderColor: "divider",
          overflow: "hidden",
        }}
      >
        {/* Header Section with Balance */}
        <Box
          sx={{
            p: 1.5,
            borderBottom: "1px solid",
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          <Box
            display="flex"
            alignItems="flex-start"
            justifyContent="space-between"
            gap={2}
          >
            {/* Left: Plan Info */}
            <Box flex={1}>
              <Typography
                variant="overline"
                sx={{
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  opacity: 0.8,
                  color: "text.secondary",
                }}
              >
                Current Plan
              </Typography>
              <Typography
                variant="h4"
                fontWeight={700}
                sx={{ letterSpacing: "-0.02em", mt: 0.5 }}
              >
                Free Plan
              </Typography>
              <Chip
                label="Free"
                color="default"
                size="small"
                sx={{
                  fontWeight: 600,
                  fontSize: "0.75rem",
                  height: 24,
                  mt: 1,
                }}
              />
            </Box>

            {/* Right: Balance with Breakdown */}
            <Box
              sx={{
                p: 2,
                borderRadius: 1.5,
                bgcolor: "action.hover",
                minWidth: 200,
              }}
            >
              <Box
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                gap={0.5}
                mb={0.5}
              >
                <Box display="flex" alignItems="center" gap={0.5}>
                  <WalletIcon sx={{ fontSize: 16, color: "text.secondary" }} />
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      fontWeight: 600,
                      textTransform: "uppercase",
                      fontSize: "0.7rem",
                      letterSpacing: "0.05em",
                    }}
                  >
                    Balance
                  </Typography>
                </Box>
                {onRefresh && (
                  <Tooltip title="Refresh">
                    <IconButton
                      size="small"
                      onClick={onRefresh}
                      disabled={isLoading}
                      sx={{
                        p: 0.5,
                        ml: 0.5,
                        "&:hover": { bgcolor: "action.selected" },
                      }}
                    >
                      <RefreshIcon sx={{ fontSize: 14 }} />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
              <Box
                display="flex"
                alignItems="center"
                justifyContent="flex-end"
                gap={0.5}
                mb={1}
              >
                <Typography
                  variant="h4"
                  fontWeight={700}
                  sx={{ letterSpacing: "-0.02em" }}
                >
                  {formattedBalance}
                </Typography>
                {isLowBalance && (
                  <Tooltip title="Low balance">
                    <WarningIcon sx={{ fontSize: 20, color: "warning.main" }} />
                  </Tooltip>
                )}
              </Box>
              {/* Breakdown */}
              {subscriptionBalanceCents !== null &&
                purchasedBalanceCents !== null && (
                  <Box sx={{ mt: 1, pt: 1, borderTop: "1px solid", borderColor: "divider" }}>
                    <Box display="flex" justifyContent="space-between" mb={0.5}>
                      <Typography variant="caption" color="text.secondary">
                        Subscription
                      </Typography>
                      <Typography variant="caption" fontWeight={600}>
                        {formatCurrency(subscriptionBalanceCents)}
                      </Typography>
                    </Box>
                    <Box display="flex" justifyContent="space-between">
                      <Typography variant="caption" color="text.secondary">
                        Purchased
                      </Typography>
                      <Typography variant="caption" fontWeight={600}>
                        {formatCurrency(purchasedBalanceCents)}
                      </Typography>
                    </Box>
                  </Box>
                )}
            </Box>
          </Box>
        </Box>

        {/* Content Section */}
        <Box sx={{ p: 2 }}>
          <Typography variant="body2" color="text.secondary">
            {tierConfig?.description || "Purchase credits or subscribe to unlock premium features"}
          </Typography>
        </Box>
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

  const statusColor = getStatusColor(subscription.status);
  const isActive = subscription.status === "ACTIVE";
  const isLowBalance =
    balanceCents !== null && balanceCents < lowBalanceThresholdCents;
  const formattedBalance =
    balanceCents !== null ? formatCurrency(balanceCents) : "$0.00";

  return (
    <Box>
      {/* Premium Card Design */}
      <Box
        sx={{
          background: isActive
            ? `linear-gradient(135deg, ${theme.palette.primary.main}14 0%, ${theme.palette.secondary.main}14 100%)`
            : "transparent",
          borderRadius: 2,
          border: "2px solid",
          borderColor: isActive ? "primary.main" : "divider",
          overflow: "hidden",
        }}
      >
        {/* Header Section with Balance */}
        <Box
          sx={{
            p: 1.5,
            borderBottom: "1px solid",
            borderColor: "divider",
            bgcolor: isActive ? "primary.main" : "background.paper",
            color: isActive ? "primary.contrastText" : "text.primary",
          }}
        >
          <Box
            display="flex"
            alignItems="flex-start"
            justifyContent="space-between"
            gap={2}
          >
            {/* Left: Plan Info */}
            <Box flex={1}>
              <Typography
                variant="overline"
                sx={{
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  opacity: 0.8,
                }}
              >
                Current Plan
              </Typography>
              <Typography
                variant="h4"
                fontWeight={700}
                sx={{ letterSpacing: "-0.02em", mt: 0.5 }}
              >
                {subscription.tier}
              </Typography>
              <Chip
                label={getStatusLabel(subscription.status)}
                color={statusColor}
                size="small"
                sx={{
                  fontWeight: 600,
                  fontSize: "0.75rem",
                  height: 24,
                  mt: 1,
                }}
              />
            </Box>

            {/* Right: Balance with Breakdown */}
            <Box
              sx={{
                p: 2,
                borderRadius: 1.5,
                bgcolor: isActive
                  ? theme.palette.action.selected
                  : "action.hover",
                backdropFilter: "blur(10px)",
                minWidth: 200,
                height: "100%",
              }}
            >
              <Box
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                gap={0.5}
                mb={0.5}
              >
                <Box display="flex" alignItems="center" gap={0.5}>
                  <WalletIcon sx={{ fontSize: 16, opacity: 0.7 }} />
                  <Typography
                    variant="caption"
                    sx={{
                      fontWeight: 600,
                      textTransform: "uppercase",
                      fontSize: "0.7rem",
                      letterSpacing: "0.05em",
                      opacity: 0.8,
                    }}
                  >
                    Balance
                  </Typography>
                </Box>
                {onRefresh && (
                  <Tooltip title="Refresh">
                    <IconButton
                      size="small"
                      onClick={onRefresh}
                      disabled={isLoading}
                      sx={{
                        p: 0.5,
                        ml: 0.5,
                        color: "inherit",
                        opacity: 0.7,
                        "&:hover": { opacity: 1 },
                      }}
                    >
                      <RefreshIcon
                        sx={{ fontSize: 14, mr: "auto", ml: "auto" }}
                      />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
              <Box
                display="flex"
                alignItems="center"
                justifyContent="flex-end"
                gap={0.5}
                mb={1}
              >
                <Typography
                  variant="h4"
                  fontWeight={700}
                  sx={{ letterSpacing: "-0.02em" }}
                >
                  {formattedBalance}
                </Typography>
                {isLowBalance && (
                  <Tooltip title="Low balance">
                    <WarningIcon sx={{ fontSize: 20, color: "warning.main" }} />
                  </Tooltip>
                )}
              </Box>
              {/* Breakdown */}
              {subscriptionBalanceCents !== null &&
                purchasedBalanceCents !== null && (
                  <Box sx={{ mt: 1, pt: 1, borderTop: "1px solid", borderColor: "divider", opacity: 0.9 }}>
                    <Box display="flex" justifyContent="space-between" mb={0.5}>
                      <Typography variant="caption" sx={{ opacity: 0.8 }}>
                        Subscription
                      </Typography>
                      <Typography variant="caption" fontWeight={600}>
                        {formatCurrency(subscriptionBalanceCents)}
                      </Typography>
                    </Box>
                    <Box display="flex" justifyContent="space-between">
                      <Typography variant="caption" sx={{ opacity: 0.8 }}>
                        Purchased
                      </Typography>
                      <Typography variant="caption" fontWeight={600}>
                        {formatCurrency(purchasedBalanceCents)}
                      </Typography>
                    </Box>
                  </Box>
                )}
            </Box>
          </Box>
        </Box>

        {/* Content Section */}
        <Box sx={{ p: 2 }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
              gap: 2,
              mb: 2,
            }}
          >
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  fontWeight: 600,
                  textTransform: "uppercase",
                  fontSize: "0.7rem",
                  letterSpacing: "0.05em",
                }}
              >
                Monthly Credits
              </Typography>
              <Typography
                variant="h5"
                fontWeight={700}
                sx={{ mt: 0.5, color: "success.main" }}
              >
                {monthlyCreditAmount}
              </Typography>
            </Box>

            {subscription.status === "ACTIVE" && (
              <Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    fontWeight: 600,
                    textTransform: "uppercase",
                    fontSize: "0.7rem",
                    letterSpacing: "0.05em",
                  }}
                >
                  {subscription.cancel_at_period_end
                    ? "Ends On"
                    : "Next Billing"}
                </Typography>
                <Typography
                  variant="h5"
                  fontWeight={700}
                  sx={{
                    mt: 0.5,
                    color: subscription.cancel_at_period_end
                      ? "warning.main"
                      : "inherit",
                  }}
                >
                  {nextBillingDate}
                </Typography>
              </Box>
            )}

            {subscription.trial_ends_at && (
              <Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    fontWeight: 600,
                    textTransform: "uppercase",
                    fontSize: "0.7rem",
                    letterSpacing: "0.05em",
                  }}
                >
                  Trial Ends
                </Typography>
                <Typography
                  variant="h5"
                  fontWeight={700}
                  sx={{ mt: 0.5, color: "info.main" }}
                >
                  {formatShortDate(subscription.trial_ends_at)}
                </Typography>
              </Box>
            )}
          </Box>

          {/* Management Actions - Integrated Design */}
          {(canCancel || canReactivate || subscription.status === "ACTIVE") && (
            <Box
              sx={{
                display: "flex",
                gap: 1,
                pt: 2,
                borderTop: "1px solid",
                borderColor: "divider",
                flexWrap: "wrap",
              }}
            >
              {subscription.status === "ACTIVE" && (
                <Box
                  onClick={handleManagePayment}
                  sx={{
                    flex: 1,
                    minWidth: 140,
                    p: 1.5,
                    borderRadius: 1.5,
                    border: "1px solid",
                    borderColor: "divider",
                    bgcolor: "background.paper",
                    cursor: isActionLoading ? "default" : "pointer",
                    transition: "all 0.2s",
                    opacity: isActionLoading ? 0.6 : 1,
                    "&:hover": isActionLoading
                      ? {}
                      : {
                          borderColor: "primary.main",
                          bgcolor: "action.hover",
                          transform: "translateY(-2px)",
                          boxShadow: 1,
                        },
                  }}
                >
                  <Box display="flex" alignItems="center" gap={1}>
                    <SettingsIcon
                      sx={{ fontSize: 18, color: "text.secondary" }}
                    />
                    <Typography variant="body2" fontWeight={600}>
                      Payment Method
                    </Typography>
                  </Box>
                </Box>
              )}

              {canReactivate && (
                <Box
                  onClick={isActionLoading ? undefined : handleReactivate}
                  sx={{
                    flex: 1,
                    minWidth: 140,
                    p: 1.5,
                    borderRadius: 1.5,
                    border: "1px solid",
                    borderColor: "success.main",
                    bgcolor: "background.paper",
                    cursor: isActionLoading ? "default" : "pointer",
                    transition: "all 0.2s",
                    opacity: isActionLoading ? 0.6 : 1,
                    "&:hover": isActionLoading
                      ? {}
                      : {
                          borderColor: "success.dark",
                          bgcolor: "action.hover",
                          transform: "translateY(-2px)",
                          boxShadow: 1,
                        },
                  }}
                >
                  <Box display="flex" alignItems="center" gap={1}>
                    {isActionLoading ? (
                      <CircularProgress size={18} sx={{ color: "success.main" }} />
                    ) : (
                      <RefreshIcon
                        sx={{ fontSize: 18, color: "success.main" }}
                      />
                    )}
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      color="success.main"
                    >
                      Reactivate Plan
                    </Typography>
                  </Box>
                </Box>
              )}

              {canCancel && (
                <Box
                  onClick={() => setCancelDialogOpen(true)}
                  sx={{
                    flex: 1,
                    minWidth: 140,
                    p: 1.5,
                    borderRadius: 1.5,
                    border: "1px solid",
                    borderColor: "error.light",
                    bgcolor: "background.paper",
                    cursor: isActionLoading ? "default" : "pointer",
                    transition: "all 0.2s",
                    opacity: isActionLoading ? 0.6 : 1,
                    "&:hover": isActionLoading
                      ? {}
                      : {
                          borderColor: "error.main",
                          bgcolor: "action.hover",
                          transform: "translateY(-2px)",
                          boxShadow: 1,
                        },
                  }}
                >
                  <Box display="flex" alignItems="center" gap={1}>
                    <CancelIcon sx={{ fontSize: 18, color: "error.main" }} />
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      color="error.main"
                    >
                      Cancel Plan
                    </Typography>
                  </Box>
                </Box>
              )}
            </Box>
          )}
        </Box>
      </Box>

      {/* Cancel Confirmation Dialog */}
      <Dialog
        open={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Cancel Subscription</DialogTitle>
        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Typography>
              Are you sure you want to cancel your subscription? You will
              continue to have access until the end of your current billing
              period, and you will retain your remaining balance.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setCancelDialogOpen(false)}
            disabled={isActionLoading}
          >
            Keep Subscription
          </Button>
          <Button
            onClick={handleCancel}
            color="error"
            disabled={isActionLoading}
          >
            {isActionLoading ? (
              <CircularProgress size={24} />
            ) : (
              "Cancel Subscription"
            )}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
