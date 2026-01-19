"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import Link from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CheckIcon from "@mui/icons-material/Check";
import Chip from "@mui/material/Chip";
import Alert from "@mui/material/Alert";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { FAQStructuredData } from "@/components/common/StructuredData";
import logger from "@/lib/logger";
import { useUiStore } from "@/store/uiStore";
import { PurchaseOptions } from "@/components/billing";

export default function PricingPageClient() {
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
    "All AI models (GPT, Claude, Gemini)",
    "All CV templates",
    "Unlimited generations",
    "Profile optimization",
    "Import your profile from PDF",
    "Custom Templates",
    "Customize CV/Templates",
  ];

  return (
    <>
      <FAQStructuredData />
      <Container maxWidth="md" sx={{ py: 6 }}>
      {/* Header */}
      <Box sx={{ textAlign: "center", mb: 5 }}>
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontWeight: 700, mb: 1.5 }}
        >
          One Price. All Features.
        </Typography>
        <Typography variant="h6" color="text.secondary" sx={{ mb: 2 }}>
          Buy credits, use everything. No tiers, no limits.
        </Typography>
        <Box
          sx={{
            display: "inline-flex",
            flexDirection: "column",
            gap: 1,
            alignItems: "center",
          }}
        >
          <Chip
            label="Everyone gets 100% of features"
            color="primary"
            sx={{ fontWeight: 600 }}
          />
          <Chip
            label="1:1 Credit Ratio - Pay $6, get $6 in credits"
            color="success"
            sx={{ fontWeight: 600 }}
          />
        </Box>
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

      {/* What You Get - Feature List First */}
      <Card
        elevation={3}
        sx={(theme) => ({
          mb: 4,
          background: `linear-gradient(135deg, ${theme.palette.primary.main}15 0%, ${theme.palette.primary.main}05 100%)`,
          border: "2px solid",
          borderColor: "primary.main",
        })}
      >
        <CardContent sx={{ p: 4 }}>
          <Typography
            variant="h5"
            sx={{
              fontWeight: 700,
              mb: 1,
              textAlign: "center",
              color: "primary.main",
            }}
          >
            What You Get With Any Purchase
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            sx={{ mb: 3, textAlign: "center" }}
          >
            Every user gets access to 100% of features. No premium tiers, no
            locked features.
          </Typography>
          <Grid container spacing={2}>
            {allFeatures.map((feature, index) => (
              <Grid key={index} size={6}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                  <CheckIcon
                    sx={{ fontSize: 24, color: "success.main", flexShrink: 0 }}
                  />
                  <Typography variant="body1" sx={{ fontWeight: 500 }}>
                    {feature}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      {/* How It Works Explanation */}
      <Card
        variant="outlined"
        sx={(theme) => ({
          mb: 4,
          background:
            theme.palette.mode === "light"
              ? "linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)"
              : `linear-gradient(135deg, ${theme.palette.background.paper} 0%, ${theme.palette.background.default} 100%)`,
        })}
      >
        <CardContent sx={{ p: 4 }}>
          <Typography
            variant="h5"
            sx={{ fontWeight: 700, mb: 4, textAlign: "center" }}
          >
            How It Works
          </Typography>
          <Grid container spacing={3} alignItems="stretch">
            <Grid size={4}>
              <Box
                sx={{
                  textAlign: "center",
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  height: "100%",
                }}
              >
                <Box
                  sx={(theme) => ({
                    width: 80,
                    height: 80,
                    borderRadius: "50%",
                    background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 16px",
                    boxShadow: `0 4px 20px ${theme.palette.primary.main}4D`,
                  })}
                >
                  <AccountBalanceWalletIcon
                    sx={{ fontSize: 40, color: "white" }}
                  />
                </Box>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 700, mb: 1, color: "primary.main" }}
                >
                  Buy Credits
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ minHeight: 40 }}
                >
                  Choose any amount. One-time or subscription.
                </Typography>
              </Box>
            </Grid>

            {/* Arrow */}
            <Grid size={0.5} sx={{ display: { xs: "none", md: "block" } }}>
              <Box
                sx={{
                  textAlign: "center",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "100%",
                }}
              >
                <ArrowForwardIcon
                  sx={{ fontSize: 32, color: "primary.main", opacity: 0.5 }}
                />
              </Box>
            </Grid>

            <Grid size={{ xs: 4, md: 3.5 }}>
              <Box
                sx={{
                  textAlign: "center",
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  height: "100%",
                }}
              >
                <Box
                  sx={(theme) => ({
                    width: 80,
                    height: 80,
                    borderRadius: "50%",
                    background: `linear-gradient(135deg, ${theme.palette.secondary.main} 0%, ${theme.palette.secondary.dark} 100%)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 16px",
                    boxShadow: `0 4px 20px ${theme.palette.secondary.main}4D`,
                  })}
                >
                  <AutoAwesomeIcon sx={{ fontSize: 40, color: "white" }} />
                </Box>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 700, mb: 1, color: "primary.main" }}
                >
                  Use All Features
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ minHeight: 40 }}
                >
                  Access everything. No restrictions.
                </Typography>
              </Box>
            </Grid>

            {/* Arrow */}
            <Grid size={0.5} sx={{ display: { xs: "none", md: "block" } }}>
              <Box
                sx={{
                  textAlign: "center",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "100%",
                }}
              >
                <ArrowForwardIcon
                  sx={{ fontSize: 32, color: "primary.main", opacity: 0.5 }}
                />
              </Box>
            </Grid>

            <Grid size={{ xs: 4, md: 3.5 }}>
              <Box
                sx={{
                  textAlign: "center",
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  height: "100%",
                }}
              >
                <Box
                  sx={(theme) => ({
                    width: 80,
                    height: 80,
                    borderRadius: "50%",
                    background: `linear-gradient(135deg, ${theme.palette.success.main} 0%, ${theme.palette.success.dark} 100%)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 16px",
                    boxShadow: `0 4px 20px ${theme.palette.success.main}4D`,
                  })}
                >
                  <TrendingUpIcon sx={{ fontSize: 40, color: "white" }} />
                </Box>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 700, mb: 1, color: "primary.main" }}
                >
                  Pay Per Use
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ minHeight: 40 }}
                >
                  Credits deducted based on AI usage.
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Purchase Options */}
      <Card elevation={2} sx={{ mb: 5, backgroundColor: "background.default" }}>
        <CardContent sx={{ p: 4 }}>
          <Typography
            variant="h5"
            sx={{ fontWeight: 700, mb: 1, textAlign: "center" }}
          >
            Choose Your Credit Amount
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 3, textAlign: "center" }}
          >
            All options give you the same features. Pick what works for your
            usage.
          </Typography>
          <PurchaseOptions
            preselectedPriceId={preselectedPriceId}
            onPurchaseSuccess={handlePurchaseSuccess}
            onPurchaseError={handlePurchaseError}
            isAuthenticated={!!user}
            isAuthLoading={isAuthLoading}
          />
        </CardContent>
      </Card>

      {/* Cost Examples */}
      <Box sx={{ mb: 5 }}>
        <Typography
          variant="h5"
          sx={{ fontWeight: 700, mb: 2, textAlign: "center" }}
        >
          Real-World Costs
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mb: 3, textAlign: "center" }}
        >
          Typical CV generation costs (AI + platform fee)
        </Typography>
        <Grid container spacing={2}>
          <Grid size={4}>
            <Card
              variant="outlined"
              sx={{
                borderColor: "success.main",
                borderWidth: 2,
                position: "relative",
                overflow: "visible",
              }}
            >
              <Chip
                label="Most Affordable"
                color="success"
                size="small"
                sx={{
                  position: "absolute",
                  top: -12,
                  left: "50%",
                  transform: "translateX(-50%)",
                  fontWeight: 600,
                  fontSize: "0.7rem",
                }}
              />
              <CardContent sx={{ p: 2.5, pt: 3 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, mb: 0.5 }}
                >
                  GPT-5 Mini
                </Typography>
                <Typography
                  variant="h6"
                  color="primary"
                  sx={{ fontWeight: 700, mb: 0.5 }}
                >
                  $0.10-$0.20
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mb: 2 }}
                >
                  per CV generation
                </Typography>
                <Box
                  sx={{
                    pt: 2,
                    borderTop: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 600, mb: 0.5, color: "success.main" }}
                  >
                    With $6 in credits:
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    30-60 CVs
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={4}>
            <Card
              variant="outlined"
              sx={{
                borderColor: "primary.main",
                borderWidth: 2,
                position: "relative",
                overflow: "visible",
              }}
            >
              <Chip
                label="Balanced"
                color="primary"
                size="small"
                sx={{
                  position: "absolute",
                  top: -12,
                  left: "50%",
                  transform: "translateX(-50%)",
                  fontWeight: 600,
                  fontSize: "0.7rem",
                }}
              />
              <CardContent sx={{ p: 2.5, pt: 3 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, mb: 0.5 }}
                >
                  GPT-5 / Gemini Pro
                </Typography>
                <Typography
                  variant="h6"
                  color="primary"
                  sx={{ fontWeight: 700, mb: 0.5 }}
                >
                  $0.40-$0.60
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mb: 2 }}
                >
                  per CV generation
                </Typography>
                <Box
                  sx={{
                    pt: 2,
                    borderTop: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 600, mb: 0.5, color: "primary.main" }}
                  >
                    With $6 in credits:
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    10-15 CVs
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={4}>
            <Card
              variant="outlined"
              sx={{
                borderColor: "secondary.main",
                borderWidth: 2,
                position: "relative",
                overflow: "visible",
              }}
            >
              <Chip
                label="Premium Quality"
                color="secondary"
                size="small"
                sx={{
                  position: "absolute",
                  top: -12,
                  left: "50%",
                  transform: "translateX(-50%)",
                  fontWeight: 600,
                  fontSize: "0.7rem",
                }}
              />
              <CardContent sx={{ p: 2.5, pt: 3 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 600, mb: 0.5 }}
                >
                  Claude Sonnet
                </Typography>
                <Typography
                  variant="h6"
                  color="primary"
                  sx={{ fontWeight: 700, mb: 0.5 }}
                >
                  $0.80-$1.20
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mb: 2 }}
                >
                  per CV generation
                </Typography>
                <Box
                  sx={{
                    pt: 2,
                    borderTop: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 600, mb: 0.5, color: "secondary.main" }}
                  >
                    With $6 in credits:
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    5-8 CVs
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>

      {/* Transparent Pricing Details */}
      <Card variant="outlined" sx={{ mb: 5 }}>
        <CardContent sx={{ p: 3 }}>
          <Typography
            variant="h6"
            sx={{ fontWeight: 700, mb: 2, textAlign: "center" }}
          >
            Transparent Pricing
          </Typography>
          <Grid container spacing={3}>
            <Grid size={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                You Pay AI Costs + 50% Platform Fee
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Simple and honest. We show you the exact AI cost, then add 50%
                to cover infrastructure, storage, and support.
              </Typography>
            </Grid>
            <Grid size={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                See Costs Before You Generate
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Every CV generation shows the exact cost upfront. No surprises,
                no hidden fees, no billing shocks.
              </Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* FAQ */}
      <Box sx={{ mb: 4 }}>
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

      {/* CTA Section */}
      <Box sx={{ textAlign: "center", mt: 6, pt: 4, borderTop: "1px solid", borderColor: "divider" }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Want to learn more about what you can do with Curri?
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
          Explore our{" "}
          <Link href="/features" style={{ color: "inherit", textDecoration: "underline" }}>
            features
          </Link>{" "}
          or{" "}
          <Link href="/" style={{ color: "inherit", textDecoration: "underline" }}>
            return to homepage
          </Link>
          .
        </Typography>
      </Box>
    </Container>
    </>
  );
}
