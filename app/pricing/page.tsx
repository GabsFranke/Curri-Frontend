"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Button from "@mui/material/Button";
import CheckIcon from "@mui/icons-material/Check";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import logger from "@/lib/logger";
import { useUiStore } from "@/store/uiStore";
import Link from "next/link";

interface PricingOption {
  amount: number;
  label: string;
  popular?: boolean;
}

const pricingOptions: PricingOption[] = [
  { amount: 3, label: "$3" },
  { amount: 6, label: "$6", popular: true },
  { amount: 10, label: "$10" },
  { amount: 25, label: "$25" },
];

const allFeatures = [
  "All AI models (GPT-4o, Claude, Gemini)",
  "All CV templates",
  "Unlimited generations",
  "Profile optimization",
  "Export to PDF & Word",
  "Priority processing",
];

export default function PricingPage() {
  const { theme } = useUiStore();
  const [purchaseType, setPurchaseType] = useState<0 | 1>(0);
  const [selectedAmount, setSelectedAmount] = useState(6);

  logger.debug("Pricing page loaded", {
    timestamp: new Date().toISOString(),
    currentTheme: theme,
  });

  const isSubscription = purchaseType === 0;

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      {/* Header */}
      <Box sx={{ textAlign: "center", mb: 5 }}>
        <Typography variant="h3" component="h1" sx={{ fontWeight: 700, mb: 1.5 }}>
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

      {/* Main Pricing Card */}
      <Card elevation={2} sx={{ mb: 5 }}>
        <CardContent sx={{ p: 4 }}>
          {/* Purchase Type Tabs */}
          <Tabs
            value={purchaseType}
            onChange={(_e, newValue) => setPurchaseType(newValue)}
            centered
            sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}
          >
            <Tab label="Monthly Subscription" />
            <Tab label="One-Time Purchase" />
          </Tabs>

          {/* Amount Selection */}
          <Grid container spacing={1.5} sx={{ mb: 3 }}>
            {pricingOptions.map((option) => (
              <Grid key={option.amount} size={3}>
                <Box
                  onClick={() => setSelectedAmount(option.amount)}
                  sx={{
                    position: "relative",
                    p: 2,
                    textAlign: "center",
                    border: 2,
                    borderRadius: 1.5,
                    borderColor:
                      selectedAmount === option.amount ? "primary.main" : "divider",
                    bgcolor:
                      selectedAmount === option.amount ? "primary.light" : "transparent",
                    cursor: "pointer",
                    transition: "all 0.2s",
                    "&:hover": {
                      borderColor: "primary.main",
                      bgcolor: "primary.light",
                    },
                  }}
                >
                  {option.popular && (
                    <Chip
                      label="Popular"
                      size="small"
                      color="primary"
                      sx={{
                        position: "absolute",
                        top: -10,
                        left: "50%",
                        transform: "translateX(-50%)",
                        height: 20,
                        fontSize: "0.7rem",
                      }}
                    />
                  )}
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {option.label}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>

          <Divider sx={{ my: 3 }} />

          {/* Summary */}
          <Box sx={{ textAlign: "center", mb: 3 }}>
            <Typography variant="h2" sx={{ fontWeight: 700, mb: 0.5 }}>
              ${selectedAmount}
              {isSubscription && (
                <Typography component="span" variant="h5" color="text.secondary">
                  /mo
                </Typography>
              )}
            </Typography>
            <Typography variant="subtitle1" color="success.main" sx={{ fontWeight: 600 }}>
              = ${selectedAmount} in AI credits
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {isSubscription
                ? "Automatic monthly renewal • Cancel anytime"
                : "One-time purchase • Credits never expire"}
            </Typography>
          </Box>

          {/* CTA */}
          <Link
            href="/auth/login?returnTo=/dashboard/settings/billing"
            passHref
            style={{ textDecoration: "none" }}
          >
            <Button
              variant="contained"
              size="large"
              fullWidth
              sx={{ mb: 3, py: 1.5, fontWeight: 600 }}
            >
              {isSubscription
                ? `Subscribe for $${selectedAmount}/mo`
                : `Buy $${selectedAmount} Credits`}
            </Button>
          </Link>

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

      {/* Cost Examples */}
      <Box sx={{ mb: 5 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, textAlign: "center" }}>
          Example Costs
        </Typography>
        <Grid container spacing={2}>
          <Grid size={4}>
            <Card variant="outlined">
              <CardContent sx={{ p: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  GPT-4o
                </Typography>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 700 }}>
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
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  Claude
                </Typography>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 700 }}>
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
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  Gemini Flash
                </Typography>
                <Typography variant="h6" color="primary" sx={{ fontWeight: 700 }}>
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
          sx={{ display: "block", textAlign: "center", mt: 2, fontStyle: "italic" }}
        >
          With $6 in credits: ~20-40 CVs (GPT-4o) • ~24-60 CVs (Claude) • ~120-300 CVs
          (Gemini)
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
                Credits are deducted based on actual AI usage. You see the exact cost for
                each CV generation in real-time.
              </Typography>
            </Grid>
            <Grid size={6}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>
                20% Markup
              </Typography>
              <Typography variant="body2" color="text.secondary">
                We add 20% over AI provider costs to cover infrastructure and support. No
                hidden fees.
              </Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* FAQ */}
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, textAlign: "center" }}>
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
