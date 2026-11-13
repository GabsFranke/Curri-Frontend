"use client";

import React, { useEffect } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import EmptyState from "@/components/ui/EmptyState";
import Page from "@/components/ui/patterns/Page";
import { logError } from "@/lib/logger";
import { clearSignedInStorage } from "@/lib/signedInStorage";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError("Dashboard page failed", error);
  }, [error]);

  return (
    <Page>
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, py: { xs: 2, md: 6 } }}>
        <EmptyState
          icon={<ErrorOutlineIcon />}
          title="Unable to load the dashboard"
          description={error.message || "An unexpected error occurred"}
        />
        <Typography
          variant="body2"
          align="center"
          sx={{
            color: "text.secondary",
            maxWidth: "26rem"
          }}>
          If you just signed up, your account may not be fully set up yet. Please try logging out and logging back in.
        </Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", justifyContent: "center" }}>
          <Button variant="contained" onClick={reset}>
            Try again
          </Button>
          <Button href="/auth/logout" onClick={clearSignedInStorage}>
            Log out
          </Button>
          <Button href="/">Go home</Button>
        </Box>
      </Box>
    </Page>
  );
}
