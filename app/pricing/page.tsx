"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Button from "@mui/material/Button";
import CheckIcon from "@mui/icons-material/Check";
import StarIcon from "@mui/icons-material/Star"; // For a popular plan
import logger from "@/lib/logger";
import { useUiStore } from "@/store/uiStore";
import Link from "next/link";

interface Tier {
  title: string;
  price: string;
  description: string;
  features: string[];
  buttonText: string;
  buttonVariant: "outlined" | "contained";
  isPopular?: boolean;
}

const tiers: Tier[] = [
  {
    title: "Free",
    price: "$0",
    description:
      "Get started and experience the basics of AI-powered CV creation.",
    features: [
      "1 CV Generation per month",
      "Limited Template Access",
      "Basic AI Assistance",
      "Community Support",
    ],
    buttonText: "Sign Up for Free",
    buttonVariant: "outlined",
  },
  {
    title: "Pro",
    price: "$10",
    description:
      "Unlock the full potential of TalentCV for serious job seekers.",
    features: [
      "Unlimited CV Generations",
      "Full Template Access",
      "Advanced AI Assistance & Optimization",
      "Priority Support",
      "Cover Letter Generation (Coming Soon)",
    ],
    buttonText: "Get Started with Pro",
    buttonVariant: "contained",
    isPopular: true,
  },
  {
    title: "Enterprise",
    price: "Custom",
    description:
      "Tailored solutions for career coaches, institutions, or large teams.",
    features: [
      "Volume Licensing",
      "Custom Integrations",
      "Dedicated Account Manager",
      "B2B Talent Board Access (Future)",
    ],
    buttonText: "Contact Us",
    buttonVariant: "outlined",
  },
];

export default function PricingPage() {
  const { theme } = useUiStore();

  logger.debug("Pricing page loaded", {
    timestamp: new Date().toISOString(),
    currentTheme: theme,
  });

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
      <Typography
        variant="h2"
        component="h1"
        align="center"
        gutterBottom
        sx={{ fontWeight: "bold" }}
      >
        Pricing Plans
      </Typography>
      <Typography
        variant="h5"
        align="center"
        color="text.secondary"
        paragraph
        sx={{ mb: 6 }}
      >
        Choose the plan {`that's`} right for you and supercharge your job
        applications.
      </Typography>
      <Grid container spacing={4} alignItems="flex-end">
        {tiers.map((tier) => (
          <Grid
            key={tier.title}
            size={{
              xs: 12,
              sm: tier.title === "Enterprise" ? 12 : 6, // Enterprise full width on small screens
              md: 4,
            }}
          >
            <Card
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                border: tier.isPopular ? "2px solid" : "",
                borderColor: tier.isPopular ? "primary.main" : "",
              }}
            >
              {tier.isPopular && (
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "flex-end",
                    p: 1,
                    bgcolor: "primary.main",
                    color: "primary.contrastText",
                  }}
                >
                  <StarIcon fontSize="small" sx={{ mr: 0.5 }} />
                  <Typography variant="caption">POPULAR</Typography>
                </Box>
              )}
              <CardHeader
                title={tier.title}
                subheader={tier.description}
                titleTypographyProps={{
                  align: "center",
                  variant: "h4",
                  component: "h2",
                }}
                subheaderTypographyProps={{
                  align: "center",
                  color: "text.secondary",
                }}
                sx={{ bgcolor: "background.default" }}
              />
              <CardContent sx={{ flexGrow: 1 }}>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "baseline",
                    mb: 2,
                  }}
                >
                  <Typography component="h2" variant="h3" color="text.primary">
                    {tier.price}
                  </Typography>
                  {tier.title !== "Enterprise" && tier.title !== "Free" && (
                    <Typography variant="h6" color="text.secondary">
                      /mo
                    </Typography>
                  )}
                </Box>
                <ul>
                  {tier.features.map((line) => (
                    <Typography
                      component="li"
                      variant="subtitle1"
                      align="left" // Changed to left for better readability of features
                      key={line}
                      sx={{ display: "flex", alignItems: "center", mb: 1 }}
                    >
                      <CheckIcon sx={{ color: "success.main", mr: 1 }} />
                      {line}
                    </Typography>
                  ))}
                </ul>
              </CardContent>
              <Box sx={{ p: 2, pt: 0, mt: "auto" }}>
                <Link
                  href={
                    tier.title === "Enterprise"
                      ? "mailto:sales@talentcv.com"
                      : "/auth/login?returnTo=/dashboard"
                  }
                  passHref
                  style={{ textDecoration: "none" }}
                >
                  <Button
                    fullWidth
                    variant={tier.buttonVariant}
                    color="primary"
                  >
                    {tier.buttonText}
                  </Button>
                </Link>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Container>
  );
}
