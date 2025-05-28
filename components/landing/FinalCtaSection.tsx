"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Button from "@mui/material/Button";
import Link from "next/link";

const FinalCtaSection = () => {
  return (
    <Box
      sx={{
        py: { xs: 6, md: 8 },
        bgcolor: "primary.main", // As per plan
        color: "primary.contrastText", // As per plan
      }}
    >
      <Container maxWidth="md" sx={{ textAlign: "center" }}>
        <Typography
          component="h2"
          variant="h3"
          gutterBottom
          sx={{ fontWeight: "bold", mb: 2 }}
        >
          Ready to Let Your Talent Shine?
        </Typography>
        <Typography variant="h6" paragraph sx={{ mb: 4 }}>
          We believe in your potential. Let TalentCV help you present it
          perfectly. Get started today and take the first step towards your next
          great opportunity.
        </Typography>
        <Link href="/auth/login?returnTo=/dashboard" passHref>
          <Button
            variant="contained"
            size="large"
            sx={{
              bgcolor: "white", // Or a secondary color that contrasts well with primary.main
              color: "primary.main",
              "&:hover": {
                bgcolor: "grey.200", // Slightly darker on hover
              },
            }}
          >
            Get Started Now
          </Button>
        </Link>
      </Container>
    </Box>
  );
};

export default FinalCtaSection;
