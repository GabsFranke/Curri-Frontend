"use client";

import React, { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import { getBillingConfig, getSubscriptionTiers } from "@/lib/apiClient";
import { useBillingStore } from "@/store/billingStore";
import { useBillingActions } from "@/hooks/useBillingActions";
import type {
  BillingConfigDto,
  SubscriptionTierConfig,
} from "@/types/billing.types";
import logger from "@/lib/logger";
import { subscribeToPaddleEvent } from "@/lib/paddle";

interface PurchaseOptionsProps {
  /**
   * Pre-selected price ID (e.g., from URL parameter)
   */
  preselectedPriceId?: string;
  /**
   * Callback when purchase is successfully completed
   */
  onPurchaseSuccess?: () => void;
  /**
   * Callback when purchase encounters an error
   */
  onPurchaseError?: (error: Error) => void;
  /**
   * Callback when purchase is initiated
   */
  onPurchaseInitiated?: () => void;
}

export const PurchaseOptions: React.FC<PurchaseOptionsProps> = ({
  preselectedPriceId,
  onPurchaseSuccess,
  onPurchaseError,
  onPurchaseInitiated,
}) => {
  const { subscription } = useBillingStore();
  const {
    purchaseCredits,
    subscribeToPlan,
    isLoading: isActionLoading,
    error: actionError,
  } = useBillingActions();

  const [purchaseType, setPurchaseType] = useState<0 | 1>(0); // 0 = subscription, 1 = one-time
  const [config, setConfig] = useState<BillingConfigDto | null>(null);
  const [tiers, setTiers] = useState<SubscriptionTierConfig[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [selectedAmount, setSelectedAmount] = useState<number>(6);

  const currentTier = subscription?.tier || "FREE";
  const isSubscription = purchaseType === 0;

  // Fetch data on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoadingData(true);
        setDataError(null);

        const [configData, tiersData] = await Promise.all([
          getBillingConfig(),
          getSubscriptionTiers(),
        ]);

        setConfig(configData);
        setTiers(tiersData);

        // Set default selected amount based on available options
        if (tiersData.length > 0) {
          // Find the middle tier or default to first
          const defaultIndex = Math.min(1, tiersData.length - 1);
          setSelectedAmount(tiersData[defaultIndex].pricePerMonth);
        }

        // Handle preselected price ID
        if (preselectedPriceId) {
          // Check if it's a subscription tier
          const tier = tiersData.find((t) => t.priceId === preselectedPriceId);
          if (tier) {
            setPurchaseType(0);
            setSelectedAmount(tier.pricePerMonth);
          } else {
            // Check if it's a topup option
            const topup = configData.fundingOptions.find(
              (o) => o.priceId === preselectedPriceId
            );
            if (topup) {
              setPurchaseType(1);
              setSelectedAmount(topup.amountCents / 100);
            }
          }
        }

        logger.debug("[PurchaseOptions] Data loaded:", {
          config: configData,
          tiers: tiersData,
          preselectedPriceId,
        });
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to load pricing";
        setDataError(errorMessage);
        logger.error("[PurchaseOptions] Failed to load data:", error);
      } finally {
        setIsLoadingData(false);
      }
    };

    fetchData();
  }, [preselectedPriceId]);

  // Handle Paddle checkout events
  useEffect(() => {
    const handleCheckoutCompleted = () => {
      logger.info("[PurchaseOptions] Checkout completed");
      onPurchaseSuccess?.();
    };

    const handleCheckoutClosed = () => {
      logger.info("[PurchaseOptions] Checkout closed");
    };

    const unsubscribeCompleted = subscribeToPaddleEvent(
      "checkout.completed",
      handleCheckoutCompleted
    );
    const unsubscribeClosed = subscribeToPaddleEvent(
      "checkout.closed",
      handleCheckoutClosed
    );

    return () => {
      unsubscribeCompleted();
      unsubscribeClosed();
    };
  }, [onPurchaseSuccess]);

  // Handle action errors
  useEffect(() => {
    if (actionError && onPurchaseError) {
      onPurchaseError(new Error(actionError));
    }
  }, [actionError, onPurchaseError]);

  const handlePurchase = async () => {
    try {
      onPurchaseInitiated?.();

      if (isSubscription) {
        // Find the tier matching the selected amount
        const tier = tiers.find((t) => t.pricePerMonth === selectedAmount);
        if (tier) {
          await subscribeToPlan(tier.priceId, tier.tier);
        }
      } else {
        // Find the topup option matching the selected amount
        const topup = config?.fundingOptions.find(
          (o) => o.amountCents / 100 === selectedAmount
        );
        if (topup) {
          await purchaseCredits(topup.priceId);
        }
      }
    } catch (error) {
      logger.error("[PurchaseOptions] Purchase failed:", error);
    }
  };

  if (isLoadingData) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          py: 8,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (dataError) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {dataError}
      </Alert>
    );
  }

  if (!config || !tiers.length) {
    return (
      <Alert severity="warning" sx={{ mb: 2 }}>
        No pricing options available
      </Alert>
    );
  }

  // Get available amounts based on purchase type
  const availableAmounts = isSubscription
    ? tiers.map((t) => ({
        amount: t.pricePerMonth,
        label: `$${t.pricePerMonth}`,
        popular: t.pricePerMonth === 6, // Mark $6 as popular
        priceId: t.priceId,
        tier: t.tier,
      }))
    : config.fundingOptions.map((o) => ({
        amount: o.amountCents / 100,
        label: `$${o.amountCents / 100}`,
        popular: o.amountCents / 100 === 6,
        priceId: o.priceId,
      }));

  // Check if current selection is the user's current plan
  const currentTierAmount = tiers.find((t) => t.tier === currentTier)?.pricePerMonth;
  const isCurrentPlan = isSubscription && selectedAmount === currentTierAmount;

  return (
    <Box>
      {/* Purchase Type Tabs */}
      <Tabs
        value={purchaseType}
        onChange={(_e, newValue) => setPurchaseType(newValue)}
        centered
        sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}
      >
        <Tab label="Monthly Subscription" />
        <Tab label="One-Time Purchase" />
      </Tabs>

      {/* Amount Selection */}
      <Grid container spacing={1.5} sx={{ mb: 3 }}>
        {availableAmounts.map((option) => (
          <Grid key={option.amount} size={3}>
            <Box
              onClick={() => setSelectedAmount(option.amount)}
              sx={{
                position: "relative",
                p: 2,
                textAlign: "center",
                border: 2,
                borderRadius: 1.5,
                borderColor:
                  selectedAmount === option.amount ? "primary.light" : "divider",
                bgcolor:
                  selectedAmount === option.amount ? "primary.main" : "transparent",
                cursor: "pointer",
                transition: "all 0.2s",
                "&:hover": {
                  borderColor: "primary.main",
                  bgcolor: "primary.light",
                },
              }}
            >
              {option.popular && (
                <Chip
                  label="Popular"
                  size="small"
                  color="primary"
                  sx={{
                    position: "absolute",
                    top: -10,
                    left: "50%",
                    transform: "translateX(-50%)",
                    height: 20,
                    fontSize: "0.7rem",
                  }}
                />
              )}
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {option.label}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      <Divider sx={{ my: 3 }} />

      {/* Summary */}
      <Box sx={{ textAlign: "center", mb: 3 }}>
        <Typography variant="h2" sx={{ fontWeight: 700, mb: 0.5 }}>
          ${selectedAmount}
          {isSubscription && (
            <Typography component="span" variant="h5" color="text.secondary">
              /mo
            </Typography>
          )}
        </Typography>
        <Typography variant="subtitle1" color="success.main" sx={{ fontWeight: 600 }}>
          = ${selectedAmount} in AI credits
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {isSubscription
            ? "Automatic monthly renewal • Cancel anytime"
            : "One-time purchase • Credits never expire"}
        </Typography>
      </Box>

      {/* CTA Button */}
      {isCurrentPlan ? (
        <Box sx={{ textAlign: "center", py: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>
            This is your current plan
          </Typography>
        </Box>
      ) : (
        <Button
          variant="contained"
          size="large"
          fullWidth
          onClick={handlePurchase}
          disabled={isActionLoading}
          sx={{ mb: 2, py: 1.5, fontWeight: 600 }}
        >
          {isActionLoading ? (
            <>
              <CircularProgress size={20} color="inherit" sx={{ mr: 1 }} />
              Processing...
            </>
          ) : isSubscription ? (
            `Subscribe for $${selectedAmount}/mo`
          ) : (
            `Buy $${selectedAmount} Credits`
          )}
        </Button>
      )}
    </Box>
  );
};
