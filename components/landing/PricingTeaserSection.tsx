"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Button from "@mui/material/Button";
import Link from "next/link";
import { responsive } from "@/styles/themeUtils";

const PricingTeaserSection = () => {
  return (
    <Box sx={{ py: responsive.paddingLarge }}>
      <Container maxWidth="md" sx={{ textAlign: "center" }}>
        <Typography
          component="h2"
          variant="h3"
          color="text.primary"
          gutterBottom
          sx={{ fontWeight: "bold", mb: 2 }}
        >
          Smart CVs, Smart Pricing. Find Your Plan.
        </Typography>
        <Typography
          variant="h6"
          color="text.secondary"
          paragraph
          sx={{ mb: 4 }}
        >
          Curri offers straightforward plans to help you achieve your career
          goals. Explore our options and start building your best CV today.
        </Typography>
        <Link href="/pricing" passHref>
          <Button variant="contained" color="primary" size="large">
            View Pricing & Plans
          </Button>
        </Link>
      </Container>
    </Box>
  );
};

export default PricingTeaserSection;
