"use client";

import React from "react";
import { useUser } from "@auth0/nextjs-auth0";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";

export default function AuthButtons() {
  const { user, isLoading } = useUser();

  if (isLoading) return <Typography>Loading...</Typography>;

  if (user) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <Typography>Welcome {user.name}!</Typography>
        <Button variant="outlined" color="inherit" href="/auth/logout">
          Logout
        </Button>
      </Box>
    );
  }

  return (
    <Button
      variant="contained"
      color="primary"
      href="/auth/login?returnTo=/dashboard"
    >
      Login / Signup
    </Button>
  );
}
