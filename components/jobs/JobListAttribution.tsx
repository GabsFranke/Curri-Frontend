"use client";

import React from "react";
import { Box, Link, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import type { JobListing } from "@/types/jobs.types";

export interface JobListAttributionProps {
  /** The jobs shown in the list. */
  jobs: ReadonlyArray<Pick<JobListing, "attribution">>;
  sx?: SxProps<Theme>;
}

interface Credit {
  name: string;
  /** The provider's site (origin of its job page URL), or null when that URL is not http(s). */
  href: string | null;
}

/** One credit per provider name among the jobs, in order of appearance. */
function listCredits(jobs: JobListAttributionProps["jobs"]): Credit[] {
  const credits = new Map<string, Credit>();
  for (const { attribution } of jobs) {
    if (!attribution?.name || credits.has(attribution.name)) continue;
    let href: string | null = null;
    try {
      const url = new URL(attribution.url);
      if (url.protocol === "https:" || url.protocol === "http:") href = url.origin;
    } catch {
      // Not an absolute URL: credit the provider by name only.
    }
    credits.set(attribution.name, { name: attribution.name, href });
  }
  return Array.from(credits.values());
}

/**
 * Provider credit under a job list (L4): a small "Remote jobs from
 * Himalayas" line linking to the provider's site, once per provider whose
 * jobs are shown. Renders nothing when no shown job carries an attribution.
 */
export default function JobListAttribution({ jobs, sx }: JobListAttributionProps) {
  const credits = listCredits(jobs);
  if (credits.length === 0) return null;
  return (
    <Box sx={[{ display: "flex", flexWrap: "wrap", columnGap: 2, rowGap: 0.5 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {credits.map(({ name, href }) => (
        <Typography key={name} variant="caption" color="text.secondary">
          {href ? (
            <Link href={href} target="_blank" rel="noopener" underline="hover">
              {`Remote jobs from ${name}`}
            </Link>
          ) : (
            `Remote jobs from ${name}`
          )}
        </Typography>
      ))}
    </Box>
  );
}
