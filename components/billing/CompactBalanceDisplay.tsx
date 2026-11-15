"use client";

import React, { memo, useEffect, useMemo, useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import CircularProgress from "@mui/material/CircularProgress";
import Fade from "@mui/material/Fade";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import { SxProps, Theme, useTheme } from "@mui/material/styles";
import { formatCredit } from "@/lib/formatters";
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
  const t = useTranslations("app.billing.compact");
  const locale = useLocale();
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
    () => formatCredit(balanceCents ?? 0, locale),
    [balanceCents, locale]
  );

  // Memoized tooltip content with additional details
  const tooltipContent = useMemo(() => {
    if (error) {
      return t("errorTooltip", { error });
    }
    if (isLoading) {
      return t("loading");
    }
    if (isLowBalance) {
      return t("lowTooltip", { balance: formattedBalance });
    }
    return t("availableTooltip", { balance: formattedBalance });
  }, [error, isLoading, isLowBalance, formattedBalance, t]);

  // Loading state
  if (isLoading) {
    return (
      <Tooltip title={tooltipContent}>
        <Fade in={isLoading} timeout={200}>
          <Box
            role="status"
            aria-live="polite"
            aria-label={t("loadingLabel")}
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
            <AccountBalanceWalletIcon fontSize="small" sx={{ color: "text.secondary" }} aria-hidden="true" />
            <CircularProgress size={14} thickness={4} aria-label={t("loadingShort")} />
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
            aria-label={t("errorLabel", { error })}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              maxWidth: 120,
              transition: theme.transitions.create(
                ["opacity", "background-color"],
                {
                  duration: theme.transitions.duration.short,
                }
              ),
              ...sx,
            }}
          >
            <ErrorOutlineIcon fontSize="small" sx={{ color: "error.main" }} aria-hidden="true" />
            <Typography
              variant="body2"
              sx={{
                fontWeight: 500,
                color: "error.text",
              }}
            >
              {t("errorShort")}
            </Typography>
            <IconButton
              size="small"
              onClick={handleRefresh}
              onKeyDown={handleRefreshKeyDown}
              aria-label={t("retry")}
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
              <RefreshIcon fontSize="inherit" aria-hidden="true" />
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
          aria-label={isLowBalance ? t("accountLabelLow", { balance: formattedBalance }) : t("accountLabel", { balance: formattedBalance })}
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
                fontSize="small"
                sx={{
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
            fontSize="small"
            sx={{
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
              fontFamily: theme.tokens.font.mono,
              fontWeight: 600,
              color: isLowBalance ? "warning.text" : "text.primary",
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
              aria-label={t("refresh")}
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
              <RefreshIcon fontSize="inherit" aria-hidden="true" />
            </IconButton>
          )}
        </Box>
      </Fade>
    </Tooltip>
  );
});

CompactBalanceDisplay.displayName = "CompactBalanceDisplay";

export default CompactBalanceDisplay;
