"use client";

import React, { useEffect } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import CircularProgress from "@mui/material/CircularProgress";
import Chip from "@mui/material/Chip";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import { useBillingStore } from "@/store/billingStore";
import { SxProps, Theme } from "@mui/material/styles";
import { format } from "date-fns";

interface BalanceDisplayProps {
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
 * Formats balance in cents to USD currency string
 * @param balanceCents - Balance in cents
 * @returns Formatted USD string (e.g., "$10.50")
 */
const formatBalance = (balanceCents: number | null): string => {
  if (balanceCents === null) {
    return "$0.00";
  }
  const dollars = balanceCents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(dollars);
};

const BalanceDisplay: React.FC<BalanceDisplayProps> = ({
  showRefresh = true,
  showLowBalanceIndicator = true,
  lowBalanceThresholdCents = 500,
  variant = "default",
  showSubscriptionContext = true,
  sx,
}) => {
  const {
    balanceCents,
    isLoading,
    error,
    fetchBalance,
    subscription,
    tierConfig,
    fetchSubscription,
  } = useBillingStore();

  // Fetch balance and subscription on mount
  useEffect(() => {
    fetchBalance();
    if (showSubscriptionContext) {
      fetchSubscription();
    }
  }, [fetchBalance, fetchSubscription, showSubscriptionContext]);

  const handleRefresh = () => {
    fetchBalance();
  };

  const isLowBalance =
    showLowBalanceIndicator &&
    balanceCents !== null &&
    balanceCents < lowBalanceThresholdCents;

  // Calculate next credit addition info
  const hasActiveSubscription =
    subscription && ["ACTIVE", "TRIALING"].includes(subscription.status);
  const nextCreditDate = hasActiveSubscription
    ? format(new Date(subscription.current_period_end), "MMM d, yyyy")
    : null;
  const nextCreditAmount = tierConfig
    ? formatBalance(tierConfig.monthlyCreditsCents)
    : null;

  if (variant === "compact") {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          ...sx,
        }}
      >
        {isLoading ? (
          <CircularProgress size={16} />
        ) : (
          <>
            {isLowBalance && (
              <Tooltip title="Low balance">
                <WarningAmberIcon
                  sx={{
                    fontSize: 16,
                    color: "warning.main",
                  }}
                />
              </Tooltip>
            )}
            <Typography
              variant="body2"
              sx={{
                fontWeight: 500,
                color: isLowBalance ? "warning.main" : "text.primary",
              }}
            >
              {formatBalance(balanceCents)}
            </Typography>
            {showRefresh && (
              <IconButton
                size="small"
                onClick={handleRefresh}
                disabled={isLoading}
                sx={{ p: 0.25 }}
              >
                <RefreshIcon sx={{ fontSize: 16 }} />
              </IconButton>
            )}
          </>
        )}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1,
        p: 1,
        borderRadius: 1,
        bgcolor: isLowBalance ? "warning.light" : "background.paper",
        border: 1,
        borderColor: isLowBalance ? "warning.main" : "divider",
        ...sx,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Box sx={{ flex: 1 }}>
          <Typography
            variant="caption"
            sx={{
              color: "text.secondary",
              display: "block",
              lineHeight: 1.2,
            }}
          >
            Balance
          </Typography>
          {isLoading ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 0.5 }}>
              <CircularProgress size={16} />
              <Typography variant="body2" color="text.secondary">
                Loading...
              </Typography>
            </Box>
          ) : error ? (
            <Typography
              variant="body2"
              sx={{
                color: "error.main",
                fontWeight: 500,
              }}
            >
              Error loading
            </Typography>
          ) : (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              {isLowBalance && (
                <Tooltip title="Low balance - consider adding funds">
                  <WarningAmberIcon
                    sx={{
                      fontSize: 18,
                      color: "warning.main",
                    }}
                  />
                </Tooltip>
              )}
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 600,
                  color: isLowBalance ? "warning.dark" : "text.primary",
                }}
              >
                {formatBalance(balanceCents)}
              </Typography>
            </Box>
          )}
        </Box>
        {showRefresh && (
          <Tooltip title="Refresh balance">
            <IconButton
              size="small"
              onClick={handleRefresh}
              disabled={isLoading}
              sx={{
                bgcolor: "action.hover",
                "&:hover": {
                  bgcolor: "action.selected",
                },
              }}
            >
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {/* Subscription Context */}
      {showSubscriptionContext && hasActiveSubscription && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            pt: 1,
            borderTop: 1,
            borderColor: "divider",
          }}
        >
          <CardMembershipIcon
            sx={{
              fontSize: 16,
              color: "primary.main",
            }}
          />
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" color="text.secondary" display="block">
              Next credit addition
            </Typography>
            <Typography variant="body2" fontWeight={500}>
              {nextCreditAmount} on {nextCreditDate}
            </Typography>
          </Box>
          <Chip
            label={subscription.tier}
            size="small"
            color="primary"
            variant="outlined"
          />
        </Box>
      )}

      {showSubscriptionContext && !hasActiveSubscription && subscription === null && (
        <Box
          sx={{
            pt: 1,
            borderTop: 1,
            borderColor: "divider",
          }}
        >
          <Typography variant="caption" color="text.secondary">
            No active subscription - Purchase credits as needed
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default BalanceDisplay;
