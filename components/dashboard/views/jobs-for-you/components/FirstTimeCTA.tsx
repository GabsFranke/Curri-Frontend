"use client";

import React from "react";
import NextLink from "next/link";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Link,
  Paper,
  Skeleton,
  Typography,
} from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import SearchIcon from "@mui/icons-material/Search";
import WorkIcon from "@mui/icons-material/Work";
import type { BuiltQueries, SearchStatus } from "@/types/jobs.types";

export interface FirstTimeCTAProps {
  status: SearchStatus;
  /** Profile-built queries for the preview; null while building or after a failure. */
  built: BuiltQueries | null;
  building: boolean;
  buildFailed?: boolean;
  onRetryBuild: () => void;
  /** Runs the one-click flow: search, then the free match when available. */
  onStart: () => void;
  /** True while the one-click flow runs. */
  running: boolean;
  /** Leaves the CTA to edit the searches by hand. */
  onEditSearches: () => void;
  sx?: SxProps<Theme>;
}

/** First visit: preview of the profile-built searches and the one-click "Find Jobs For Me". */
export default function FirstTimeCTA({
  status,
  built,
  building,
  buildFailed = false,
  onRetryBuild,
  onStart,
  running,
  onEditSearches,
  sx,
}: FirstTimeCTAProps) {
  const queries = built?.queries ?? [];
  const aiKeys = new Set((built?.aiQueries ?? []).map((query) => query.toLowerCase()));
  const noQueries = Boolean(built) && queries.length === 0;
  const required = status.profileSectionsRequired;

  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby="jobs-first-time-title"
      sx={[
        { p: { xs: 2.5, sm: 4 }, display: "flex", flexDirection: "column", gap: 2.5 },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
        <Box
          aria-hidden
          sx={{
            display: { xs: "none", sm: "flex" },
            p: 1.5,
            borderRadius: 2,
            bgcolor: "action.hover",
            color: "primary.main",
          }}
        >
          <WorkIcon />
        </Box>
        <Box>
          <Typography id="jobs-first-time-title" variant="h5" component="h2" sx={{ fontWeight: 600 }}>
            Find jobs that fit your profile
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 640 }}>
            We build searches from your profile, find matching jobs and score how well you fit each
            one, with the skills you have and the ones you are missing.
          </Typography>
        </Box>
      </Box>

      <Box>
        <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
          Searches we will run
        </Typography>
        {building && (
          <Box aria-busy sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <Typography variant="body2" color="text.secondary" sx={{ width: "100%" }}>
              Building searches from your profile...
            </Typography>
            {[120, 90, 150].map((width) => (
              <Skeleton key={width} variant="rounded" width={width} height={32} />
            ))}
          </Box>
        )}
        {!building && buildFailed && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={onRetryBuild}>
                Try again
              </Button>
            }
          >
            Could not build searches from your profile.
          </Alert>
        )}
        {!building && noQueries && (
          <Typography variant="body2" color="text.secondary">
            We could not build searches from your profile yet. Add job titles or skills to your
            profile, or add searches yourself.
          </Typography>
        )}
        {!building && queries.length > 0 && (
          <Box
            component="ul"
            aria-label="Suggested searches"
            sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 1 }}
          >
            {queries.map((query) => {
              const isAi = aiKeys.has(query.toLowerCase());
              return (
                <li key={query}>
                  <Chip
                    label={query}
                    variant={isAi ? "filled" : "outlined"}
                    color={isAi ? "secondary" : "default"}
                    icon={
                      isAi ? (
                        <AutoAwesomeIcon titleAccess="AI suggestion" />
                      ) : (
                        <SearchIcon />
                      )
                    }
                  />
                </li>
              );
            })}
          </Box>
        )}
      </Box>

      {!status.freeMatchAvailable && !status.freeMatchUsed && (
        <Alert severity="info">
          {`Complete ${required}+ profile sections to unlock your free match (${Math.min(
            status.profileSectionsFilled,
            required
          )}/${required} done). `}
          <Link component={NextLink} href="/dashboard/profile">
            Go to my profile
          </Link>
        </Alert>
      )}

      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "stretch", sm: "center" },
          gap: 1.5,
        }}
      >
        <Button
          variant="contained"
          size="large"
          onClick={onStart}
          disabled={running || building || queries.length === 0}
          startIcon={running ? <CircularProgress size={18} color="inherit" /> : <SearchIcon />}
        >
          {running ? "Finding jobs..." : "Find Jobs For Me"}
        </Button>
        {status.freeMatchAvailable && (
          <Chip color="success" label="Free, one time" sx={{ alignSelf: { xs: "flex-start", sm: "center" } }} />
        )}
        <Button onClick={onEditSearches} disabled={running || building}>
          {noQueries ? "Add searches myself" : "Edit searches first"}
        </Button>
      </Box>
      {status.freeMatchAvailable && (
        <Typography variant="caption" color="text.secondary">
          {`Your first match scores up to ${status.freeMatchJobLimit} jobs for free. Later matches are billed per use.`}
        </Typography>
      )}
    </Paper>
  );
}
