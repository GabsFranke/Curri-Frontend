"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import CircularProgress from "@mui/material/CircularProgress";
import Chip from "@mui/material/Chip";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import { SxProps, Theme } from "@mui/material/styles";
import type {
  Subscription,
  SubscriptionTierConfig,
} from "@/types/billing.types";
import { formatCurrency, formatShortDate } from "@/lib/formatters";

interface BalanceDisplayProps {
  /**
   * Balance in cents (pass null if loading)
   */
  balanceCents: number | null;
  /**
   * Current subscription (optional)
   */
  subscription?: Subscription | null;
  /**
   * Tier configuration (optional)
   */
  tierConfig?: SubscriptionTierConfig | null;
  /**
   * Whether data is loading
   */
  isLoading?: boolean;
  /**
   * Error message if any
   */
  error?: string | null;
  /**
   * Callback to refresh balance
   */
  onRefresh?: () => void;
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
  // Debug: Log the actual balance value
  console.log('[BalanceDisplay] Formatting balance:', balanceCents, 'cents =', balanceCents / 100, 'dollars');
  return formatCurrency(balanceCents);
};

const BalanceDisplay: React.FC<BalanceDisplayProps> = ({
  balanceCents,
  subscription,
  tierConfig,
  isLoading = false,
  error = null,
  onRefresh,
  showRefresh = true,
  showLowBalanceIndicator = true,
  lowBalanceThresholdCents = 500,
  variant = "default",
  showSubscriptionContext = true,
  sx,
}) => {
  const handleRefresh = () => {
    onRefresh?.();
  };

  const isLowBalance =
    showLowBalanceIndicator &&
    balanceCents !== null &&
    balanceCents < lowBalanceThresholdCents;

  // Calculate next credit addition info
  const hasActiveSubscription =
    subscription && ["ACTIVE", "TRIALING"].includes(subscription.status);
  const nextCreditDate = hasActiveSubscription
    ? formatShortDate(subscription.current_period_end)
    : null;
  const nextCreditAmount = tierConfig
    ? formatCurrency(tierConfig.monthlyCreditsCents)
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
        gap: 2,
        ...sx,
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box sx={{ flex: 1 }}>
          {isLoading ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <CircularProgress size={20} />
              <Typography variant="body2" color="text.secondary">
                Loading balance...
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
              Error loading balance
            </Typography>
          ) : (
            <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
              <Typography
                variant="h3"
                sx={{
                  fontWeight: 700,
                  color: isLowBalance ? "warning.main" : "primary.main",
                }}
              >
                {formatBalance(balanceCents)}
              </Typography>
              {isLowBalance && (
                <Tooltip title="Low balance - consider adding funds">
                  <WarningAmberIcon
                    sx={{
                      fontSize: 24,
                      color: "warning.main",
                    }}
                  />
                </Tooltip>
              )}
            </Box>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Available credits
          </Typography>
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
            gap: 1.5,
            p: 1.5,
            borderRadius: 1,
            bgcolor: "action.hover",
          }}
        >
          <CardMembershipIcon
            sx={{
              fontSize: 20,
              color: "primary.main",
            }}
          />
          <Box sx={{ flex: 1 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
            >
              Next credit addition
            </Typography>
            <Typography variant="body2" fontWeight={600}>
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
    </Box>
  );
};

export default BalanceDisplay;
