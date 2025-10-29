"use client";

import React, { memo, useEffect, useMemo, useCallback } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import CircularProgress from "@mui/material/CircularProgress";
import Fade from "@mui/material/Fade";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { SxProps, Theme, useTheme } from "@mui/material/styles";
import { formatCurrency } from "@/lib/formatters";
import { useBillingStore } from "@/store/billingStore";

interface CompactBalanceDisplayProps {
  /**
   * Whether to show the refresh button
   * @default false
   */
  showRefresh?: boolean;
  /**
   * Threshold in cents below which to show low balance warning
   * @default 500 ($5.00)
   */
  lowBalanceThresholdCents?: number;
  /**
   * Custom styles
   */
  sx?: SxProps<Theme>;
}

/**
 * Ultra-compact balance display component designed for header placement.
 * Shows balance in USD format with warning indicator for low balance.
 * Includes loading and error states with retry option.
 * Automatically fetches balance data from the billing store.
 */
const CompactBalanceDisplay: React.FC<CompactBalanceDisplayProps> = memo(({
  showRefresh = false,
  lowBalanceThresholdCents = 500,
  sx,
}) => {
  const theme = useTheme();
  const { balanceCents, isLoading, error, fetchBalance } = useBillingStore();

  // Fetch balance on mount
  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  // Memoized refresh handler
  const handleRefresh = useCallback(() => {
    fetchBalance();
  }, [fetchBalance]);

  // Memoized keyboard handler for refresh
  const handleRefreshKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleRefresh();
    }
  }, [handleRefresh]);

  // Memoized low balance check
  const isLowBalance = useMemo(
    () => balanceCents !== null && balanceCents < lowBalanceThresholdCents,
    [balanceCents, lowBalanceThresholdCents]
  );

  // Memoized formatted balance
  const formattedBalance = useMemo(
    () => balanceCents !== null ? formatCurrency(balanceCents) : "$0.00",
    [balanceCents]
  );

  // Memoized tooltip content with additional details
  const tooltipContent = useMemo(() => {
    if (error) {
      return `Error: ${error}. Click to retry.`;
    }
    if (isLoading) {
      return "Loading balance...";
    }
    if (isLowBalance) {
      return `Low balance: ${formattedBalance}. Consider adding funds.`;
    }
    return `Available credits: ${formattedBalance}`;
  }, [error, isLoading, isLowBalance, formattedBalance]);

  // Loading state
  if (isLoading) {
    return (
      <Tooltip title={tooltipContent}>
        <Fade in={isLoading} timeout={200}>
          <Box
            role="status"
            aria-live="polite"
            aria-label="Loading balance"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.75,
              maxWidth: 120,
              transition: theme.transitions.create(["opacity"], {
                duration: theme.transitions.duration.short,
              }),
              ...sx,
            }}
          >
            <AccountBalanceWalletIcon
              sx={{
                fontSize: 18,
                color: "text.secondary",
              }}
              aria-hidden="true"
            />
            <CircularProgress size={14} thickness={4} aria-label="Loading" />
          </Box>
        </Fade>
      </Tooltip>
    );
  }

  // Error state with retry
  if (error) {
    return (
      <Tooltip title={tooltipContent}>
        <Fade in={!!error} timeout={200}>
          <Box
            role="alert"
            aria-live="assertive"
            aria-label={`Balance error: ${error}`}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              maxWidth: 120,
              cursor: "pointer",
              transition: theme.transitions.create(
                ["opacity", "background-color"],
                {
                  duration: theme.transitions.duration.short,
                }
              ),
              "&:hover": {
                backgroundColor: theme.palette.action.hover,
              },
              ...sx,
            }}
            onClick={handleRefresh}
            onKeyDown={handleRefreshKeyDown}
            tabIndex={0}
          >
            <ErrorOutlineIcon
              sx={{
                fontSize: 18,
                color: "error.main",
              }}
              aria-hidden="true"
            />
            <Typography
              variant="body2"
              sx={{
                fontWeight: 500,
                color: "error.main",
                fontSize: "0.875rem",
              }}
            >
              Error
            </Typography>
            <IconButton
              size="small"
              onClick={handleRefresh}
              onKeyDown={handleRefreshKeyDown}
              aria-label="Retry loading balance"
              sx={{
                p: 0.25,
                ml: -0.25,
                transition: theme.transitions.create(["transform"], {
                  duration: theme.transitions.duration.shorter,
                }),
                "&:hover": {
                  transform: "rotate(180deg)",
                },
                "&:focus-visible": {
                  outline: `2px solid ${theme.palette.error.main}`,
                  outlineOffset: 2,
                },
              }}
            >
              <RefreshIcon sx={{ fontSize: 16 }} aria-hidden="true" />
            </IconButton>
          </Box>
        </Fade>
      </Tooltip>
    );
  }

  // Normal display
  return (
    <Tooltip title={tooltipContent}>
      <Fade in={!isLoading && !error} timeout={300}>
        <Box
          role="status"
          aria-live="polite"
          aria-label={`Account balance: ${formattedBalance}${isLowBalance ? " - Low balance warning" : ""}`}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            maxWidth: 120,
            transition: theme.transitions.create(["opacity", "color"], {
              duration: theme.transitions.duration.short,
            }),
            ...sx,
          }}
        >
          {isLowBalance && (
            <Fade in={isLowBalance} timeout={200}>
              <WarningAmberIcon
                sx={{
                  fontSize: 18,
                  color: "warning.main",
                  animation: "pulse 2s ease-in-out infinite",
                  "@keyframes pulse": {
                    "0%, 100%": { opacity: 1 },
                    "50%": { opacity: 0.6 },
                  },
                }}
                aria-hidden="true"
              />
            </Fade>
          )}
          <AccountBalanceWalletIcon
            sx={{
              fontSize: 18,
              color: isLowBalance ? "warning.main" : "text.secondary",
              transition: theme.transitions.create(["color"], {
                duration: theme.transitions.duration.short,
              }),
            }}
            aria-hidden="true"
          />
          <Typography
            variant="body2"
            sx={{
              fontWeight: 600,
              color: isLowBalance ? "warning.main" : "text.primary",
              fontSize: "0.875rem",
              whiteSpace: "nowrap",
              transition: theme.transitions.create(["color"], {
                duration: theme.transitions.duration.short,
              }),
            }}
          >
            {formattedBalance}
          </Typography>
          {showRefresh && (
            <IconButton
              size="small"
              onClick={handleRefresh}
              onKeyDown={handleRefreshKeyDown}
              disabled={isLoading}
              aria-label="Refresh balance"
              sx={{
                p: 0.25,
                transition: theme.transitions.create(["transform"], {
                  duration: theme.transitions.duration.shorter,
                }),
                "&:hover": {
                  transform: "rotate(180deg)",
                },
                "&:focus-visible": {
                  outline: `2px solid ${theme.palette.primary.main}`,
                  outlineOffset: 2,
                },
              }}
            >
              <RefreshIcon sx={{ fontSize: 16 }} aria-hidden="true" />
            </IconButton>
          )}
        </Box>
      </Fade>
    </Tooltip>
  );
});

CompactBalanceDisplay.displayName = "CompactBalanceDisplay";

export default CompactBalanceDisplay;
