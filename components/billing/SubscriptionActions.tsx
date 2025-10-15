"use client";

import React, { useState, useEffect } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  Alert,
  CircularProgress,
  Stack,
  Card,
  CardContent,
  Chip,
} from "@mui/material";
import {
  Cancel as CancelIcon,
  Refresh as RefreshIcon,
  TrendingUp as UpgradeIcon,
  TrendingDown as DowngradeIcon,
  Settings as SettingsIcon,
} from "@mui/icons-material";
import { useBillingStore } from "@/store/billingStore";
import {
  cancelSubscription,
  reactivateSubscription,
  updateSubscriptionPlan,
  createSubscriptionCheckout,
  getSubscriptionManagementUrl,
  getSubscriptionTiers,
} from "@/lib/apiClient";
import type {
  SubscriptionTier,
  SubscriptionTierConfig,
} from "@/types/billing.types";
import logger from "@/lib/logger";

export const SubscriptionActions: React.FC = () => {
  const { subscription, fetchSubscription } = useBillingStore();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [planDialogOpen, setPlanDialogOpen] = useState(false);

  // Fetch subscription tiers from backend
  const [tiers, setTiers] = useState<SubscriptionTierConfig[]>([]);
  const [isLoadingTiers, setIsLoadingTiers] = useState(true);
  const [tiersError, setTiersError] = useState<string | null>(null);

  // Fetch subscription tiers on mount
  useEffect(() => {
    const fetchTiers = async () => {
      try {
        setIsLoadingTiers(true);
        setTiersError(null);
        const data = await getSubscriptionTiers();
        setTiers(data);
        logger.debug("[SubscriptionActions] Subscription tiers loaded:", data);
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Failed to load subscription tiers";
        setTiersError(errorMessage);
        logger.error(
          "[SubscriptionActions] Failed to load subscription tiers:",
          error
        );
      } finally {
        setIsLoadingTiers(false);
      }
    };

    fetchTiers();
  }, []);

  const handleCancel = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await cancelSubscription();
      setSuccess(response.message);
      setCancelDialogOpen(false);
      await fetchSubscription();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to cancel subscription"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleReactivate = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await reactivateSubscription();
      setSuccess(response.message);
      await fetchSubscription();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reactivate subscription"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePlan = async (
    newPriceId: string,
    _newTier: SubscriptionTier
  ) => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (!subscription) {
        // Create new subscription
        const response = await createSubscriptionCheckout(newPriceId);
        window.location.href = response.checkoutUrl;
      } else {
        // Update existing subscription
        const response = await updateSubscriptionPlan(newPriceId);
        setSuccess(response.message);
        setPlanDialogOpen(false);
        await fetchSubscription();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to change plan");
      setIsLoading(false);
    }
  };

  const handleManagePayment = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await getSubscriptionManagementUrl();
      window.open(response.managementUrl, "_blank");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to get management URL"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const currentTier = subscription?.tier || "FREE";
  const canCancel =
    subscription &&
    !subscription.cancel_at_period_end &&
    subscription.status === "ACTIVE";
  const canReactivate = subscription && subscription.cancel_at_period_end;

  return (
    <Box>
      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert
          severity="success"
          onClose={() => setSuccess(null)}
          sx={{ mb: 2 }}
        >
          {success}
        </Alert>
      )}

      <Stack spacing={2}>
        <Button
          variant="contained"
          color="primary"
          startIcon={
            currentTier === "FREE" ? <UpgradeIcon /> : <SettingsIcon />
          }
          onClick={() => setPlanDialogOpen(true)}
          disabled={isLoading}
          fullWidth
        >
          {currentTier === "FREE" ? "Subscribe to a Plan" : "Change Plan"}
        </Button>

        {subscription && subscription.status === "ACTIVE" && (
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<SettingsIcon />}
            onClick={handleManagePayment}
            disabled={isLoading}
            fullWidth
          >
            Manage Payment Method
          </Button>
        )}

        {canReactivate && (
          <Button
            variant="contained"
            color="success"
            startIcon={<RefreshIcon />}
            onClick={handleReactivate}
            disabled={isLoading}
            fullWidth
          >
            {isLoading ? (
              <CircularProgress size={24} />
            ) : (
              "Reactivate Subscription"
            )}
          </Button>
        )}

        {canCancel && (
          <Button
            variant="outlined"
            color="error"
            startIcon={<CancelIcon />}
            onClick={() => setCancelDialogOpen(true)}
            disabled={isLoading}
            fullWidth
          >
            Cancel Subscription
          </Button>
        )}
      </Stack>

      {/* Cancel Confirmation Dialog */}
      <Dialog
        open={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
      >
        <DialogTitle>Cancel Subscription</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to cancel your subscription? You will continue
            to have access until the end of your current billing period, and you
            will retain your remaining balance.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setCancelDialogOpen(false)}
            disabled={isLoading}
          >
            Keep Subscription
          </Button>
          <Button onClick={handleCancel} color="error" disabled={isLoading}>
            {isLoading ? <CircularProgress size={24} /> : "Cancel Subscription"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Plan Selection Dialog */}
      <Dialog
        open={planDialogOpen}
        onClose={() => setPlanDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {currentTier === "FREE"
            ? "Choose a Subscription Plan"
            : "Change Your Plan"}
        </DialogTitle>
        <DialogContent>
          {isLoadingTiers ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
              <CircularProgress />
            </Box>
          ) : tiersError ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {tiersError}
            </Alert>
          ) : tiers.length === 0 ? (
            <Alert severity="info" sx={{ mb: 2 }}>
              No subscription plans available at this time.
            </Alert>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                All plans provide automatic monthly credits at a 1:1 ratio. You
                can also purchase additional credits anytime.
              </Typography>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 2,
                }}
              >
                {tiers.map((tier) => {
                  const isCurrent = tier.tier === currentTier;
                  const isUpgrade =
                    tiers.findIndex((t) => t.tier === currentTier) <
                    tiers.findIndex((t) => t.tier === tier.tier);

                  return (
                    <Box key={tier.tier}>
                      <Card
                        variant={isCurrent ? "outlined" : "elevation"}
                        sx={{
                          border: isCurrent ? 2 : 0,
                          borderColor: "primary.main",
                        }}
                      >
                        <CardContent>
                          <Stack spacing={2}>
                            <Box>
                              <Typography variant="h6">{tier.tier}</Typography>
                              {isCurrent && (
                                <Chip
                                  label="Current Plan"
                                  color="primary"
                                  size="small"
                                />
                              )}
                            </Box>
                            <Typography variant="h4">
                              ${tier.pricePerMonth}/mo
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              ${(tier.monthlyCreditsCents / 100).toFixed(2)} in
                              credits monthly
                            </Typography>
                            <Button
                              variant={isCurrent ? "outlined" : "contained"}
                              disabled={isCurrent || isLoading}
                              onClick={() =>
                                handleChangePlan(tier.priceId, tier.tier)
                              }
                              startIcon={
                                isUpgrade ? <UpgradeIcon /> : <DowngradeIcon />
                              }
                            >
                              {isCurrent
                                ? "Current Plan"
                                : isUpgrade
                                ? "Upgrade"
                                : "Downgrade"}
                            </Button>
                          </Stack>
                        </CardContent>
                      </Card>
                    </Box>
                  );
                })}
              </Box>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPlanDialogOpen(false)} disabled={isLoading}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
