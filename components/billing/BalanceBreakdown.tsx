"use client";

import React from "react";
import {
  Box,
  Typography,
  Paper,
  Tooltip,
  IconButton,
} from "@mui/material";
import {
  AccountBalanceWallet as WalletIcon,
  Refresh as RefreshIcon,
  Info as InfoIcon,
} from "@mui/icons-material";
import { formatCurrency } from "@/lib/formatters";

interface BalanceBreakdownProps {
  /**
   * Total balance in cents
   */
  totalBalanceCents: number;
  /**
   * Subscription balance in cents (cleared on cancellation)
   */
  subscriptionBalanceCents: number;
  /**
   * Purchased balance in cents (never expires)
   */
  purchasedBalanceCents: number;
  /**
   * Whether data is loading
   */
  isLoading?: boolean;
  /**
   * Callback to refresh data
   */
  onRefresh?: () => void;
}

export const BalanceBreakdown: React.FC<BalanceBreakdownProps> = ({
  totalBalanceCents,
  subscriptionBalanceCents,
  purchasedBalanceCents,
  isLoading = false,
  onRefresh,
}) => {
  const hasSubscriptionCredits = subscriptionBalanceCents > 0;
  const hasPurchasedCredits = purchasedBalanceCents > 0;

  return (
    <Paper
      sx={{
        p: 2.5,
        borderRadius: 2,
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      {/* Header */}
      <Box
        display="flex"
        alignItems="center"
        justifyContent="space-between"
        mb={2}
      >
        <Box display="flex" alignItems="center" gap={1}>
          <WalletIcon sx={{ fontSize: 20, color: "primary.main" }} />
          <Typography variant="h6" fontWeight={600}>
            Balance Breakdown
          </Typography>
          <Tooltip title="Your balance consists of subscription credits (cleared on cancellation) and purchased credits (never expire)">
            <InfoIcon sx={{ fontSize: 16, color: "text.secondary" }} />
          </Tooltip>
        </Box>
        {onRefresh && (
          <Tooltip title="Refresh">
            <IconButton
              size="small"
              onClick={onRefresh}
              disabled={isLoading}
              sx={{ "&:hover": { bgcolor: "action.hover" } }}
            >
              <RefreshIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {/* Total Balance */}
      <Box
        sx={{
          p: 2,
          borderRadius: 1.5,
          bgcolor: "primary.main",
          color: "primary.contrastText",
          mb: 2,
        }}
      >
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            textTransform: "uppercase",
            fontSize: "0.7rem",
            letterSpacing: "0.05em",
            opacity: 0.9,
          }}
        >
          Total Balance
        </Typography>
        <Typography
          variant="h3"
          fontWeight={700}
          sx={{ letterSpacing: "-0.02em", mt: 0.5 }}
        >
          {formatCurrency(totalBalanceCents)}
        </Typography>
      </Box>

      {/* Breakdown */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        {/* Subscription Credits */}
        <Box
          sx={{
            p: 1.5,
            borderRadius: 1,
            border: "1px solid",
            borderColor: hasSubscriptionCredits ? "info.main" : "divider",
            bgcolor: hasSubscriptionCredits ? "info.light" : "action.hover",
            opacity: hasSubscriptionCredits ? 1 : 0.6,
          }}
        >
          <Box
            display="flex"
            alignItems="center"
            justifyContent="space-between"
          >
            <Box flex={1}>
              <Typography
                variant="body2"
                fontWeight={600}
                color={hasSubscriptionCredits ? "info.dark" : "text.secondary"}
              >
                Subscription Credits
              </Typography>
              <Typography
                variant="caption"
                color={hasSubscriptionCredits ? "info.dark" : "text.secondary"}
                sx={{ opacity: 0.8 }}
              >
                Cleared on cancellation
              </Typography>
            </Box>
            <Typography
              variant="h6"
              fontWeight={700}
              color={hasSubscriptionCredits ? "info.dark" : "text.secondary"}
            >
              {formatCurrency(subscriptionBalanceCents)}
            </Typography>
          </Box>
        </Box>

        {/* Purchased Credits */}
        <Box
          sx={{
            p: 1.5,
            borderRadius: 1,
            border: "1px solid",
            borderColor: hasPurchasedCredits ? "success.main" : "divider",
            bgcolor: hasPurchasedCredits ? "success.light" : "action.hover",
            opacity: hasPurchasedCredits ? 1 : 0.6,
          }}
        >
          <Box
            display="flex"
            alignItems="center"
            justifyContent="space-between"
          >
            <Box flex={1}>
              <Typography
                variant="body2"
                fontWeight={600}
                color={
                  hasPurchasedCredits ? "success.dark" : "text.secondary"
                }
              >
                Purchased Credits
              </Typography>
              <Typography
                variant="caption"
                color={
                  hasPurchasedCredits ? "success.dark" : "text.secondary"
                }
                sx={{ opacity: 0.8 }}
              >
                Never expires
              </Typography>
            </Box>
            <Typography
              variant="h6"
              fontWeight={700}
              color={hasPurchasedCredits ? "success.dark" : "text.secondary"}
            >
              {formatCurrency(purchasedBalanceCents)}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Paper>
  );
};
