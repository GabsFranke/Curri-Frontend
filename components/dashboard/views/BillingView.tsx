"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import { BillingView as BillingViewComponent } from "@/components/billing";
import PageHeader from "@/components/ui/PageHeader";
import Page from "@/components/ui/patterns/Page";
import { useBillingStore } from "@/store/billingStore";
import logger from "@/lib/logger";

const BillingView = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { fetchBalance, fetchSubscription } = useBillingStore();
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Get preselected price ID from URL
  const preselectedPriceId = searchParams.get("priceId") || undefined;

  // Check for success/error parameters from payment redirect
  useEffect(() => {
    const success = searchParams.get("success");
    const error = searchParams.get("error");
    const errorMsg = searchParams.get("error_message");

    if (success === "true") {
      setShowSuccess(true);
      logger.info("[Billing] Payment successful");
      router.replace("/dashboard/billing");
    }

    if (error === "true") {
      setShowError(true);
      setErrorMessage(errorMsg || "Payment failed. Please try again.");
      logger.error("[Billing] Payment failed:", errorMsg);
      router.replace("/dashboard/billing");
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
    <Box sx={{ height: "100%", overflow: "auto", bgcolor: "background.default" }}>
      <Page>
        <PageHeader title="Billing" description="Your balance, subscription and usage history." />

        {showError && (
          <Alert severity="error" onClose={handleDismissError}>
            {errorMessage}
          </Alert>
        )}

        {showSuccess && (
          <Alert severity="success" onClose={handleDismissSuccess}>
            Payment successful! Your balance has been updated.
          </Alert>
        )}

        {/* BillingViewComponent handles all billing UI and data */}
        <BillingViewComponent
          preselectedPriceId={preselectedPriceId}
          onPurchaseSuccess={handlePurchaseSuccess}
          onPurchaseError={handlePurchaseError}
        />
      </Page>
    </Box>
  );
};

export default BillingView;
