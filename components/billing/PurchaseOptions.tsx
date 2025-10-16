"use client";

import React, { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import { getBillingConfig, createCheckout } from "@/lib/apiClient";
import { useBillingStore } from "@/store/billingStore";
import type { BillingConfigDto } from "@/types/billing.types";
import logger from "@/lib/logger";
import { openPaddleCheckout, subscribeToPaddleEvent } from "@/lib/paddle";
import { mutate } from "swr";

interface PurchaseOptionsProps {
  /**
   * Callback when purchase is initiated
   */
  onPurchaseInitiated?: () => void;
  /**
   * Callback when purchase fails
   */
  onPurchaseError?: (error: Error) => void;
  /**
   * Callback when purchase is successful and webhook is likely processed
   */
  onPurchaseSuccess?: () => void;
}

/**
 * Formats amount in cents to USD currency string
 */
const formatAmount = (amountCents: number): string => {
  const dollars = amountCents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(dollars);
};

const PurchaseOptions: React.FC<PurchaseOptionsProps> = ({
  onPurchaseInitiated,
  onPurchaseError,
  onPurchaseSuccess,
}) => {
  const [config, setConfig] = useState<BillingConfigDto | null>(null);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [purchasingPriceId, setPurchasingPriceId] = useState<string | null>(
    null
  );

  // Effect for handling Paddle checkout events
  useEffect(() => {
    const handleCheckoutCompleted = () => {
      logger.info(
        "[PurchaseOptions] Checkout completed event received. Triggering data revalidation."
      );
      // Revalidate all SWR keys to refresh user balance and transaction history.
      // The webhook will update the backend, and this will fetch the latest state.
      mutate(() => true);
      onPurchaseSuccess?.();
    };

    const handleCheckoutClosed = () => {
      logger.info("[PurchaseOptions] Checkout closed event received.");
      setPurchasingPriceId(null); // Re-enable purchase buttons
    };

    // Subscribe to events
    const unsubscribeCompleted = subscribeToPaddleEvent(
      "checkout.completed",
      handleCheckoutCompleted
    );
    const unsubscribeClosed = subscribeToPaddleEvent(
      "checkout.closed",
      handleCheckoutClosed
    );

    // Cleanup subscriptions on component unmount
    return () => {
      unsubscribeCompleted();
      unsubscribeClosed();
    };
  }, [onPurchaseSuccess]);

  // Fetch billing config on mount
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        setIsLoadingConfig(true);
        setConfigError(null);
        const data = await getBillingConfig();
        setConfig(data);
        logger.debug("[PurchaseOptions] Billing config loaded:", data);
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Failed to load funding options";
        setConfigError(errorMessage);
        logger.error("[PurchaseOptions] Failed to load billing config:", error);
      } finally {
        setIsLoadingConfig(false);
      }
    };

    fetchConfig();
  }, []);

  const handlePurchase = async (priceId: string) => {
    try {
      setPurchasingPriceId(priceId);
      logger.debug(
        `[PurchaseOptions] Initiating purchase for priceId: ${priceId}`
      );

      const response = await createCheckout({ priceId });
      logger.debug(
        `[PurchaseOptions] Checkout created, transaction ID: ${response.transactionId}`
      );

      onPurchaseInitiated?.();

      // Open Paddle checkout. Events are handled by the useEffect hook.
      await openPaddleCheckout(response.transactionId);
    } catch (error) {
      const err = error instanceof Error ? error : new Error("Purchase failed");
      logger.error("[PurchaseOptions] Purchase failed:", err);
      onPurchaseError?.(err);
      setPurchasingPriceId(null); // Reset on failure
    }
  };

  if (isLoadingConfig) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          py: 4,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (configError) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {configError}
      </Alert>
    );
  }

  if (!config || config.fundingOptions.length === 0) {
    return (
      <Alert severity="info" sx={{ mb: 2 }}>
        No funding options available at this time.
      </Alert>
    );
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Add Funds
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Select an amount to add to your balance. You&apos;ll be redirected to
        our secure payment processor.
      </Typography>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, 1fr)",
            md: "repeat(4, 1fr)",
          },
          gap: 2,
        }}
      >
        {config.fundingOptions.map((option) => {
          const isPurchasing = purchasingPriceId === option.priceId;

          return (
            <Card
              key={option.priceId}
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                transition: "all 0.2s",
                "&:hover": {
                  transform: "translateY(-4px)",
                  boxShadow: 4,
                },
              }}
            >
              <CardContent
                sx={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  p: 3,
                }}
              >
                <Typography
                  variant="h4"
                  sx={{
                    fontWeight: 700,
                    color: "primary.main",
                    mb: 1,
                  }}
                >
                  {formatAmount(option.amountCents)}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 2 }}
                >
                  {option.label}
                </Typography>
                <Button
                  variant="contained"
                  fullWidth
                  onClick={() => handlePurchase(option.priceId)}
                  disabled={isPurchasing || purchasingPriceId !== null}
                  startIcon={
                    isPurchasing ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : null
                  }
                >
                  {isPurchasing ? "Processing..." : "Purchase"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </Box>
    </Box>
  );
};

export default PurchaseOptions;
