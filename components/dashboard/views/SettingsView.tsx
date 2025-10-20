"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import { BillingView } from "@/components/billing";
import { useBillingStore } from "@/store/billingStore";
import logger from "@/lib/logger";
import ProviderSelection from "@/components/dashboard/settings/ProviderSelection";
import { Divider } from "@mui/material";

const SettingsView = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { fetchBalance, fetchSubscription } = useBillingStore();
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Get preselected price ID from URL
  const preselectedPriceId = searchParams.get("priceId") || undefined;

  // Check for success/error parameters from Paddle redirect
  useEffect(() => {
    const success = searchParams.get("success");
    const error = searchParams.get("error");
    const errorMsg = searchParams.get("error_message");

    if (success === "true") {
      setShowSuccess(true);
      logger.info("[Settings] Payment successful");
      router.replace("/dashboard/settings");
    }

    if (error === "true") {
      setShowError(true);
      setErrorMessage(errorMsg || "Payment failed. Please try again.");
      logger.error("[Settings] Payment failed:", errorMsg);
      router.replace("/dashboard/settings");
    }
  }, [searchParams, router]);

  const handleDismissSuccess = () => {
    setShowSuccess(false);
  };

  const handleDismissError = () => {
    setShowError(false);
    setErrorMessage("");
  };

  const handlePurchaseError = (error: Error) => {
    setShowError(true);
    setErrorMessage(error.message);
  };

  const handlePurchaseSuccess = () => {
    setShowSuccess(true);
    // Refresh billing data
    fetchBalance();
    fetchSubscription();
  };

  return (
    <Box
      sx={{ height: "100vh", overflow: "auto", bgcolor: "background.default" }}
    >
      <Box sx={{ maxWidth: 1400, mx: "auto", p: { xs: 2, sm: 3, md: 4 } }}>
        {/* Header */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" fontWeight={600} gutterBottom>
            Settings
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage your billing, subscription, and account preferences
          </Typography>
        </Box>

        {/* Divider */}
        <Divider sx={{ mb: 4 }} />
        
        {/* AI Model Settings */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>
            AI Model Preferences
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Choose your preferred models for fast and quality modes
          </Typography>
          <ProviderSelection />
        </Box>

        {/* Divider */}
        <Divider sx={{ mb: 4 }} />

        {/* Alerts */}
        {showError && (
          <Alert severity="error" onClose={handleDismissError} sx={{ mb: 3 }}>
            {errorMessage}
          </Alert>
        )}

        {showSuccess && (
          <Alert
            severity="success"
            onClose={handleDismissSuccess}
            sx={{ mb: 3 }}
          >
            Payment successful! Your balance has been updated.
          </Alert>
        )}

        {/* BillingView handles all billing UI and data */}
        <BillingView
          preselectedPriceId={preselectedPriceId}
          onPurchaseSuccess={handlePurchaseSuccess}
          onPurchaseError={handlePurchaseError}
        />
      </Box>
    </Box>
  );
};

export default SettingsView;
