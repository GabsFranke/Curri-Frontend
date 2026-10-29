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
import logger from "@/lib/logger";
import { subscribeToLemonSqueezyEvent } from "@/lib/lemon-squeezy";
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
  /**
   * Show the free trial (the $5 every new account is given) as the first card
   */
  showFreeTrial?: boolean;
}

/** The free trial as a plan card: visitors sign up from it. */
const FreeTrialCard: React.FC<{
  isAuthenticated: boolean;
  isAuthLoading: boolean;
}> = ({ isAuthenticated, isAuthLoading }) => (
  <Box
    sx={{
      position: "relative",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      borderRadius: 2,
      bgcolor: "background.paper",
      border: "1px solid",
      borderColor: "divider",
      transition: "all 0.2s ease",
      "&:hover": {
        borderColor: "text.primary",
        boxShadow: "0 8px 16px rgba(0,0,0,0.08)",
      },
    }}
  >
    {/* Header */}
    <Box sx={{ p: 3, pb: 2 }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h6" fontWeight={600} color="text.primary">
          Free Trial
        </Typography>
      </Box>

      {/* Price */}
      <Box sx={{ mb: 1 }}>
        <Typography variant="h3" fontWeight={700} color="text.primary">
          $0.00
        </Typography>
      </Box>
    </Box>

    {/* Divider */}
    <Box sx={{ borderTop: "1px solid", borderColor: "divider" }} />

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
        $5.00
      </Typography>
      <Typography variant="body2" color="text.secondary">
        A gift when you sign up
      </Typography>
    </Box>

    {/* Action */}
    <Box sx={{ p: 3, pt: 0 }}>
      {isAuthenticated ? (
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
          Given at sign-up
        </Box>
      ) : (
        <Button
          href="/auth/login?screen_hint=signup&returnTo=/dashboard"
          variant="contained"
          size="large"
          fullWidth
          disabled={isAuthLoading}
          sx={{
            py: 1.5,
            fontWeight: 600,
            borderRadius: 1.5,
            textTransform: "none",
          }}
        >
          Start Free
        </Button>
      )}
    </Box>
  </Box>
);

export const PurchaseOptions: React.FC<PurchaseOptionsProps> = ({
  preselectedPriceId,
  onPurchaseSuccess,
  onPurchaseError,
  onPurchaseInitiated,
  isAuthenticated = true,
  isAuthLoading = false,
  showFreeTrial = false,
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

  // Handle preselected variant ID
  useEffect(() => {
    if (preselectedPriceId && tiers.length > 0) {
      const tier = tiers.find((t) => t.variantId === preselectedPriceId);
      if (tier) {
        setPurchaseType(0);
        logger.debug(
          "[PurchaseOptions] Preselected variant ID is a subscription tier:",
          {
            preselectedVariantId: preselectedPriceId,
            tier: tier.tier,
          },
        );
      } else if (config) {
        const topup = config.fundingOptions.find(
          (o: { variantId: string; amountCents: number; label: string }) =>
            o.variantId === preselectedPriceId,
        );
        if (topup) {
          setPurchaseType(1);
          logger.debug(
            "[PurchaseOptions] Preselected variant ID is a one-time purchase:",
            {
              preselectedVariantId: preselectedPriceId,
              amountCents: topup.amountCents,
            },
          );
        }
      }
    }
  }, [preselectedPriceId, tiers, config]);

  // Handle Lemon Squeezy checkout events
  useEffect(() => {
    const handleCheckoutSuccess = async () => {
      logger.info("[PurchaseOptions] Checkout completed successfully");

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

    const handleCheckoutClose = () => {
      logger.info("[PurchaseOptions] Checkout closed by user");
    };

    const handleCheckoutError = (data: unknown) => {
      logger.error("[PurchaseOptions] Checkout error:", data);

      // Provide more detailed error message if available
      let errorMessage = "Checkout failed. Please try again.";
      if (data && typeof data === 'object' && 'message' in data) {
        errorMessage = `Checkout failed: ${(data as { message: string }).message}`;
      }

      const error = new Error(errorMessage);
      onPurchaseError?.(error);
    };

    const unsubscribeSuccess = subscribeToLemonSqueezyEvent(
      "Checkout.Success",
      handleCheckoutSuccess,
    );
    const unsubscribeClose = subscribeToLemonSqueezyEvent(
      "Checkout.Close",
      handleCheckoutClose,
    );
    const unsubscribeError = subscribeToLemonSqueezyEvent(
      "Checkout.Error",
      handleCheckoutError,
    );

    return () => {
      unsubscribeSuccess();
      unsubscribeClose();
      unsubscribeError();
    };
  }, [onPurchaseSuccess, onPurchaseError]);

  const handlePurchase = async (variantId: string, tier?: string) => {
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
        await subscribeToPlan(variantId, tier);
      } else {
        // One-time purchase
        await purchaseCredits(variantId);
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
        {(dataError as Error)?.message || dataError}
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

  // Three cards to a row, four when the free trial makes a fourth
  const cardSize = (plans: number) => ({
    xs: 12,
    sm: 6,
    md: plans + (showFreeTrial ? 1 : 0) > 3 ? 3 : 4,
  });
  const freeTrialCard = (plans: number) =>
    showFreeTrial && (
      <Grid size={cardSize(plans)}>
        <FreeTrialCard
          isAuthenticated={isAuthenticated}
          isAuthLoading={isAuthLoading}
        />
      </Grid>
    );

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
            {freeTrialCard(tiers.length)}
            {tiers.map((tier) => {
              const isCurrent = tier.tier === currentTier;
              const tierIndex = getTierIndex(tier.tier);
              const isUpgrade = currentTierIndex < tierIndex;
              const isDowngrade =
                currentTierIndex > tierIndex && currentTierIndex !== -1;

              // Format price from backend data
              const displayPrice = `$${tier.totalPrice.toFixed(2)}`;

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
                <Grid key={tier.tier} size={cardSize(tiers.length)}>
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
                              // The soft treatment: success.text reads on its soft fill in every theme (themeContrast.test.ts).
                              bgcolor: "success.soft",
                              color: "success.text",
                              border: 1,
                              borderColor: "success.line",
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
                              color: "primary.contrastText",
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
                            handlePurchase(tier.variantId, tier.tier)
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
            {freeTrialCard(config.fundingOptions.length)}
            {config.fundingOptions?.map(
              (
                option: {
                  variantId: string;
                  amountCents: number;
                  label: string;
                },
                index: number,
              ) => {
                const amountDollars = option.amountCents / 100;
                const isPopular = amountDollars === 25;

                // Format price from backend data
                const displayPrice = `$${amountDollars.toFixed(2)}`;

                return (
                  <Grid
                    key={option.variantId || `funding-option-${index}`}
                    size={cardSize(config.fundingOptions.length)}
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
                                color: "primary.contrastText",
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
                          onClick={() => handlePurchase(option.variantId)}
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
              },
            )}
          </Grid>
        </>
      )}
    </Box>
  );
};
