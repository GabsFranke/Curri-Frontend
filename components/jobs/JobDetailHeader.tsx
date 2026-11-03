"use client";

import React from "react";
import { Box, Typography } from "@mui/material";
import type { TypographyProps } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import type { JobListing, JobRequirements } from "@/types/jobs.types";
import CompanyTile from "./CompanyTile";
import JobFactChips from "./JobFactChips";
import type { SkillMatch } from "./JobSkillChips";

export interface JobDetailHeaderProps {
  job: JobListing;
  /** Id of the title, e.g. for `aria-labelledby`. */
  titleId?: string;
  /** Element of the title: h2 by default, h1 on the public page. */
  titleComponent?: React.ElementType;
  /** Defaults to h5. */
  titleVariant?: TypographyProps["variant"];
  /** The job's extracted requirements (dashboard): skill chips after the facts. */
  requirements?: JobRequirements | null;
  /** The user's match: its checklist's skills show, those it found in the profile with a check. */
  match?: SkillMatch | null;
  /** Chips after the facts and before the skills, e.g. "May be closed" and the state chips. */
  chips?: React.ReactNode;
  /** Reference time for the posting age, defaults to now. */
  now?: Date;
  sx?: SxProps<Theme>;
}

/**
 * Top of the public job page: the title, then the company tile before
 * "{company} · {location}" (the location as the provider gives it), then the
 * fact chips.
 */
export default function JobDetailHeader({
  job,
  titleId,
  titleComponent = "h2",
  titleVariant = "h5",
  requirements,
  match,
  chips,
  now,
  sx,
}: JobDetailHeaderProps) {
  const meta = [job.company, (job.location || "").trim()].filter(Boolean).join(" · ");

  return (
    <Box sx={[{ display: "flex", flexDirection: "column", gap: 1.5 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Typography
        id={titleId}
        component={titleComponent}
        variant={titleVariant}
        sx={{ fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}
      >
        {job.title}
      </Typography>
      {meta && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {job.company && <CompanyTile name={job.company} />}
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              overflowWrap: "anywhere"
            }}>
            {meta}
          </Typography>
        </Box>
      )}
      <JobFactChips
        job={job}
        requirements={requirements}
        match={match}
        now={now}
        childrenBeforeSkills
      >
        {chips}
      </JobFactChips>
    </Box>
  );
}
