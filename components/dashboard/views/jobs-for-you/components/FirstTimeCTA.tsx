"use client";

import React, { useId } from "react";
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
import SearchIcon from "@mui/icons-material/Search";
import WorkIcon from "@mui/icons-material/Work";
import { formatCurrency } from "@/lib/formatters";
import { getJobsErrorCode, getJobsErrorMessage, parseInsufficientFunds } from "@/lib/jobs/jobUtils";
import type { SearchStatus } from "@/types/jobs.types";
import InsufficientFundsAlert from "./InsufficientFundsAlert";
import LocationButton, { LOCATION_HINT } from "./LocationButton";
import QueryChip from "./QueryChip";

/** A failed profile build (here, and after the inbox's "Build from my profile"). */
export const BUILD_FAILED_MESSAGE = "Could not build searches from your profile.";

/** A build refused because a build or a suggestion is already running (409 MATCH_IN_PROGRESS): the server's words. */
export const BUILD_BUSY_MESSAGE =
  "A query suggestion or build is already running for this account. Wait for it to finish.";

/** Why building the searches failed, in our words (a failed AI call is a 503: the generic text). */
export function describeBuildError(error: unknown): string {
  if (getJobsErrorCode(error) === "MATCH_IN_PROGRESS") return BUILD_BUSY_MESSAGE;
  return getJobsErrorMessage(error, BUILD_FAILED_MESSAGE);
}

/** A profile build that returned no searches (here, and after the inbox's "Build from my profile"). */
export const NO_PROFILE_SEARCHES_MESSAGE =
  "We could not build searches from your profile yet. Add job titles or skills to your profile, or add searches yourself.";

const NO_REASON = () => null;

export interface FirstTimeCTAProps {
  status: SearchStatus;
  /** The search draft's queries (profile-built on the first visit); null while the draft loads. */
  queries: string[] | null;
  /** True for queries that came from AI (`useSearchDraft().isAi`): they get the sparkle. */
  isAi: (query: string) => boolean;
  /** Why the AI suggested a query (`useSearchDraft().reasonOf`), in its chip's tooltip; null without one. */
  reasonOf?: (query: string) => string | null;
  building: boolean;
  /** Why building the searches failed; null or absent while it did not. */
  buildError?: unknown;
  onRetryBuild: () => void;
  /** The draft's Location (ISO country codes); starting needs at least one. */
  locations: string[];
  onLocationsChange: (locations: string[]) => void;
  /** Starts the search run (with the free match when available). */
  onStart: () => void;
  /** True while the search run is starting or active (also after an F5). */
  running: boolean;
  /** Leaves the CTA to edit the searches by hand. */
  onEditSearches: () => void;
  /**
   * Auto-score's limit per search while it is on: the first search may also
   * score paid jobs, so "free" names only the free match. Null or undefined
   * when it is off or not known yet.
   */
  autoScoreLimitCents?: number | null;
  sx?: SxProps<Theme>;
}

/**
 * First visit: preview of the profile-built searches (the inbox's chips), the
 * Location to search in (the inbox's Location button and popover), the
 * one-click "Find my jobs" (disabled until a country is chosen) and what the
 * search may spend (the free match, and auto-score's limit while it is on).
 */
export default function FirstTimeCTA({
  status,
  queries,
  isAi,
  reasonOf = NO_REASON,
  building,
  buildError = null,
  onRetryBuild,
  locations,
  onLocationsChange,
  onStart,
  running,
  onEditSearches,
  autoScoreLimitCents = null,
  sx,
}: FirstTimeCTAProps) {
  const loading = building || queries === null;
  const list = queries ?? [];
  const buildFailed = buildError !== null;
  // A paid build without the balance for it: the top-up alert, not an error.
  const buildFunds = buildFailed ? parseInsufficientFunds(buildError) : null;
  const noQueries = !loading && !buildFailed && list.length === 0;
  const required = status.profileSectionsRequired;
  const locationHintId = useId();
  const noLocation = locations.length === 0;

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
        {loading && !running && (
          <Box aria-busy sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <Typography variant="body2" color="text.secondary" sx={{ width: "100%" }}>
              Building searches from your profile...
            </Typography>
            {[120, 90, 150].map((width) => (
              <Skeleton key={width} variant="rounded" width={width} height={32} />
            ))}
          </Box>
        )}
        {!loading && buildFunds && <InsufficientFundsAlert info={buildFunds} />}
        {!loading && buildFailed && !buildFunds && (
          <Alert
            severity="error"
            action={
              // Without an account a retry fails the same way: signing in again is the way out.
              getJobsErrorCode(buildError) === "ACCOUNT_NOT_FOUND" ? undefined : (
                <Button color="inherit" size="small" onClick={onRetryBuild}>
                  Try again
                </Button>
              )
            }
          >
            {describeBuildError(buildError)}
          </Alert>
        )}
        {noQueries && (
          <Typography variant="body2" color="text.secondary">
            {NO_PROFILE_SEARCHES_MESSAGE}
          </Typography>
        )}
        {!loading && list.length > 0 && (
          <Box
            component="ul"
            aria-label="Suggested searches"
            sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 1 }}
          >
            {list.map((query) => (
              <li key={query}>
                <QueryChip query={query} fromAi={isAi(query)} reason={isAi(query) ? reasonOf(query) : null} />
              </li>
            ))}
          </Box>
        )}
      </Box>

      <Box>
        <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
          Location
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
          <LocationButton
            locations={locations}
            onChange={onLocationsChange}
            disabled={running || queries === null}
            loading={queries === null}
            variant="outlined"
          />
          {noLocation && queries !== null && (
            <Typography id={locationHintId} variant="body2" color="text.secondary">
              {LOCATION_HINT}
            </Typography>
          )}
        </Box>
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
          disabled={running || loading || list.length === 0 || noLocation}
          aria-describedby={noLocation && queries !== null ? locationHintId : undefined}
          startIcon={running ? <CircularProgress size={18} color="inherit" /> : <SearchIcon />}
        >
          {running ? "Finding jobs..." : "Find my jobs"}
        </Button>
        {status.freeMatchAvailable && (
          <Chip
            color="success"
            label={autoScoreLimitCents === null ? "Free, one time" : `Top ${status.freeMatchJobLimit} free`}
            sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}
          />
        )}
        <Button onClick={onEditSearches} disabled={running || building}>
          {noQueries ? "Add searches myself" : "Edit searches first"}
        </Button>
      </Box>
      {status.freeMatchAvailable && (
        <Typography variant="caption" color="text.secondary">
          {autoScoreLimitCents === null
            ? `Your free match will score the top results (up to ${status.freeMatchJobLimit} jobs). Later matches are billed per use.`
            : `Your free match scores the top ${status.freeMatchJobLimit} jobs. Auto-score then scores more new jobs, up to ${formatCurrency(autoScoreLimitCents)} per search, while you have balance.`}
        </Typography>
      )}
    </Paper>
  );
}
