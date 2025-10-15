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
   * Whether to show success message (controlled externally)
   */
  showSuccessMessage?: boolean;
  /**
   * Callback to dismiss success message
   */
  onDismissSuccess?: () => void;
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
  showSuccessMessage = false,
  onDismissSuccess,
}) => {
  const [config, setConfig] = useState<BillingConfigDto | null>(null);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [purchasingPriceId, setPurchasingPriceId] = useState<string | null>(
    null
  );
  const { fetchBalance } = useBillingStore();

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
          error instanceof Error ? error.message : "Failed to load funding options";
        setConfigError(errorMessage);
        logger.error("[PurchaseOptions] Failed to load billing config:", error);
      } finally {
        setIsLoadingConfig(false);
      }
    };

    fetchConfig();
  }, []);

  // Refresh balance when success message is shown
  useEffect(() => {
    if (showSuccessMessage) {
      fetchBalance();
    }
  }, [showSuccessMessage, fetchBalance]);

  const handlePurchase = async (priceId: string) => {
    try {
      setPurchasingPriceId(priceId);
      logger.debug("[PurchaseOptions] Initiating purchase for priceId:", priceId);

      const response = await createCheckout({ priceId });
      
      logger.debug("[PurchaseOptions] Checkout created:", response.checkoutUrl);
      
      // Notify parent component
      onPurchaseInitiated?.();
      
      // Redirect to Paddle checkout
      window.location.href = response.checkoutUrl;
    } catch (error) {
      const err = error instanceof Error ? error : new Error("Purchase failed");
      logger.error("[PurchaseOptions] Purchase failed:", error);
      onPurchaseError?.(err);
      setPurchasingPriceId(null);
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
      {showSuccessMessage && (
        <Alert
          severity="success"
          onClose={onDismissSuccess}
          sx={{ mb: 3 }}
        >
          Payment successful! Your balance has been updated.
        </Alert>
      )}

      <Typography variant="h6" gutterBottom>
        Add Funds
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Select an amount to add to your balance. You&apos;ll be redirected to our secure payment processor.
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
