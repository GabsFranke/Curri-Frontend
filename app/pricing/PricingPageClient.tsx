"use client";

import { Suspense, useCallback, useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import Link from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Button from "@mui/material/Button";
import CheckIcon from "@mui/icons-material/Check";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import Chip from "@mui/material/Chip";
import Alert from "@mui/material/Alert";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import SecurityIcon from "@mui/icons-material/Security";
import CancelIcon from "@mui/icons-material/Cancel";
import TimerOffIcon from "@mui/icons-material/TimerOff";
import { FAQStructuredData } from "@/components/common/StructuredData";
import logger from "@/lib/logger";
import { PurchaseOptions } from "@/components/billing";

/** The pricing FAQ: shown on the page and, word for word, in its FAQPage JSON-LD. */
const faqs = [
  {
    question: "Do I need a subscription?",
    answer:
      "Nope! Buy credits once and use them whenever. Subscriptions just give you bonus credits and auto-refill convenience.",
  },
  {
    question: "Do one-time credits expire?",
    answer: "Never. Buy $10 today, use it next year. Your credits, your timeline.",
  },
  {
    question: "What about subscription credits?",
    answer:
      "They renew each billing cycle. Unused credits don't roll over, but you get fresh credits every month/quarter/year.",
  },
  {
    question: "Can I cancel my subscription?",
    answer: "Anytime. No questions asked. You keep access until the end of your billing period.",
  },
  {
    question: "Are all features included?",
    answer: "Yes! Every user gets 100% of features. No premium tiers, no locked templates, no restrictions.",
  },
  {
    question: "What if I run out of credits?",
    answer: "Just buy more! One-time purchases or upgrade your subscription. Credits are added instantly.",
  },
  {
    question: "What's the difference between Claude and GLM?",
    answer:
      "Claude offers premium quality, while GLM provides great results at 70% lower cost. Both produce professional CVs - choose based on your budget.",
  },
  {
    question: "Can I switch between AI models?",
    answer: "Absolutely! Change your preferred model anytime in dashboard settings. Same features, different pricing.",
  },
];

/**
 * Hands the page its search params from the browser. Reading them on the
 * statically prerendered page needs its own Suspense boundary, or the whole
 * page would render in the browser only.
 */
function PricingSearchParams({
  onChange,
}: {
  onChange: (searchParams: Pick<URLSearchParams, "get">) => void;
}) {
  const searchParams = useSearchParams();
  useEffect(() => {
    onChange(searchParams);
  }, [searchParams, onChange]);
  return null;
}

export default function PricingPageClient() {
  const { user, isLoading: isAuthLoading } = useUser();
  const router = useRouter();
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  // Preselected price ID from the URL
  const [preselectedPriceId, setPreselectedPriceId] = useState<string>();

  // Check for priceId and success/error parameters
  const applySearchParams = useCallback(
    (searchParams: Pick<URLSearchParams, "get">) => {
      setPreselectedPriceId(searchParams.get("priceId") || undefined);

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
    },
    []
  );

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
    "All AI models (Claude, GLM)",
    "All CV templates",
    "Unlimited generations",
    "Profile optimization",
    "Import your profile from PDF",
    "Custom Templates",
    "Customize CV/Templates",
  ];

  return (
    <>
      <Suspense fallback={null}>
        <PricingSearchParams onChange={applySearchParams} />
      </Suspense>
      <FAQStructuredData faqs={faqs} />
      <Container maxWidth="lg" sx={{ py: 8 }}>
      {/* Header */}
      <Box sx={{ textAlign: "center", mb: 8 }}>
        <Typography
          variant="h2"
          component="h1"
          sx={{ 
            fontWeight: 700, 
            mb: 2,
            fontSize: { xs: "2.5rem", md: "3.5rem" }
          }}
        >
          Affordable{" "}
          <Box component="span" sx={{ color: "primary.main" }}>
            AI Resume Builder
          </Box>
        </Typography>
        <Typography 
          variant="h5" 
          color="text.secondary" 
          sx={{ 
            mb: 4,
            fontSize: { xs: "1.25rem", md: "1.5rem" },
            maxWidth: 800,
            mx: "auto"
          }}
        >
          Our affordable resume builder lets you pay for what you use. Get every feature. No tiers, no tricks.
        </Typography>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 2,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Chip
            icon={<AutoAwesomeIcon />}
            label="Everyone gets 100% of features"
            color="primary"
            sx={{ fontWeight: 600, fontSize: "0.95rem", py: 2.5, px: 1 }}
          />
          <Chip
            icon={<TrendingUpIcon />}
            label="1:1 Credit Ratio - Pay $10, get $10 in credits"
            color="success"
            sx={{ fontWeight: 600, fontSize: "0.95rem", py: 2.5, px: 1 }}
          />
          <Chip
            icon={<TimerOffIcon />}
            label="One-time credits never expire"
            color="secondary"
            sx={{ fontWeight: 600, fontSize: "0.95rem", py: 2.5, px: 1 }}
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
        elevation={0}
        sx={(theme) => ({
          mb: 6,
          background: `linear-gradient(135deg, ${theme.palette.primary.main}20 0%, ${theme.palette.primary.main}08 100%)`,
          border: "2px solid",
          borderColor: "primary.main",
          borderRadius: 3,
        })}
      >
        <CardContent sx={{ p: { xs: 4, md: 6 } }}>
          <Typography
            variant="h4"
            component="h2"
            sx={{
              fontWeight: 700,
              mb: 2,
              textAlign: "center",
              color: "primary.main",
              fontSize: { xs: "1.75rem", md: "2.125rem" }
            }}
          >
            What You Get With Our CV Builder
          </Typography>
          <Typography
            variant="h6"
            color="text.secondary"
            sx={{ mb: 4, textAlign: "center", maxWidth: 700, mx: "auto" }}
          >
            Every user gets access to 100% of our AI resume builder and CV builder features. No premium tiers, no
            locked features. Transparent pricing for everyone.
          </Typography>
          <Grid container spacing={3}>
            {allFeatures.map((feature, index) => (
              <Grid key={index} size={{ xs: 12, sm: 6 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                  <CheckIcon
                    sx={{ fontSize: 28, color: "success.main", flexShrink: 0 }}
                  />
                  <Typography variant="body1" sx={{ fontWeight: 500, fontSize: "1.1rem" }}>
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
        elevation={0}
        sx={(theme) => ({
          mb: 6,
          background:
            theme.palette.mode === "light"
              ? "linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)"
              : `linear-gradient(135deg, ${theme.palette.background.paper} 0%, ${theme.palette.background.default} 100%)`,
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 3,
        })}
      >
        <CardContent sx={{ p: { xs: 4, md: 6 } }}>
          <Typography
            variant="h4"
            component="h2"
            sx={{ 
              fontWeight: 700, 
              mb: 2, 
              textAlign: "center",
              fontSize: { xs: "1.75rem", md: "2.125rem" }
            }}
          >
            How Our Resume Builder Subscription Works
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            sx={{ mb: 5, textAlign: "center", maxWidth: 600, mx: "auto" }}
          >
            Simple, transparent pricing. No surprises.
          </Typography>
          
          {/* Desktop: Horizontal layout */}
          <Box sx={{ display: { xs: "none", md: "flex" }, alignItems: "center", justifyContent: "center", gap: 2 }}>
            <Box sx={{ flex: 1, maxWidth: 280, textAlign: "center" }}>
              <Box
                sx={(theme) => ({
                  width: 100,
                  height: 100,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                  boxShadow: `0 8px 24px ${theme.palette.primary.main}40`,
                })}
              >
                <AccountBalanceWalletIcon sx={{ fontSize: 48, color: "white" }} />
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5, color: "primary.main" }}>
                Buy Credits
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Choose any amount. One-time or subscription.
              </Typography>
            </Box>

            <ArrowForwardIcon sx={{ fontSize: 40, color: "primary.main", opacity: 0.6, flexShrink: 0 }} />

            <Box sx={{ flex: 1, maxWidth: 280, textAlign: "center" }}>
              <Box
                sx={(theme) => ({
                  width: 100,
                  height: 100,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${theme.palette.secondary.main} 0%, ${theme.palette.secondary.dark} 100%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                  boxShadow: `0 8px 24px ${theme.palette.secondary.main}40`,
                })}
              >
                <AutoAwesomeIcon sx={{ fontSize: 48, color: "white" }} />
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5, color: "primary.main" }}>
                Use All Features
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Access everything. No restrictions.
              </Typography>
            </Box>

            <ArrowForwardIcon sx={{ fontSize: 40, color: "primary.main", opacity: 0.6, flexShrink: 0 }} />

            <Box sx={{ flex: 1, maxWidth: 280, textAlign: "center" }}>
              <Box
                sx={(theme) => ({
                  width: 100,
                  height: 100,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${theme.palette.success.main} 0%, ${theme.palette.success.dark} 100%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                  boxShadow: `0 8px 24px ${theme.palette.success.main}40`,
                })}
              >
                <TrendingUpIcon sx={{ fontSize: 48, color: "white" }} />
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5, color: "primary.main" }}>
                Pay Per Use
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Credits deducted based on AI usage.
              </Typography>
            </Box>
          </Box>

          {/* Mobile: Vertical layout */}
          <Box sx={{ display: { xs: "flex", md: "none" }, flexDirection: "column", gap: 4 }}>
            <Box sx={{ textAlign: "center" }}>
              <Box
                sx={(theme) => ({
                  width: 100,
                  height: 100,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                  boxShadow: `0 8px 24px ${theme.palette.primary.main}40`,
                })}
              >
                <AccountBalanceWalletIcon sx={{ fontSize: 48, color: "white" }} />
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5, color: "primary.main" }}>
                Buy Credits
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Choose any amount. One-time or subscription.
              </Typography>
            </Box>

            <Box sx={{ textAlign: "center" }}>
              <Box
                sx={(theme) => ({
                  width: 100,
                  height: 100,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${theme.palette.secondary.main} 0%, ${theme.palette.secondary.dark} 100%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                  boxShadow: `0 8px 24px ${theme.palette.secondary.main}40`,
                })}
              >
                <AutoAwesomeIcon sx={{ fontSize: 48, color: "white" }} />
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5, color: "primary.main" }}>
                Use All Features
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Access everything. No restrictions.
              </Typography>
            </Box>

            <Box sx={{ textAlign: "center" }}>
              <Box
                sx={(theme) => ({
                  width: 100,
                  height: 100,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${theme.palette.success.main} 0%, ${theme.palette.success.dark} 100%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                  boxShadow: `0 8px 24px ${theme.palette.success.main}40`,
                })}
              >
                <TrendingUpIcon sx={{ fontSize: 48, color: "white" }} />
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5, color: "primary.main" }}>
                Pay Per Use
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Credits deducted based on AI usage.
              </Typography>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Purchase Options */}
      <Box sx={{ mb: 6 }}>
        <Typography
          variant="h4"
          component="h2"
          sx={{ 
            fontWeight: 700, 
            mb: 2, 
            textAlign: "center",
            fontSize: { xs: "1.75rem", md: "2.125rem" }
          }}
        >
          Choose Your Resume Builder Plan
        </Typography>
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{ mb: 4, textAlign: "center", maxWidth: 600, mx: "auto" }}
        >
          One-time purchases never expire. Subscriptions renew monthly for convenience.
        </Typography>

        {/* Trust badges */}
        <Box sx={{ 
          display: "flex", 
          gap: 2, 
          justifyContent: "center", 
          flexWrap: "wrap",
          mb: 4 
        }}>
          <Chip 
            icon={<SecurityIcon />} 
            label="Secure Payment via Lemon Squeezy" 
            variant="outlined"
            sx={{ fontWeight: 500 }}
          />
          <Chip 
            icon={<CancelIcon />} 
            label="Cancel Anytime" 
            variant="outlined"
            sx={{ fontWeight: 500 }}
          />
          <Chip 
            icon={<TimerOffIcon />} 
            label="One-Time Credits Never Expire" 
            variant="outlined"
            sx={{ fontWeight: 500 }}
          />
        </Box>

        {/* Free Trial */}
        <Card
          elevation={0}
          sx={{
            mb: 4,
            border: "2px solid",
            borderColor: "success.main",
            borderRadius: 3,
            background: (theme) =>
              `linear-gradient(135deg, ${theme.palette.success.main}14 0%, ${theme.palette.background.paper} 100%)`,
          }}
        >
          <CardContent
            sx={{
              p: { xs: 3, md: 4 },
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              alignItems: "center",
              gap: 3,
              textAlign: { xs: "center", md: "left" },
            }}
          >
            <CardGiftcardIcon sx={{ fontSize: 56, color: "success.main", flexShrink: 0 }} />
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="overline" color="success.main" sx={{ fontWeight: 700 }}>
                Free Trial
              </Typography>
              <Typography variant="h5" component="h3" sx={{ fontWeight: 700, mb: 1 }}>
                We gift you $5 in credits
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Every new account starts with $5 to spend on any feature, no credit card required.
                Enough to import your profile and generate ~10 CVs with GLM, or ~3 with Claude.
              </Typography>
            </Box>
            {!user && (
              <Button
                href="/auth/login?screen_hint=signup&returnTo=/dashboard"
                variant="contained"
                color="success"
                size="large"
                sx={{ flexShrink: 0, px: 4, py: 1.5, fontWeight: 600, textTransform: "none" }}
              >
                Start Free
              </Button>
            )}
          </CardContent>
        </Card>

        <Card elevation={2} sx={{ backgroundColor: "background.default", borderRadius: 3 }}>
          <CardContent sx={{ p: { xs: 3, md: 5 } }}>
            <PurchaseOptions
              preselectedPriceId={preselectedPriceId}
              onPurchaseSuccess={handlePurchaseSuccess}
              onPurchaseError={handlePurchaseError}
              isAuthenticated={!!user}
              isAuthLoading={isAuthLoading}
            />
          </CardContent>
        </Card>
      </Box>

      {/* Cost Examples */}
      <Box sx={{ mb: 6 }}>
        <Typography
          variant="h4"
          component="h2"
          sx={{ 
            fontWeight: 700, 
            mb: 2, 
            textAlign: "center",
            fontSize: { xs: "1.75rem", md: "2.125rem" }
          }}
        >
          AI Resume Builder Cost Examples
        </Typography>
        <Typography
          variant="body1"
          color="text.secondary"
          sx={{ mb: 5, textAlign: "center", maxWidth: 700, mx: "auto" }}
        >
          Choose between premium Claude or affordable GLM models. Same features, different pricing.
        </Typography>
        
        {/* Model Comparison */}
        <Grid container spacing={3} sx={{ maxWidth: 1100, mx: "auto", mb: 5 }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              elevation={0}
              sx={{
                borderColor: "primary.main",
                borderWidth: 2,
                border: "2px solid",
                position: "relative",
                overflow: "visible",
                height: "100%",
                borderRadius: 3,
                background: (theme) => 
                  `linear-gradient(135deg, ${theme.palette.primary.main}08 0%, ${theme.palette.background.paper} 100%)`,
              }}
            >
              <Chip
                label="Premium Quality"
                color="primary"
                size="small"
                sx={{
                  position: "absolute",
                  top: -12,
                  left: "50%",
                  transform: "translateX(-50%)",
                  fontWeight: 600,
                  fontSize: "0.75rem",
                }}
              />
              <CardContent sx={{ p: 4, pt: 5 }}>
                <Typography
                  variant="h5"
                  sx={{ fontWeight: 700, mb: 2, textAlign: "center" }}
                >
                  Claude Sonnet
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 3, textAlign: "center" }}
                >
                  Top-tier AI for exceptional quality
                </Typography>
                
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                    CV Generation:
                  </Typography>
                  <Typography variant="h5" color="primary" sx={{ fontWeight: 700 }}>
                    ~$1.56 per CV
                  </Typography>
                </Box>
                
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                    Profile Import:
                  </Typography>
                  <Typography variant="h5" color="primary" sx={{ fontWeight: 700 }}>
                    ~$1.00
                  </Typography>
                </Box>
                
                <Box
                  sx={{
                    pt: 3,
                    mt: 3,
                    borderTop: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography
                    variant="body1"
                    sx={{ fontWeight: 600, mb: 1, color: "primary.main" }}
                  >
                    With $10 in credits:
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>
                    ~6 CVs
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    (after initial profile import)
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              elevation={0}
              sx={{
                borderColor: "success.main",
                borderWidth: 2,
                border: "2px solid",
                position: "relative",
                overflow: "visible",
                height: "100%",
                borderRadius: 3,
                background: (theme) => 
                  `linear-gradient(135deg, ${theme.palette.success.main}08 0%, ${theme.palette.background.paper} 100%)`,
              }}
            >
              <Chip
                label="Best Value - 70% Cheaper"
                color="success"
                size="small"
                sx={{
                  position: "absolute",
                  top: -12,
                  left: "50%",
                  transform: "translateX(-50%)",
                  fontWeight: 600,
                  fontSize: "0.75rem",
                }}
              />
              <CardContent sx={{ p: 4, pt: 5 }}>
                <Typography
                  variant="h5"
                  sx={{ fontWeight: 700, mb: 2, textAlign: "center" }}
                >
                  GLM
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 3, textAlign: "center" }}
                >
                  Affordable AI with great results
                </Typography>
                
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                    CV Generation:
                  </Typography>
                  <Typography variant="h5" color="success.main" sx={{ fontWeight: 700 }}>
                    ~$0.46 per CV
                  </Typography>
                </Box>
                
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                    Profile Import:
                  </Typography>
                  <Typography variant="h5" color="success.main" sx={{ fontWeight: 700 }}>
                    ~$0.30
                  </Typography>
                </Box>
                
                <Box
                  sx={{
                    pt: 3,
                    mt: 3,
                    borderTop: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography
                    variant="body1"
                    sx={{ fontWeight: 600, mb: 1, color: "success.main" }}
                  >
                    With $10 in credits:
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>
                    ~21 CVs
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    (after initial profile import)
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
        
        <Box sx={{ mt: 3, textAlign: "center" }}>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 800, mx: "auto" }}>
            Costs based on typical CV generation workflow (coordinator → analyst → tailor → assembler). 
            Actual costs may vary based on profile complexity and job description length. 
            You can switch between models anytime in your dashboard settings.
          </Typography>
        </Box>
      </Box>

      {/* FAQ */}
      <Box sx={{ mb: 6 }}>
        <Typography
          variant="h4"
          component="h2"
          sx={{ 
            fontWeight: 700, 
            mb: 4, 
            textAlign: "center",
            fontSize: { xs: "1.75rem", md: "2.125rem" }
          }}
        >
          Resume Builder Pricing FAQ
        </Typography>
        <Grid container spacing={3} sx={{ maxWidth: 900, mx: "auto" }}>
          {faqs.map((faq) => (
            <Grid key={faq.question} size={{ xs: 12, md: 6 }}>
              <Box sx={{ mb: 3 }}>
                <Typography variant="h6" sx={{ fontWeight: 600, mb: 1, color: "primary.main" }}>
                  {faq.question}
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {faq.answer}
                </Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Box>

      {/* CTA Section */}
      <Box sx={{ textAlign: "center", mt: 6, pt: 4, borderTop: "1px solid", borderColor: "divider" }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Ready to get started?
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
          <Link href="/" style={{ color: "inherit", textDecoration: "underline" }}>
            Return to homepage
          </Link>{" "}
          to learn more about Curri.
        </Typography>
      </Box>
    </Container>
    </>
  );
}
