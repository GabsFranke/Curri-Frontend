"use client";

import React from "react";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Link from "next/link";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Container maxWidth="md">
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
          gap: 3,
        }}
      >
        <Alert severity="error" sx={{ width: "100%" }}>
          <AlertTitle>Unable to Load Dashboard</AlertTitle>
          {error.message || "An unexpected error occurred"}
        </Alert>

        <Typography variant="body1" color="text.secondary" align="center">
          If you just signed up, your account may not be fully set up yet.
          Please try logging out and logging back in.
        </Typography>

        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", justifyContent: "center" }}>
          <Button variant="contained" onClick={reset}>
            Try Again
          </Button>
          <Link href="/auth/logout" passHref>
            <Button variant="outlined">Logout</Button>
          </Link>
          <Link href="/" passHref>
            <Button variant="text">Go Home</Button>
          </Link>
        </Box>
      </Box>
    </Container>
  );
}
