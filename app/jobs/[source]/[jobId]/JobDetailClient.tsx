"use client";

import React, { useId } from "react";
import NextLink from "next/link";
import { Box, Button, Container, Link, Paper, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import type { JobListing } from "@/types/jobs.types";
import { JobDescriptionText, JobDetailHeader, JobFactsGrid } from "@/components/jobs";
import { SHORT_DESCRIPTION_NOTE, hasShortDescription, isHttpUrl } from "@/lib/jobs/jobUtils";
import { SIGN_UP_HREF } from "../../jobsRoutes";

export interface JobDetailClientProps {
  /** The listing with its full plain-text description. */
  job: JobListing;
}

/**
 * Public job detail, with the drawer's header, key facts and description
 * (`JobDetailHeader`, `JobFactsGrid`, `JobDescriptionText`): the full
 * description as text (a source's short excerpt is noted as such), the apply
 * link and the sign-up CTA. A provider that asks for credit (L4) gets "View
 * on {name}" (its job page) and a "Job data from {name}" caption.
 */
export default function JobDetailClient({ job }: JobDetailClientProps) {
  const attribution = job.attribution ?? null;
  // Only http(s) links are rendered; anything else from a provider is dropped.
  const attributionUrl = attribution && isHttpUrl(attribution.url) ? attribution.url : null;
  const applyUrl = attributionUrl ?? (isHttpUrl(job.url) ? job.url : null);
  const descriptionId = useId();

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

      <JobDetailHeader job={job} titleComponent="h1" titleVariant="h3" avatarSize={56} />

      <Box sx={{ mt: 3 }}>
        {applyUrl ? (
          <Button
            variant="contained"
            size="large"
            href={applyUrl}
            target="_blank"
            // A credited source link must be followable and keep the referrer (provider terms).
            rel={attribution ? "noopener" : "nofollow noopener noreferrer"}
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

      <JobFactsGrid job={job} sx={{ mt: 4 }} />

      <Paper
        variant="outlined"
        sx={{
          mt: 5,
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

      <Box component="section" aria-labelledby={descriptionId} sx={{ mt: 5 }}>
        <Typography id={descriptionId} variant="h6" component="h2" sx={{ fontWeight: 600, mb: 2 }}>
          Job description
        </Typography>
        {hasShortDescription(job) && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1.5 }}>
            {SHORT_DESCRIPTION_NOTE}
          </Typography>
        )}
        {job.description ? (
          <JobDescriptionText text={job.description} headingComponent="h3" sx={{ fontSize: "1rem" }} />
        ) : (
          <Typography variant="body1" color="text.secondary">
            No description was provided for this listing.
          </Typography>
        )}
      </Box>
    </Container>
  );
}
