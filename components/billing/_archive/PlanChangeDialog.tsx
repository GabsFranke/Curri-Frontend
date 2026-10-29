"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  CircularProgress,
  Alert,
  Divider,
  Chip,
} from "@mui/material";
import {
  TrendingUp as UpgradeIcon,
  TrendingDown as DowngradeIcon,
  SwapHoriz,
} from "@mui/icons-material";
import type {
  Subscription,
  SubscriptionTier,
  SubscriptionTierConfig,
} from "@/types/billing.types";
import { formatCurrency } from "@/lib/formatters";

interface PlanChangeDialogProps {
  /**
   * Whether dialog is open
   */
  open: boolean;
  /**
   * Callback to close dialog
   */
  onClose: () => void;
  /**
   * Current subscription
   */
  currentSubscription: Subscription;
  /**
   * Current tier config
   */
  currentTierConfig: SubscriptionTierConfig;
  /**
   * New tier to change to
   */
  newTier: SubscriptionTier;
  /**
   * New tier config
   */
  newTierConfig: SubscriptionTierConfig;
  /**
   * Callback to confirm plan change
   */
  onConfirm: (newTier: SubscriptionTier) => Promise<void>;
  /**
   * Whether action is loading
   */
  isLoading?: boolean;
}

export const PlanChangeDialog: React.FC<PlanChangeDialogProps> = ({
  open,
  onClose,
  currentSubscription,
  currentTierConfig,
  newTier,
  newTierConfig,
  onConfirm,
  isLoading = false,
}) => {
  const [error, setError] = useState<string | null>(null);

  const tierOrder: SubscriptionTier[] = [
    "FREE",
    "BASIC",
    "STANDARD",
    "PREMIUM",
    "PRO",
  ];

  const currentTierIndex = tierOrder.indexOf(currentSubscription.tier);
  const newTierIndex = tierOrder.indexOf(newTier);
  const isUpgrade = newTierIndex > currentTierIndex;
  const isDowngrade = newTierIndex < currentTierIndex;

  const handleConfirm = async () => {
    try {
      setError(null);
      await onConfirm(newTier);
      onClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to change plan";
      setError(errorMessage);
    }
  };

  const changeType = isUpgrade ? "Upgrade" : isDowngrade ? "Downgrade" : "Change";
  const IconComponent = isUpgrade
    ? UpgradeIcon
    : isDowngrade
    ? DowngradeIcon
    : SwapHoriz;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1.5}>
          <IconComponent
            sx={{
              fontSize: 28,
              color: isUpgrade
                ? "success.main"
                : isDowngrade
                ? "warning.main"
                : "primary.main",
            }}
          />
          <Typography variant="h6" fontWeight={600}>
            {changeType} Plan
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
          {error && (
            <Alert severity="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {/* Current Plan */}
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
              Current Plan
            </Typography>
            <Box
              sx={{
                mt: 1,
                p: 2,
                borderRadius: 1.5,
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "action.hover",
              }}
            >
              <Box
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                mb={1}
              >
                <Typography variant="h6" fontWeight={700}>
                  {currentSubscription.tier}
                </Typography>
                <Chip label="Current" size="small" color="default" />
              </Box>
              <Typography variant="body2" color="text.secondary" mb={1.5}>
                {currentTierConfig.description}
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                Monthly Credits:{" "}
                {formatCurrency(currentTierConfig.monthlyCreditsCents)}
              </Typography>
            </Box>
          </Box>

          <Divider>
            <Chip
              label={changeType}
              size="small"
              color={
                isUpgrade ? "success" : isDowngrade ? "warning" : "primary"
              }
            />
          </Divider>

          {/* New Plan */}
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
              New Plan
            </Typography>
            <Box
              sx={{
                mt: 1,
                p: 2,
                borderRadius: 1.5,
                border: "2px solid",
                borderColor: isUpgrade
                  ? "success.main"
                  : isDowngrade
                  ? "warning.main"
                  : "primary.main",
                bgcolor: isUpgrade
                  ? "success.light"
                  : isDowngrade
                  ? "warning.light"
                  : "primary.light",
              }}
            >
              <Box
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                mb={1}
              >
                <Typography variant="h6" fontWeight={700}>
                  {newTier}
                </Typography>
                <Chip
                  label="New"
                  size="small"
                  color={
                    isUpgrade ? "success" : isDowngrade ? "warning" : "primary"
                  }
                />
              </Box>
              <Typography variant="body2" color="text.secondary" mb={1.5}>
                {newTierConfig.description}
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                Monthly Credits:{" "}
                {formatCurrency(newTierConfig.monthlyCreditsCents)}
              </Typography>
            </Box>
          </Box>

          {/* Important Notes */}
          <Alert
            severity={isUpgrade ? "info" : "warning"}
            sx={{ borderRadius: 1.5 }}
          >
            <Typography variant="body2" fontWeight={600} mb={0.5}>
              {isUpgrade ? "Upgrade Benefits" : "Downgrade Notice"}
            </Typography>
            <Typography variant="body2">
              {isUpgrade
                ? "You'll receive prorated credits immediately and your new monthly credits will apply on your next billing date."
                : "Your plan will change immediately. You'll keep your current balance, but monthly credits will adjust on your next billing date."}
            </Typography>
          </Alert>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button
          onClick={handleConfirm}
          variant="contained"
          color={isUpgrade ? "success" : isDowngrade ? "warning" : "primary"}
          disabled={isLoading}
          startIcon={
            isLoading ? <CircularProgress size={16} /> : <IconComponent />
          }
        >
          {isLoading ? "Processing..." : `Confirm ${changeType}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
