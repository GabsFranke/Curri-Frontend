"use client";

import Link from "next/link";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import logger from "@/lib/logger";
import { useUiStore } from "@/store/uiStore";

export default function FeaturesPageClient() {
  const { theme } = useUiStore();

  logger.debug("Features page loaded", {
    timestamp: new Date().toISOString(),
    currentTheme: theme,
  });

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
      <Typography
        variant="h2"
        component="h1"
        gutterBottom
        sx={{ fontWeight: "bold" }}
      >
        Features
      </Typography>
      <Typography variant="h5" color="text.secondary" paragraph sx={{ mb: 4 }}>
        Discover the powerful features Curri offers to help you create the
        perfect CV. Check out our{" "}
        <Link href="/pricing" style={{ color: "inherit", textDecoration: "underline" }}>
          pricing plans
        </Link>{" "}
        when you&apos;re ready.
      </Typography>

      <Box component="article" sx={{ my: 4 }}>
        <Typography variant="h4" component="h2" gutterBottom>
          AI-Powered Content Generation
        </Typography>
        <Typography paragraph>
          Our advanced AI agents help you craft compelling content tailored to
          specific job descriptions, highlighting your skills and experiences
          effectively.
        </Typography>
      </Box>

      <Box component="article" sx={{ my: 4 }}>
        <Typography variant="h4" component="h2" gutterBottom>
          Professional Templates
        </Typography>
        <Typography paragraph>
          Choose from a variety of modern, ATS-friendly templates designed to
          make your CV stand out and look professional.
        </Typography>
      </Box>

      <Box component="article" sx={{ my: 4 }}>
        <Typography variant="h4" component="h2" gutterBottom>
          Effortless CV Tailoring
        </Typography>
        <Typography paragraph>
          Quickly adapt your core profile information to generate unique CVs for
          different roles, saving you time and effort.
        </Typography>
      </Box>

      <Box component="article" sx={{ my: 4 }}>
        <Typography variant="h4" component="h2" gutterBottom>
          And much more to come...
        </Typography>
        <Typography paragraph>
          We are constantly working on new features to enhance your job
          application experience. Ready to get started?{" "}
          <Link href="/pricing" style={{ color: "inherit", textDecoration: "underline" }}>
            View our pricing
          </Link>{" "}
          or{" "}
          <Link href="/" style={{ color: "inherit", textDecoration: "underline" }}>
            return to homepage
          </Link>
          .
        </Typography>
      </Box>
    </Container>
  );
}
