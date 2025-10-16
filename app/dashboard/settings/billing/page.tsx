"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Divider from "@mui/material/Divider";
import Alert from "@mui/material/Alert";
import {
  BalanceDisplay,
  PurchaseOptions,
  TransactionHistory,
  SubscriptionDisplay,
  SubscriptionActions,
} from "@/components/billing";
import logger from "@/lib/logger";

/**
 * Billing Settings Page
 *
 * Displays:
 * - Current balance prominently
 * - Purchase options for adding funds
 * - Transaction history
 * - Subscription management (future)
 */
const BillingSettingsPage: React.FC = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Check for success/error parameters from Paddle redirect
  useEffect(() => {
    const success = searchParams.get("success");
    const error = searchParams.get("error");
    const errorMsg = searchParams.get("error_message");

    if (success === "true") {
      setShowSuccess(true);
      logger.info("[BillingSettings] Payment successful");
      // Clear query parameters to prevent showing message on refresh
      router.replace("/dashboard/settings/billing");
    }

    if (error === "true") {
      setShowError(true);
      setErrorMessage(errorMsg || "Payment failed. Please try again.");
      logger.error("[BillingSettings] Payment failed:", errorMsg);
      // Clear query parameters to prevent showing message on refresh
      router.replace("/dashboard/settings/billing");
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
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Billing & Credits
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Manage your account balance and view transaction history
        </Typography>
      </Box>

      {showError && (
        <Alert severity="error" onClose={handleDismissError} sx={{ mb: 3 }}>
          {errorMessage}
        </Alert>
      )}

      {showSuccess && (
        <Alert severity="success" onClose={handleDismissSuccess} sx={{ mb: 3 }}>
          Payment successful! Your balance has been updated.
        </Alert>
      )}

      {/* Current Balance Section */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Current Balance
        </Typography>
        <Box sx={{ mt: 2 }}>
          <BalanceDisplay
            variant="default"
            showRefresh={true}
            showLowBalanceIndicator={true}
          />
        </Box>
      </Paper>

      {/* Purchase Options Section */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <PurchaseOptions
          onPurchaseSuccess={handlePurchaseSuccess}
          onPurchaseError={handlePurchaseError}
        />
      </Paper>

      <Divider sx={{ my: 4 }} />

      {/* Transaction History Section */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <TransactionHistory limit={50} autoRefresh={true} />
      </Paper>

      {/* Subscription Management Section */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom sx={{ mb: 3 }}>
          Subscription Management
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" },
            gap: 3,
          }}
        >
          <Box>
            <SubscriptionDisplay />
          </Box>
          <Box>
            <SubscriptionActions />
          </Box>
        </Box>
      </Paper>
    </Container>
  );
};

export default BillingSettingsPage;
