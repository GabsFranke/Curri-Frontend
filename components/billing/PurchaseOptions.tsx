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
import Grid from "@mui/material/Grid";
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
  } = useBillingActions();

  const [purchaseType, setPurchaseType] = useState<0 | 1>(0); // 0 = subscription, 1 = one-time

  const currentTier = subscription?.tier || "FREE";
  const isSubscription = purchaseType === 0;

  // Use the billing config hook (public endpoints, no auth required)
  const {
    config,
    tiers,
    isLoading: isLoadingData,
    error: dataError,
  } = useBillingConfig({ enabled: true });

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
        logger.debug(
          "[PurchaseOptions] Preselected price ID is a subscription tier:",
          {
            preselectedPriceId,
            tier: tier.tier,
          },
        );
      } else if (config) {
        const topup = config.fundingOptions.find(
          (o) => o.priceId === preselectedPriceId,
        );
        if (topup) {
          setPurchaseType(1);
          logger.debug(
            "[PurchaseOptions] Preselected price ID is a one-time purchase:",
            {
              preselectedPriceId,
              amountCents: topup.amountCents,
            },
          );
        }
      }
    }
  }, [preselectedPriceId, tiers, config]);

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
            "[PurchaseOptions] Balance, subscription, and transactions refreshed",
          );
        } catch (error) {
          logger.error(
            "[PurchaseOptions] Failed to refresh billing data:",
            error,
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
      handleCheckoutCompleted,
    );
    const unsubscribeClosed = subscribeToPaddleEvent(
      "checkout.closed",
      handleCheckoutClosed,
    );

    return () => {
      unsubscribeCompleted();
      unsubscribeClosed();
    };
  }, [onPurchaseSuccess]);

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
      if (onPurchaseError) {
        onPurchaseError(
          error instanceof Error ? error : new Error("Purchase failed"),
        );
      }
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

  // Check if we have the necessary data
  if (!tiers.length || !config) {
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
        <Tab label="Subscriptions" />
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
            Get bonus credits with subscriptions. Cancel anytime.
          </Typography>
          <Grid container spacing={3} justifyContent={"center"}>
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
                : `$${tier.totalPrice.toFixed(2)}`;
              const displayCurrency = localizedPrice?.currencyCode || "USD";

              // Use total credits per billing cycle
              const totalCredits = tier.totalCreditsCents / 100;
              const priceAmount = tier.totalPrice;
              const bonusAmount = totalCredits - priceAmount;
              const bonusPercent = Math.round(
                (bonusAmount / priceAmount) * 100,
              );

              // Determine billing period from billing interval
              const isQuarterly = tier.billingIntervalMonths === 3;
              const isYearly = tier.billingIntervalMonths === 12;
              const billingPeriod = isQuarterly
                ? "quarter"
                : isYearly
                  ? "year"
                  : "month";
              const billingLabel = isQuarterly
                ? "Quarterly"
                : isYearly
                  ? "Yearly"
                  : "Monthly";

              return (
                <Grid key={tier.tier} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Box
                    sx={{
                      position: "relative",
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      borderRadius: 2,
                      bgcolor: "background.paper",
                      border: "1px solid",
                      borderColor: isCurrent ? "primary.main" : "divider",
                      transition: "all 0.2s ease",
                      "&:hover": {
                        borderColor: isCurrent
                          ? "primary.dark"
                          : "text.primary",
                        boxShadow: "0 8px 16px rgba(0,0,0,0.08)",
                      },
                    }}
                  >
                    {/* Header */}
                    <Box sx={{ p: 3, pb: 2 }}>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          mb: 3,
                        }}
                      >
                        <Typography
                          variant="h6"
                          fontWeight={600}
                          color="text.primary"
                        >
                          {billingLabel}
                        </Typography>
                        {bonusPercent > 0 && (
                          <Chip
                            label={`+${bonusPercent}%`}
                            size="small"
                            sx={{
                              height: 24,
                              bgcolor: "success.main",
                              color: "white",
                              fontWeight: 600,
                              fontSize: "0.75rem",
                            }}
                          />
                        )}
                        {isCurrent && (
                          <Chip
                            label="Current"
                            size="small"
                            sx={{
                              height: 24,
                              bgcolor: "primary.main",
                              color: "white",
                              fontWeight: 600,
                              fontSize: "0.75rem",
                            }}
                          />
                        )}
                      </Box>

                      {/* Price */}
                      <Box sx={{ mb: 1 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "baseline",
                            gap: 0.5,
                          }}
                        >
                          <Typography
                            variant="h3"
                            fontWeight={700}
                            color="text.primary"
                          >
                            {displayPrice}
                          </Typography>
                          <Typography variant="body1" color="text.secondary">
                            /{billingPeriod}
                          </Typography>
                        </Box>
                        {displayCurrency !== "USD" && (
                          <Typography variant="caption" color="text.secondary">
                            {displayCurrency}
                          </Typography>
                        )}
                      </Box>
                    </Box>

                    {/* Divider */}
                    <Box
                      sx={{ borderTop: "1px solid", borderColor: "divider" }}
                    />

                    {/* Value */}
                    <Box sx={{ p: 3, flexGrow: 1 }}>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{
                          display: "block",
                          mb: 1,
                          fontWeight: 500,
                          textTransform: "uppercase",
                          letterSpacing: 0.5,
                        }}
                      >
                        Credits per {billingPeriod}
                      </Typography>
                      <Typography
                        variant="h4"
                        fontWeight={700}
                        color="success.main"
                        sx={{ mb: 0.5 }}
                      >
                        ${totalCredits.toFixed(2)}
                      </Typography>
                      {bonusPercent > 0 && (
                        <Typography variant="body2" color="text.secondary">
                          Includes $
                          {(
                            totalCredits -
                            totalCredits / (1 + bonusPercent / 100)
                          ).toFixed(2)}{" "}
                          bonus
                        </Typography>
                      )}
                    </Box>

                    {/* Action */}
                    <Box sx={{ p: 3, pt: 0 }}>
                      {isCurrent ? (
                        <Box
                          sx={{
                            py: 1.5,
                            textAlign: "center",
                            borderRadius: 1.5,
                            border: "1px solid",
                            borderColor: "divider",
                            color: "text.secondary",
                            fontWeight: 600,
                          }}
                        >
                          Active Plan
                        </Box>
                      ) : (
                        <Button
                          variant={isUpgrade ? "contained" : "outlined"}
                          size="large"
                          fullWidth
                          disabled={isActionLoading || isAuthLoading}
                          onClick={() =>
                            handlePurchase(tier.priceId, tier.tier)
                          }
                          sx={{
                            py: 1.5,
                            fontWeight: 600,
                            borderRadius: 1.5,
                            textTransform: "none",
                          }}
                        >
                          {isActionLoading ? (
                            <CircularProgress size={20} color="inherit" />
                          ) : !isAuthenticated ? (
                            "Get Started"
                          ) : isUpgrade ? (
                            "Upgrade"
                          ) : isDowngrade ? (
                            "Switch Plan"
                          ) : (
                            "Subscribe"
                          )}
                        </Button>
                      )}
                    </Box>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </>
      ) : (
        /* One-Time Purchases */
        <>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 3, textAlign: "center" }}
          >
            Credits never expire. Use at your own pace.
          </Typography>
          <Grid container spacing={3} justifyContent={"center"}>
            {config.fundingOptions?.map((option, index) => {
              const amountDollars = option.amountCents / 100;
              const isPopular = amountDollars === 25;

              // Get localized price
              const localizedPrice = getLocalizedPrice(option.priceId);
              const displayPrice = localizedPrice
                ? localizedPrice.formattedTotal
                : `$${amountDollars.toFixed(2)}`;
              const displayCurrency = localizedPrice?.currencyCode || "USD";

              return (
                <Grid
                  key={option.priceId || `funding-option-${index}`}
                  size={{ xs: 12, sm: 6, md: 4 }}
                >
                  <Box
                    sx={{
                      position: "relative",
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      borderRadius: 2,
                      bgcolor: "background.paper",
                      border: "1px solid",
                      borderColor: isPopular ? "primary.main" : "divider",
                      transition: "all 0.2s ease",
                      "&:hover": {
                        borderColor: isPopular
                          ? "primary.dark"
                          : "text.primary",
                        boxShadow: "0 8px 16px rgba(0,0,0,0.08)",
                      },
                    }}
                  >
                    {/* Header */}
                    <Box sx={{ p: 3, pb: 2 }}>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          mb: 3,
                        }}
                      >
                        <Typography
                          variant="h6"
                          fontWeight={600}
                          color="text.primary"
                        >
                          One-Time
                        </Typography>
                        {isPopular && (
                          <Chip
                            label="Popular"
                            size="small"
                            sx={{
                              height: 24,
                              bgcolor: "primary.main",
                              color: "white",
                              fontWeight: 600,
                              fontSize: "0.75rem",
                            }}
                          />
                        )}
                      </Box>

                      {/* Price */}
                      <Box sx={{ mb: 1 }}>
                        <Typography
                          variant="h3"
                          fontWeight={700}
                          color="text.primary"
                        >
                          {displayPrice}
                        </Typography>
                        {displayCurrency !== "USD" && (
                          <Typography variant="caption" color="text.secondary">
                            {displayCurrency}
                          </Typography>
                        )}
                      </Box>
                    </Box>

                    {/* Divider */}
                    <Box
                      sx={{ borderTop: "1px solid", borderColor: "divider" }}
                    />

                    {/* Value */}
                    <Box sx={{ p: 3, flexGrow: 1 }}>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{
                          display: "block",
                          mb: 1,
                          fontWeight: 500,
                          textTransform: "uppercase",
                          letterSpacing: 0.5,
                        }}
                      >
                        Credits
                      </Typography>
                      <Typography
                        variant="h4"
                        fontWeight={700}
                        color="success.main"
                        sx={{ mb: 0.5 }}
                      >
                        ${amountDollars.toFixed(2)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Never expires
                      </Typography>
                    </Box>

                    {/* Action */}
                    <Box sx={{ p: 3, pt: 0 }}>
                      <Button
                        variant="contained"
                        size="large"
                        fullWidth
                        disabled={isActionLoading || isAuthLoading}
                        onClick={() => handlePurchase(option.priceId)}
                        sx={{
                          py: 1.5,
                          fontWeight: 600,
                          borderRadius: 1.5,
                          textTransform: "none",
                        }}
                      >
                        {isActionLoading ? (
                          <CircularProgress size={20} color="inherit" />
                        ) : !isAuthenticated ? (
                          "Get Started"
                        ) : (
                          "Purchase"
                        )}
                      </Button>
                    </Box>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </>
      )}
    </Box>
  );
};
