"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CheckIcon from "@mui/icons-material/Check";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Alert from "@mui/material/Alert";
import Link from "@mui/material/Link";
import logger from "@/lib/logger";
import { useUiStore } from "@/store/uiStore";
import { PurchaseOptions } from "@/components/billing";

export default function PricingPage() {
  const { theme } = useUiStore();
  const { user, isLoading: isAuthLoading } = useUser();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Get preselected price ID from URL
  const preselectedPriceId = searchParams.get("priceId") || undefined;

  logger.debug("Pricing page loaded", {
    timestamp: new Date().toISOString(),
    currentTheme: theme,
    isAuthenticated: !!user,
    preselectedPriceId,
  });

  // Check for success/error parameters
  useEffect(() => {
    const success = searchParams.get("success");
    const error = searchParams.get("error");
    const errorMsg = searchParams.get("error_message");

    if (success === "true") {
      setShowSuccess(true);
      logger.info("[Pricing] Payment successful");
    }

    if (error === "true") {
      setShowError(true);
      setErrorMessage(errorMsg || "Payment failed. Please try again.");
      logger.error("[Pricing] Payment failed:", errorMsg);
    }
  }, [searchParams]);

  const handlePurchaseSuccess = () => {
    setShowSuccess(true);
    setShowError(false);
    // Redirect to dashboard after successful purchase
    setTimeout(() => {
      router.push("/dashboard");
    }, 2000);
  };

  const handlePurchaseError = (error: Error) => {
    setShowError(true);
    setErrorMessage(error.message);
    setShowSuccess(false);
  };

  const allFeatures = [
    "All AI models (GPT-4o, Claude, Gemini)",
    "All CV templates",
    "Unlimited generations",
    "Profile optimization",
    "Import your profile from PDF",
    "Custom Templates",
    "Customize CV/Templates",
  ];

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      {/* Header */}
      <Box sx={{ textAlign: "center", mb: 5 }}>
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontWeight: 700, mb: 1.5 }}
        >
          Simple, Transparent Pricing
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 1 }}>
          Pay only for what you use. All features available to everyone.
        </Typography>
        <Chip
          label="1:1 Credit Ratio - Pay $6, get $6 in credits"
          color="success"
          sx={{ mt: 1 }}
        />
      </Box>

      {/* Alerts */}
      {showError && (
        <Alert
          severity="error"
          onClose={() => setShowError(false)}
          sx={{ mb: 3 }}
        >
          {errorMessage}
        </Alert>
      )}

      {showSuccess && (
        <Alert
          severity="success"
          onClose={() => setShowSuccess(false)}
          sx={{ mb: 3 }}
        >
          Payment successful! Redirecting to dashboard...
        </Alert>
      )}

      {/* Authentication Check */}
      {!isAuthLoading && !user && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Please{" "}
          <Link
            href={`/api/auth/login?returnTo=/pricing${
              preselectedPriceId ? `?priceId=${preselectedPriceId}` : ""
            }`}
            underline="always"
            sx={{ fontWeight: 600 }}
          >
            sign in
          </Link>{" "}
          to purchase credits or subscribe to a plan.
        </Alert>
      )}

      {/* Main Pricing Card */}
      {user && (
        <Card elevation={2} sx={{ mb: 5 }}>
          <CardContent sx={{ p: 4 }}>
            <PurchaseOptions
              preselectedPriceId={preselectedPriceId}
              onPurchaseSuccess={handlePurchaseSuccess}
              onPurchaseError={handlePurchaseError}
            />

            <Divider sx={{ my: 4 }} />

            {/* Features */}
            <Typography
              variant="subtitle2"
              color="text.secondary"
              sx={{ mb: 1.5, textAlign: "center" }}
            >
              Everything Included:
            </Typography>
            <Grid container spacing={1}>
              {allFeatures.map((feature, index) => (
                <Grid key={index} size={6}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <CheckIcon sx={{ fontSize: 18, color: "success.main" }} />
                    <Typography variant="body2">{feature}</Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* Cost Examples */}
      <Box sx={{ mb: 5 }}>
        <Typography
          variant="h5"
          sx={{ fontWeight: 700, mb: 2, textAlign: "center" }}
        >
          Example Costs
        </Typography>
        <Grid container spacing={2}>
          <Grid size={4}>
            <Card variant="outlined">
              <CardContent sx={{ p: 2 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, mb: 0.5 }}
                >
                  GPT-4o
                </Typography>
                <Typography
                  variant="h6"
                  color="primary"
                  sx={{ fontWeight: 700 }}
                >
                  $0.15-$0.30
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  per CV generation
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={4}>
            <Card variant="outlined">
              <CardContent sx={{ p: 2 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, mb: 0.5 }}
                >
                  Claude
                </Typography>
                <Typography
                  variant="h6"
                  color="primary"
                  sx={{ fontWeight: 700 }}
                >
                  $0.10-$0.25
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  per optimization
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={4}>
            <Card variant="outlined">
              <CardContent sx={{ p: 2 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, mb: 0.5 }}
                >
                  Gemini Flash
                </Typography>
                <Typography
                  variant="h6"
                  color="primary"
                  sx={{ fontWeight: 700 }}
                >
                  $0.02-$0.05
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  per CV generation
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            display: "block",
            textAlign: "center",
            mt: 2,
            fontStyle: "italic",
          }}
        >
          With $6 in credits: ~20-40 CVs (GPT-4o) • ~24-60 CVs (Claude) •
          ~120-300 CVs (Gemini)
        </Typography>
      </Box>

      {/* How It Works */}
      <Card variant="outlined" sx={{ mb: 5 }}>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            How Pricing Works
          </Typography>
          <Grid container spacing={3}>
            <Grid size={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                Pay-As-You-Go
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Credits are deducted based on actual AI usage. You see the exact
                cost for each CV generation in real-time.
              </Typography>
            </Grid>
            <Grid size={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                20% Markup
              </Typography>
              <Typography variant="body2" color="text.secondary">
                We add 20% over AI provider costs to cover infrastructure and
                support. No hidden fees.
              </Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* FAQ */}
      <Box>
        <Typography
          variant="h6"
          sx={{ fontWeight: 700, mb: 2, textAlign: "center" }}
        >
          FAQ
        </Typography>
        <Grid container spacing={2}>
          <Grid size={6}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
              Need a subscription?
            </Typography>
            <Typography variant="body2" color="text.secondary">
              No. Buy credits one-time or subscribe for convenience.
            </Typography>
          </Grid>
          <Grid size={6}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
              Do credits expire?
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Never. Use them at your own pace.
            </Typography>
          </Grid>
          <Grid size={6}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
              All features included?
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Yes. No feature restrictions for anyone.
            </Typography>
          </Grid>
          <Grid size={6}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
              Cancel anytime?
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Absolutely. Keep your remaining credits.
            </Typography>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
}
