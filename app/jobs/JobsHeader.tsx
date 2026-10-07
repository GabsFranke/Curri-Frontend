"use client";

import React from "react";
import NextLink from "next/link";
import { useUser } from "@auth0/nextjs-auth0";
import { Box, Button, Container, Link } from "@mui/material";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import { JOBS_DASHBOARD_PATH, LOG_IN_HREF, SIGN_UP_HREF } from "./jobsRoutes";

/**
 * Slim job board sub-header under the global Navbar. Auth links are plain
 * anchors (not Next links) so `/auth/*` is never prefetched.
 */
export default function JobsHeader() {
  const { user } = useUser();

  return (
    <Box component="nav" aria-label="Job board" sx={{ borderBottom: 1, borderColor: "divider" }}>
      <Container
        maxWidth="lg"
        sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, py: 1 }}
      >
        <Link
          component={NextLink}
          href="/jobs"
          underline="none"
          color="text.primary"
          sx={{ display: "inline-flex", alignItems: "center", gap: 1, fontWeight: 600 }}
        >
          <WorkOutlineIcon fontSize="small" color="primary" aria-hidden />
          Jobs
        </Link>
        <Box sx={{ display: "flex", gap: 1 }}>
          {user ? (
            <Button size="small" variant="contained" href={JOBS_DASHBOARD_PATH}>
              Open Jobs For You
            </Button>
          ) : (
            <>
              <Button size="small" href={LOG_IN_HREF}>
                Log in
              </Button>
              <Button size="small" variant="contained" href={SIGN_UP_HREF}>
                Sign up free
              </Button>
            </>
          )}
        </Box>
      </Container>
    </Box>
  );
}
