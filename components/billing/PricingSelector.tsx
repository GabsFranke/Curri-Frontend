"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Chip from "@mui/material/Chip";
import CheckIcon from "@mui/icons-material/Check";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import {
  getBillingConfig,
  createCheckout,
  getSubscriptionTiers,
  createSubscriptionCheckout,
  updateSubscriptionPlan,
} from "@/lib/apiClient";
import { useBillingStore } from "@/store/billingStore";
import type {
  BillingConfigDto,
  SubscriptionTierConfig,
} from "@/types/billing.types";
import logger from "@/lib/logger";
import { openPaddleCheckout, subscribeToPaddleEvent } from "@/lib/paddle";
import { mutate } from "swr";

interface PricingSelectorProps {
  onPurchaseInitiated?: () => void;
  onPurchaseError?: (error: Error) => void;
  onPurchaseSuccess?: () => void;
}

const formatAmount = (amountCents: number): string => {
  const dollars = amountCents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(dollars);
};

const PricingSelector: React.FC<PricingSelectorProps> = ({
  onPurchaseInitiated,
  onPurchaseError,
  onPurchaseSuccess,
}) => {
  const router = useRouter();
  const { subscription } = useBillingStore();
  const [activeTab, setActiveTab] = useState<"subscription" | "topup">(
    "subscription"
  );
  const [config, setConfig] = useState<BillingConfigDto | null>(null);
  const [tiers, setTiers] = useState<SubscriptionTierConfig[]>([]);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [isLoadingTiers, setIsLoadingTiers] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [selectedSubscriptionIndex, setSelectedSubscriptionIndex] = useState(0);
  const [selectedTopupIndex, setSelectedTopupIndex] = useState(0);

  const currentTier = subscription?.tier || "FREE";

  // Fetch data on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoadingConfig(true);
        setIsLoadingTiers(true);
        setError(null);

        const [configData, tiersData] = await Promise.all([
          getBillingConfig(),
          getSubscriptionTiers(),
        ]);

        setConfig(configData);
        setTiers(tiersData);
        logger.debug("[PricingSelector] Data loaded:", {
          config: configData,
          tiers: tiersData,
        });
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to load pricing";
        setError(errorMessage);
        logger.error("[PricingSelector] Failed to load data:", error);
      } finally {
        setIsLoadingConfig(false);
        setIsLoadingTiers(false);
      }
    };

    fetchData();
  }, []);

  // Handle Paddle checkout events
  useEffect(() => {
    const handleCheckoutCompleted = () => {
      logger.info("[PricingSelector] Checkout completed");
      mutate(() => true);
      onPurchaseSuccess?.();
      setPurchasingId(null);
    };

    const handleCheckoutClosed = () => {
      logger.info("[PricingSelector] Checkout closed");
      setPurchasingId(null);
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

  const handleTopupPurchase = async (priceId: string) => {
    try {
      setPurchasingId(priceId);
      logger.debug(`[PricingSelector] Initiating topup: ${priceId}`);

      const response = await createCheckout({ priceId });
      logger.debug(
        `[PricingSelector] Checkout created: ${response.transactionId}`
      );

      onPurchaseInitiated?.();
      await openPaddleCheckout(response.transactionId);
    } catch (error) {
      const err =
        error instanceof Error ? error : new Error("Purchase failed");
      logger.error("[PricingSelector] Topup failed:", err);
      onPurchaseError?.(err);
      setPurchasingId(null);
    }
  };

  const handleSubscriptionPurchase = async (
    priceId: string,
    tier: string
  ) => {
    try {
      setPurchasingId(priceId);
      logger.debug(`[PricingSelector] Initiating subscription: ${tier}`);

      if (!subscription) {
        // Create new subscription
        const response = await createSubscriptionCheckout(priceId);
        router.push(response.checkoutUrl);
      } else {
        // Update existing subscription
        await updateSubscriptionPlan(priceId);
        mutate(() => true);
        onPurchaseSuccess?.();
        setPurchasingId(null);
      }
    } catch (error) {
      const err =
        error instanceof Error ? error : new Error("Subscription failed");
      logger.error("[PricingSelector] Subscription failed:", err);
      onPurchaseError?.(err);
      setPurchasingId(null);
    }
  };

  const isLoading = isLoadingConfig || isLoadingTiers;

  if (isLoading) {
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

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error}
      </Alert>
    );
  }

  const selectedTier = tiers[selectedSubscriptionIndex];
  const selectedTopup = config?.fundingOptions[selectedTopupIndex];

  const currentTierIndex = tiers.findIndex((t) => t.tier === currentTier);
  const isCurrentPlan = selectedSubscriptionIndex === currentTierIndex;

  return (
    <Box>
      <Typography variant="h6" fontWeight={600} gutterBottom>
        Add Credits
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Choose a subscription for automatic monthly credits or purchase credits
        as needed
      </Typography>

      <Tabs
        value={activeTab}
        onChange={(_, newValue) => setActiveTab(newValue)}
        sx={{ mb: 4, borderBottom: 1, borderColor: "divider" }}
      >
        <Tab
          label="Subscriptions"
          value="subscription"
          icon={<AutorenewIcon />}
          iconPosition="start"
        />
        <Tab
          label="One-Time Purchase"
          value="topup"
          icon={<ShoppingCartIcon />}
          iconPosition="start"
        />
      </Tabs>

      {/* Subscription Plans */}
      {activeTab === "subscription" && selectedTier && (
        <Box>
          {/* Amount Selector */}
          <Box
            sx={{
              display: "flex",
              gap: 1,
              mb: 4,
              p: 1,
              bgcolor: "action.hover",
              borderRadius: 2,
              flexWrap: "wrap",
            }}
          >
            {tiers.map((tier, index) => {
              const isCurrent = tier.tier === currentTier;
              const isSelected = selectedSubscriptionIndex === index;

              return (
                <Box
                  key={`subscription-${index}-${tier.tier}`}
                  onClick={() => setSelectedSubscriptionIndex(index)}
                  sx={{
                    flex: 1,
                    minWidth: "80px",
                    p: 1.5,
                    borderRadius: 1.5,
                    bgcolor: isSelected ? "primary.main" : "transparent",
                    color: isSelected ? "primary.contrastText" : "text.primary",
                    cursor: "pointer",
                    transition: "all 0.2s",
                    textAlign: "center",
                    position: "relative",
                    "&:hover": {
                      bgcolor: isSelected ? "primary.dark" : "action.selected",
                    },
                  }}
                >
                  {isCurrent && (
                    <CheckIcon
                      sx={{
                        position: "absolute",
                        top: 4,
                        right: 4,
                        fontSize: 16,
                      }}
                    />
                  )}
                  <Typography variant="h6" fontWeight={700}>
                    ${tier.pricePerMonth}
                  </Typography>
                  <Typography variant="caption" sx={{ opacity: 0.8 }}>
                    /month
                  </Typography>
                </Box>
              );
            })}
          </Box>

          {/* Selected Plan Details */}
          <Box
            sx={{
              p: 4,
              borderRadius: 2,
              border: 2,
              borderColor: isCurrentPlan ? "primary.main" : "divider",
              bgcolor: isCurrentPlan ? "action.hover" : "transparent",
              mb: 3,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 3 }}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="h5" fontWeight={700} gutterBottom>
                  {selectedTier.tier} Plan
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedTier.description}
                </Typography>
              </Box>
              {isCurrentPlan && (
                <Chip
                  label="Current Plan"
                  color="primary"
                  icon={<CheckIcon />}
                />
              )}
            </Box>

            <Box
              sx={{
                display: "flex",
                alignItems: "baseline",
                gap: 1,
                mb: 3,
              }}
            >
              <Typography variant="h3" fontWeight={700} color="primary.main">
                ${selectedTier.pricePerMonth}
              </Typography>
              <Typography variant="h6" color="text.secondary">
                per month
              </Typography>
            </Box>

            <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
              Includes {formatAmount(selectedTier.monthlyCreditsCents)} in
              credits every month
            </Typography>

            <Box
              sx={{
                display: "flex",
                gap: 2,
                flexWrap: "wrap",
              }}
            >
              <Box
                sx={{
                  flex: 1,
                  minWidth: "200px",
                }}
              >
                {isCurrentPlan ? (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontStyle: "italic" }}
                  >
                    This is your current plan
                  </Typography>
                ) : (
                  <Box
                    component="button"
                    onClick={() =>
                      handleSubscriptionPurchase(
                        selectedTier.priceId,
                        selectedTier.tier
                      )
                    }
                    disabled={purchasingId !== null}
                    sx={{
                      width: "100%",
                      p: 2,
                      borderRadius: 2,
                      border: "none",
                      bgcolor: "primary.main",
                      color: "primary.contrastText",
                      fontSize: "1rem",
                      fontWeight: 600,
                      cursor: purchasingId !== null ? "default" : "pointer",
                      transition: "all 0.2s",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 1,
                      "&:hover": {
                        bgcolor:
                          purchasingId !== null ? "primary.main" : "primary.dark",
                      },
                      "&:disabled": {
                        opacity: 0.6,
                        cursor: "default",
                      },
                    }}
                  >
                    {purchasingId === selectedTier.priceId ? (
                      <>
                        <CircularProgress size={20} color="inherit" />
                        Processing...
                      </>
                    ) : currentTierIndex >= 0 &&
                      selectedSubscriptionIndex > currentTierIndex ? (
                      "Upgrade Plan"
                    ) : currentTierIndex >= 0 &&
                      selectedSubscriptionIndex < currentTierIndex ? (
                      "Downgrade Plan"
                    ) : (
                      "Subscribe"
                    )}
                  </Box>
                )}
              </Box>
            </Box>
          </Box>
        </Box>
      )}

      {/* One-Time Purchases */}
      {activeTab === "topup" && config && selectedTopup && (
        <Box>
          {/* Amount Selector */}
          <Box
            sx={{
              display: "flex",
              gap: 1,
              mb: 4,
              p: 1,
              bgcolor: "action.hover",
              borderRadius: 2,
              flexWrap: "wrap",
            }}
          >
            {config.fundingOptions.map((option, index) => {
              const isSelected = selectedTopupIndex === index;

              return (
                <Box
                  key={`topup-${index}-${option.priceId}`}
                  onClick={() => setSelectedTopupIndex(index)}
                  sx={{
                    flex: 1,
                    minWidth: "80px",
                    p: 1.5,
                    borderRadius: 1.5,
                    bgcolor: isSelected ? "primary.main" : "transparent",
                    color: isSelected ? "primary.contrastText" : "text.primary",
                    cursor: "pointer",
                    transition: "all 0.2s",
                    textAlign: "center",
                    "&:hover": {
                      bgcolor: isSelected ? "primary.dark" : "action.selected",
                    },
                  }}
                >
                  <Typography variant="h6" fontWeight={700}>
                    {formatAmount(option.amountCents)}
                  </Typography>
                </Box>
              );
            })}
          </Box>

          {/* Selected Amount Details */}
          <Box
            sx={{
              p: 4,
              borderRadius: 2,
              border: 2,
              borderColor: "divider",
              mb: 3,
            }}
          >
            <Typography variant="h5" fontWeight={700} gutterBottom>
              Purchase Credits
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              One-time purchase, no recurring charges
            </Typography>

            <Box
              sx={{
                display: "flex",
                alignItems: "baseline",
                gap: 1,
                mb: 3,
              }}
            >
              <Typography variant="h3" fontWeight={700} color="primary.main">
                {formatAmount(selectedTopup.amountCents)}
              </Typography>
              <Typography variant="h6" color="text.secondary">
                in credits
              </Typography>
            </Box>

            <Box
              sx={{
                display: "flex",
                gap: 2,
                flexWrap: "wrap",
              }}
            >
              <Box
                sx={{
                  flex: 1,
                  minWidth: "200px",
                }}
              >
                <Box
                  component="button"
                  onClick={() => handleTopupPurchase(selectedTopup.priceId)}
                  disabled={purchasingId !== null}
                  sx={{
                    width: "100%",
                    p: 2,
                    borderRadius: 2,
                    border: "none",
                    bgcolor: "primary.main",
                    color: "primary.contrastText",
                    fontSize: "1rem",
                    fontWeight: 600,
                    cursor: purchasingId !== null ? "default" : "pointer",
                    transition: "all 0.2s",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 1,
                    "&:hover": {
                      bgcolor:
                        purchasingId !== null ? "primary.main" : "primary.dark",
                    },
                    "&:disabled": {
                      opacity: 0.6,
                      cursor: "default",
                    },
                  }}
                >
                  {purchasingId === selectedTopup.priceId ? (
                    <>
                      <CircularProgress size={20} color="inherit" />
                      Processing...
                    </>
                  ) : (
                    "Purchase Now"
                  )}
                </Box>
              </Box>
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default PricingSelector;
