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
          Flexible Pricing for Your Resume Builder
        </Typography>
        <Typography
          variant="h6"
          color="text.secondary"
          paragraph
          sx={{ mb: 4 }}
        >
          All features available to everyone. Choose between convenient monthly subscriptions 
          or flexible one-time top-ups. Get exactly what you pay for with our 1:1 credit ratio.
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
