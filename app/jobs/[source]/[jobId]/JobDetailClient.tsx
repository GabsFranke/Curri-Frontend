"use client";

import React from "react";
import NextLink from "next/link";
import { Box, Button, Chip, Container, Divider, Link, Paper, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import type { JobListing } from "@/types/jobs.types";
import { AgeBadge, SalaryDisplay } from "@/components/jobs";
import {
  SHORT_DESCRIPTION_NOTE,
  hasShortDescription,
  isHttpUrl,
  toSchemaOrgEmploymentType,
} from "@/lib/jobs/jobUtils";
import { SIGN_UP_HREF } from "../../jobsRoutes";

export interface JobDetailClientProps {
  /** The listing with its full plain-text description. */
  job: JobListing;
}

/** `FULLTIME` to "Full time", via the schema.org mapping. */
function formatEmploymentType(employmentType: string | undefined): string | null {
  const type = toSchemaOrgEmploymentType(employmentType);
  if (!type) return null;
  const words = type.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Public job detail: full description as text (a source's short excerpt is
 * noted as such), apply link and the sign-up CTA. A provider that asks for
 * credit (L4) gets "View on {name}" (its job page) and a "Job data from
 * {name}" caption.
 */
export default function JobDetailClient({ job }: JobDetailClientProps) {
  const attribution = job.attribution ?? null;
  // Only http(s) links are rendered; anything else from a provider is dropped.
  const attributionUrl = attribution && isHttpUrl(attribution.url) ? attribution.url : null;
  const applyUrl = attributionUrl ?? (isHttpUrl(job.url) ? job.url : null);
  const employmentType = formatEmploymentType(job.employmentType);
  const location = job.location || (job.isRemote ? "Remote" : "");

  return (
    <Container maxWidth="md" component="article" sx={{ py: { xs: 3, md: 5 } }}>
      <Link
        component={NextLink}
        href="/jobs"
        underline="hover"
        sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, mb: 3 }}
      >
        <ArrowBackIcon fontSize="small" aria-hidden />
        Back to jobs
      </Link>

      <Typography variant="h4" component="h1" sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>
        {job.title}
      </Typography>
      <Typography variant="h6" component="p" color="text.secondary" sx={{ mt: 0.5, overflowWrap: "anywhere" }}>
        {[job.company, location].filter(Boolean).join(" · ")}
      </Typography>

      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 2 }}>
        <AgeBadge postedDate={job.postedDate} />
        {job.isRemote && <Chip size="small" variant="outlined" label="Remote" />}
        {employmentType && <Chip size="small" variant="outlined" label={employmentType} />}
        <SalaryDisplay min={job.salaryMin} max={job.salaryMax} currency={job.salaryCurrency} period={job.salaryPeriod} />
      </Box>

      <Box sx={{ mt: 3 }}>
        {applyUrl ? (
          <Button
            variant="contained"
            size="large"
            href={applyUrl}
            target="_blank"
            rel="nofollow noopener noreferrer"
            endIcon={<OpenInNewIcon />}
          >
            {attribution ? `View on ${attribution.name}` : "Apply on employer site"}
          </Button>
        ) : (
          <Typography variant="body2" color="text.secondary">
            This listing has no apply link. Search for the role on the employer&apos;s site.
          </Typography>
        )}
        {attribution && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
            {`Job data from ${attribution.name}`}
          </Typography>
        )}
      </Box>

      <Paper
        variant="outlined"
        sx={{
          mt: 4,
          p: { xs: 2, sm: 3 },
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "center" },
          gap: 2,
          borderColor: "primary.main",
        }}
      >
        <AutoAwesomeIcon color="primary" aria-hidden />
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
            See how your profile matches
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Get a match score, the skills you are missing and a CV tailored to this role.
          </Typography>
        </Box>
        <Button variant="contained" href={SIGN_UP_HREF} sx={{ flexShrink: 0 }}>
          Sign up free
        </Button>
      </Paper>

      <Divider sx={{ my: 4 }} />

      <Typography variant="h6" component="h2" sx={{ fontWeight: 600, mb: 2 }}>
        Job description
      </Typography>
      {hasShortDescription(job) && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
          {SHORT_DESCRIPTION_NOTE}
        </Typography>
      )}
      {job.description ? (
        <Typography variant="body1" sx={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
          {job.description}
        </Typography>
      ) : (
        <Typography variant="body1" color="text.secondary">
          No description was provided for this listing.
        </Typography>
      )}
    </Container>
  );
}
