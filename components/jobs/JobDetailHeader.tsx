"use client";

import React from "react";
import { Box, Typography } from "@mui/material";
import type { TypographyProps } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import type { JobListing, JobRequirements } from "@/types/jobs.types";
import CompanyAvatar from "./CompanyAvatar";
import JobFactChips from "./JobFactChips";
import type { SkillMatch } from "./JobSkillChips";

export interface JobDetailHeaderProps {
  job: JobListing;
  /** Id of the title, e.g. for the drawer's `aria-labelledby`. */
  titleId?: string;
  /** Element of the title: h2 in the drawer (default), h1 on the public page. */
  titleComponent?: React.ElementType;
  /** Defaults to h5. */
  titleVariant?: TypographyProps["variant"];
  /** Avatar diameter in px, defaults to 48. */
  avatarSize?: number;
  /** Right of the avatar, e.g. the match badge and a close button. */
  aside?: React.ReactNode;
  /** The job's extracted requirements (dashboard): skill chips after the facts. */
  requirements?: JobRequirements | null;
  /** The user's match: the skills it found in the profile get a check. */
  match?: SkillMatch | null;
  /** The match is outdated: only skills named like the profile skills it credited get a check. */
  matchOutdated?: boolean;
  /** Chips after the facts and before the skills, e.g. "May be closed" and the state chips. */
  chips?: React.ReactNode;
  /** Reference time for the posting age, defaults to now. */
  now?: Date;
  sx?: SxProps<Theme>;
}

/**
 * Top of a job's detail view (drawer and public page): the company avatar
 * with `aside` on its right, then the title, "{company} · {location}" (the
 * location as the provider gives it) and the fact chips.
 */
export default function JobDetailHeader({
  job,
  titleId,
  titleComponent = "h2",
  titleVariant = "h5",
  avatarSize = 48,
  aside,
  requirements,
  match,
  matchOutdated = false,
  chips,
  now,
  sx,
}: JobDetailHeaderProps) {
  const meta = [job.company, (job.location || "").trim()].filter(Boolean).join(" · ");

  return (
    <Box sx={[{ display: "flex", flexDirection: "column", gap: 1.5 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}>
        <CompanyAvatar name={job.company} size={avatarSize} />
        {aside && <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>{aside}</Box>}
      </Box>
      <Box>
        <Typography
          id={titleId}
          component={titleComponent}
          variant={titleVariant}
          sx={{ fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}
        >
          {job.title}
        </Typography>
        {meta && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, overflowWrap: "anywhere" }}>
            {meta}
          </Typography>
        )}
      </Box>
      <JobFactChips
        job={job}
        requirements={requirements}
        match={match}
        matchOutdated={matchOutdated}
        now={now}
        childrenBeforeSkills
      >
        {chips}
      </JobFactChips>
    </Box>
  );
}
