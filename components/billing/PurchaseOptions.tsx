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
import { useBillingStore } from "@/store/billingStore";
import { useBillingActions } from "@/hooks/useBillingActions";
import { useBillingConfig } from "@/hooks/useBillingConfig";
import { usePaddlePricing } from "@/hooks/usePaddlePricing";
import logger from "@/lib/logger";
import { subscribeToPaddleEvent } from "@/lib/paddle";
import { mutate } from "swr";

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
    purchaseCredits,
    isLoading: isActionLoading,
    error: actionError,
  } = useBillingActions();

  const [purchaseType, setPurchaseType] = useState<0 | 1>(0); // 0 = subscription, 1 = one-time

  const currentTier = subscription?.tier || "FREE";
  const isSubscription = purchaseType === 0;

  // Use the billing config hook
  const {
    config,
    tiers,
    isLoading: isLoadingData,
    error: dataError,
  } = useBillingConfig({ enabled: true, isAuthenticated });

  // Collect all price IDs for localized pricing
  const allPriceIds = React.useMemo(() => {
    const ids: string[] = [];
    tiers.forEach((tier) => {
      if (tier.priceId) ids.push(tier.priceId);
    });
    config?.fundingOptions.forEach((option) => {
      if (option.priceId) ids.push(option.priceId);
    });
    return ids;
  }, [tiers, config]);

  // Fetch localized prices from Paddle
  const {
    prices: localizedPrices,
    isLoading: isPricingLoading,
    error: pricingError,
  } = usePaddlePricing(allPriceIds);

  // Helper to get localized price for a priceId
  const getLocalizedPrice = (priceId: string) => {
    return localizedPrices.find((p) => p.priceId === priceId);
  };

  // Handle preselected price ID
  useEffect(() => {
    if (preselectedPriceId && tiers.length > 0) {
      const tier = tiers.find((t) => t.priceId === preselectedPriceId);
      if (tier) {
        setPurchaseType(0);
      } else if (config) {
        const topup = config.fundingOptions.find(
          (o) => o.priceId === preselectedPriceId
        );
        if (topup) {
          setPurchaseType(1);
        }
      }
      logger.debug("[PurchaseOptions] Preselected price ID handled:", {
        preselectedPriceId,
        purchaseType,
      });
    }
  }, [preselectedPriceId, tiers, config, purchaseType]);

  // Handle Paddle checkout events
  useEffect(() => {
    const handleCheckoutCompleted = async () => {
      logger.info("[PurchaseOptions] Checkout completed");

      // Wait a moment for webhook to process, then refresh all billing data
      setTimeout(async () => {
        try {
          await Promise.all([
            useBillingStore.getState().fetchBalance(),
            useBillingStore.getState().fetchSubscription(),
          ]);

          // Trigger refetch of all SWR data (including transactions in parent component)
          mutate(() => true);

          logger.info(
            "[PurchaseOptions] Balance, subscription, and transactions refreshed"
          );
        } catch (error) {
          logger.error(
            "[PurchaseOptions] Failed to refresh billing data:",
            error
          );
        }
      }, 2000); // 2 second delay to allow webhook processing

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
      } else {
        // One-time purchase
        await purchaseCredits(priceId);
      }
    } catch (error) {
      logger.error("[PurchaseOptions] Purchase failed:", error);
    }
  };

  if (isLoadingData || isPricingLoading) {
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

  if (dataError || pricingError) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {(dataError as Error)?.message || dataError || pricingError}
      </Alert>
    );
  }

  // For authenticated users, we need both tiers and config
  // For non-authenticated users, we only need tiers (subscriptions only)
  if (!tiers.length) {
    return (
      <Alert severity="warning" sx={{ mb: 2 }}>
        No pricing options available
      </Alert>
    );
  }

  if (isAuthenticated && !config) {
    return (
      <Alert severity="warning" sx={{ mb: 2 }}>
        Loading billing configuration...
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
      {/* Purchase Type Tabs - Only show one-time purchase tab if config is available */}
      <Tabs
        value={purchaseType}
        onChange={(_e, newValue) => setPurchaseType(newValue)}
        centered
        sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}
      >
        <Tab label="Monthly Subscription" />
        {config && <Tab label="One-Time Purchase" />}
      </Tabs>

      {isSubscription ? (
        /* Subscription Plans */
        <>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 3, textAlign: "center" }}
          >
            {isAuthenticated 
              ? "Get automatic monthly credits. Purchase additional credits anytime."
              : "Get automatic monthly credits. Sign in to subscribe."}
          </Typography>

          <Stack spacing={2}>
            {tiers.map((tier) => {
              const isCurrent = tier.tier === currentTier;
              const tierIndex = getTierIndex(tier.tier);
              const isUpgrade = currentTierIndex < tierIndex;
              const isDowngrade =
                currentTierIndex > tierIndex && currentTierIndex !== -1;

              // Get localized price
              const localizedPrice = getLocalizedPrice(tier.priceId);
              const displayPrice = localizedPrice
                ? localizedPrice.formattedTotal
                : `$${tier.pricePerMonth}`;
              const displayCurrency = localizedPrice?.currencyCode || "USD";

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
                        {displayPrice}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        per month{" "}
                        {displayCurrency !== "USD" && `(${displayCurrency})`}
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
      ) : config ? (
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
            {config.fundingOptions?.map((option, index) => {
              const amountDollars = option.amountCents / 100;
              const isPopular = amountDollars === 6;

              // Get localized price
              const localizedPrice = getLocalizedPrice(option.priceId);
              const displayPrice = localizedPrice
                ? localizedPrice.formattedTotal
                : `$${amountDollars}`;
              const displayCurrency = localizedPrice?.currencyCode || "USD";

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
                        {displayPrice}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        pay once{" "}
                        {displayCurrency !== "USD" && `(${displayCurrency})`}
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
      ) : (
        /* No config available (shouldn't happen if tab is hidden) */
        <Alert severity="info" sx={{ mb: 2 }}>
          Please sign in to view one-time purchase options.
        </Alert>
      )}
    </Box>
  );
};
