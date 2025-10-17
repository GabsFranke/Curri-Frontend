"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import {
  TrendingUp as UpgradeIcon,
  TrendingDown as DowngradeIcon,
  ShoppingCart as PurchaseIcon,
} from "@mui/icons-material";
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
  /**
   * Whether the user is authenticated
   */
  isAuthenticated?: boolean;
  /**
   * Whether auth is loading
   */
  isAuthLoading?: boolean;
}

export const PurchaseOptions: React.FC<PurchaseOptionsProps> = ({
  preselectedPriceId,
  onPurchaseSuccess,
  onPurchaseError,
  onPurchaseInitiated,
  isAuthenticated = true,
  isAuthLoading = false,
}) => {
  const router = useRouter();
  const { subscription } = useBillingStore();
  const {
    subscribeToPlan,
    isLoading: isActionLoading,
    error: actionError,
  } = useBillingActions();

  const [purchaseType, setPurchaseType] = useState<0 | 1>(0); // 0 = subscription, 1 = one-time
  const [config, setConfig] = useState<BillingConfigDto | null>(null);
  const [tiers, setTiers] = useState<SubscriptionTierConfig[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const currentTier = subscription?.tier || "FREE";
  const isSubscription = purchaseType === 0;

  // Fetch data on mount
  useEffect(() => {
    const fetchData = async () => {
      if (isAuthenticated) {
        try {
          setIsLoadingData(true);
          setDataError(null);

          const [configData, tiersData] = await Promise.all([
            getBillingConfig(),
            getSubscriptionTiers(),
          ]);

          setConfig(configData);
          setTiers(tiersData);

          if (preselectedPriceId) {
            const tier = tiersData.find(
              (t) => t.priceId === preselectedPriceId
            );
            if (tier) {
              setPurchaseType(0);
            } else {
              const topup = configData.fundingOptions.find(
                (o) => o.priceId === preselectedPriceId
              );
              if (topup) {
                setPurchaseType(1);
              }
            }
          }

          logger.debug("[PurchaseOptions] Authenticated data loaded:", {
            config: configData,
            tiers: tiersData,
            preselectedPriceId,
          });
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : "Failed to load pricing";
          setDataError(errorMessage);
          logger.error(
            "[PurchaseOptions] Failed to load authenticated data:",
            error
          );
        } finally {
          setIsLoadingData(false);
        }
      } else {
        // For unauthenticated users, load only public data
        try {
          setIsLoadingData(true);
          setDataError(null);
          const tiersData = await getSubscriptionTiers();
          setTiers(tiersData);
          logger.debug("[PurchaseOptions] Public data loaded:", {
            tiers: tiersData,
          });
        } catch (error) {
          const errorMessage =
            error instanceof Error
              ? error.message
              : "Failed to load pricing tiers";
          setDataError(errorMessage);
          logger.error("[PurchaseOptions] Failed to load public data:", error);
        } finally {
          setIsLoadingData(false);
        }
      }
    };

    fetchData();
  }, [preselectedPriceId, isAuthenticated]);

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

  const handlePurchase = async (priceId: string, tier?: string) => {
    // Redirect to login if not authenticated
    if (!isAuthenticated) {
      const returnUrl = `/pricing${
        preselectedPriceId ? `?priceId=${preselectedPriceId}` : ""
      }`;
      router.push(`/auth/login?returnTo=${encodeURIComponent(returnUrl)}`);
      return;
    }

    try {
      onPurchaseInitiated?.();

      if (isSubscription && tier) {
        await subscribeToPlan(priceId, tier);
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

  if (!tiers.length || (!config && isAuthenticated)) {
    return (
      <Alert severity="warning" sx={{ mb: 2 }}>
        No pricing options available
      </Alert>
    );
  }

  // Get tier index for comparison
  const getTierIndex = (tierName: string) => {
    return tiers.findIndex((t) => t.tier === tierName);
  };

  const currentTierIndex = getTierIndex(currentTier);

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

      {isSubscription ? (
        /* Subscription Plans */
        <>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 3, textAlign: "center" }}
          >
            Get automatic monthly credits. Purchase additional credits anytime.
          </Typography>

          <Stack spacing={2}>
            {tiers.map((tier) => {
              const isCurrent = tier.tier === currentTier;
              const tierIndex = getTierIndex(tier.tier);
              const isUpgrade = currentTierIndex < tierIndex;
              const isDowngrade =
                currentTierIndex > tierIndex && currentTierIndex !== -1;

              return (
                <Box
                  key={tier.tier}
                  sx={{
                    p: 2.5,
                    borderRadius: 2,
                    border: 2,
                    borderColor: isCurrent ? "primary.main" : "divider",
                    bgcolor: isCurrent ? "action.hover" : "transparent",
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      mb: 1.5,
                    }}
                  >
                    <Box>
                      <Typography variant="h6" fontWeight={700}>
                        {tier.tier}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        ${(tier.monthlyCreditsCents / 100).toFixed(2)}{" "}
                        credits/month
                      </Typography>
                    </Box>
                    <Box sx={{ textAlign: "right" }}>
                      <Typography
                        variant="h5"
                        fontWeight={700}
                        color="primary.main"
                      >
                        ${tier.pricePerMonth}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        per month
                      </Typography>
                    </Box>
                  </Box>
                  {isCurrent ? (
                    <Chip
                      label="Current Plan"
                      color="primary"
                      size="small"
                      sx={{ mt: 1 }}
                    />
                  ) : (
                    <Button
                      variant="contained"
                      size="small"
                      disabled={isActionLoading || isAuthLoading}
                      onClick={() => handlePurchase(tier.priceId, tier.tier)}
                      startIcon={
                        isUpgrade ? (
                          <UpgradeIcon />
                        ) : isDowngrade ? (
                          <DowngradeIcon />
                        ) : null
                      }
                      sx={{ mt: 1 }}
                    >
                      {isActionLoading ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : !isAuthenticated ? (
                        "Sign In to Subscribe"
                      ) : isUpgrade ? (
                        "Upgrade"
                      ) : isDowngrade ? (
                        "Downgrade"
                      ) : (
                        "Subscribe"
                      )}
                    </Button>
                  )}
                </Box>
              );
            })}
          </Stack>
        </>
      ) : (
        /* One-Time Purchases */
        <>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 3, textAlign: "center" }}
          >
            Purchase credits that never expire. No subscription required.
          </Typography>

          <Stack spacing={2}>
            {config?.fundingOptions.map((option, index) => {
              const amountDollars = option.amountCents / 100;
              const isPopular = amountDollars === 6;

              return (
                <Box
                  key={option.priceId || `funding-option-${index}`}
                  sx={{
                    position: "relative",
                    p: 2.5,
                    borderRadius: 2,
                    border: 2,
                    borderColor: isPopular ? "success.main" : "divider",
                    bgcolor: isPopular ? "success.light" : "transparent",
                  }}
                >
                  {isPopular && (
                    <Chip
                      label="Popular"
                      color="success"
                      size="small"
                      sx={{
                        position: "absolute",
                        top: -12,
                        right: 16,
                      }}
                    />
                  )}
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      mb: 1.5,
                    }}
                  >
                    <Box>
                      <Typography variant="h6" fontWeight={700}>
                        ${amountDollars} Credits
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        One-time purchase
                      </Typography>
                    </Box>
                    <Box sx={{ textAlign: "right" }}>
                      <Typography
                        variant="h5"
                        fontWeight={700}
                        color="success.main"
                      >
                        ${amountDollars}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        pay once
                      </Typography>
                    </Box>
                  </Box>
                  <Button
                    variant="contained"
                    size="small"
                    color={isPopular ? "success" : "primary"}
                    disabled={isActionLoading || isAuthLoading}
                    onClick={() => handlePurchase(option.priceId)}
                    startIcon={<PurchaseIcon />}
                    sx={{ mt: 1 }}
                  >
                    {isActionLoading ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : !isAuthenticated ? (
                      "Sign In to Purchase"
                    ) : (
                      "Buy Now"
                    )}
                  </Button>
                </Box>
              );
            })}
          </Stack>
        </>
      )}
    </Box>
  );
};
