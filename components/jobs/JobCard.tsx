"use client";

import React, { useId } from "react";
import NextLink from "next/link";
import { Box, Card, CardActions, CardContent, Chip, Divider, Link, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import type { JobListing, JobMatchScore } from "@/types/jobs.types";
import AgeBadge from "./AgeBadge";
import JobSourceBadge from "./JobSourceBadge";
import MatchBadge from "./MatchBadge";
import MatchBreakdown from "./MatchBreakdown";
import SalaryDisplay from "./SalaryDisplay";
import SkillBadge from "./SkillBadge";
import SkillProgressBar from "./SkillProgressBar";

/** Missing must-have skills shown as chips before collapsing into "+N more". */
const MAX_MISSING_SKILLS = 5;

export interface JobCardProps {
  /** The listing. `description` is rendered as plain text, never as HTML. */
  job: JobListing;
  /** Stored match result. When set the card shows the dashboard match area; omit it on the public board. */
  match?: JobMatchScore | null;
  /** Render slot for card actions (Tailor, Apply, Save, Hide). Clicks here never trigger `onClick`. */
  actions?: React.ReactNode;
  /** Dims the card (opacity 0.6) and shows a "Viewed" label. */
  seen?: boolean;
  /** Shows a "New" chip (posted since the previous visit). */
  isNew?: boolean;
  /** Called when the title, or anywhere on the card body, is activated. */
  onClick?: (job: JobListing) => void;
  /** Internal route for the title and card body, rendered as a Next.js link. */
  href?: string;
  /** Reference time for the age badge, defaults to now. */
  now?: Date;
  sx?: SxProps<Theme>;
}

const listResetSx = {
  listStyle: "none",
  p: 0,
  m: 0,
  display: "flex",
  flexWrap: "wrap",
  gap: 0.75,
} as const;

/**
 * The title is the card's only primary control; its `::after` overlay
 * stretches over the card body, so the whole body is clickable while the
 * match area and the actions stay independent controls.
 */
const stretchedTitleSx = {
  color: "text.primary",
  font: "inherit",
  textAlign: "left",
  verticalAlign: "baseline",
  "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: 1 },
  "&:focus-visible": { outline: "none" },
  "&:focus-visible::after": { outline: "2px solid", outlineColor: "primary.main" },
} as const;

/**
 * Job listing card for the dashboard and the public board.
 *
 * Without `match` (public mode) it shows the listing only. With `match`
 * (dashboard mode) it adds the match badge, must-have skill coverage, missing
 * skills, the one-sentence fit insight and the expandable score breakdown.
 * Stacks into a single column below `sm`.
 */
export default function JobCard({
  job,
  match,
  actions,
  seen = false,
  isNew = false,
  onClick,
  href,
  now,
  sx,
}: JobCardProps) {
  const titleId = useId();
  const location = job.location || (job.isRemote ? "Remote" : "");
  const handleClick = onClick ? () => onClick(job) : undefined;

  let title: React.ReactNode = job.title;
  if (href) {
    title = (
      <Link component={NextLink} href={href} onClick={handleClick} underline="hover" sx={stretchedTitleSx}>
        {job.title}
      </Link>
    );
  } else if (handleClick) {
    title = (
      <Link component="button" type="button" onClick={handleClick} underline="hover" sx={stretchedTitleSx}>
        {job.title}
      </Link>
    );
  }

  const missingSkills = match?.missingMustHaveSkills ?? [];
  const shownMissing = missingSkills.slice(0, MAX_MISSING_SKILLS);
  const matchedCount = match?.matchedMustHaveSkills.length ?? 0;

  return (
    <Card
      variant="outlined"
      component="article"
      aria-labelledby={titleId}
      data-seen={seen || undefined}
      sx={[
        {
          height: "100%",
          display: "flex",
          flexDirection: "column",
          opacity: seen ? 0.6 : 1,
          transition: "opacity 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease",
          "&:hover": { borderColor: "primary.main", boxShadow: 2 },
        },
        seen && { "&:hover, &:focus-within": { opacity: 1 } },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <CardContent sx={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 1.5 }}>
        <Box sx={{ position: "relative", display: "flex", flexDirection: "column", gap: 1 }}>
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 1,
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography
                id={titleId}
                component="h3"
                variant="subtitle1"
                sx={{ fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}
              >
                {title}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                {[job.company, location].filter(Boolean).join(" · ")}
              </Typography>
            </Box>
            {match && <MatchBadge score={match.overall} sx={{ flexShrink: 0 }} />}
          </Box>

          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}>
            {isNew && <Chip size="small" color="primary" label="New" />}
            <AgeBadge postedDate={job.postedDate} now={now} />
            {job.isRemote && <Chip size="small" variant="outlined" label="Remote" />}
            <JobSourceBadge source={job.source} sourceTags={job.sourceTags} />
            {seen && (
              <Chip
                size="small"
                variant="outlined"
                icon={<VisibilityOutlinedIcon />}
                label="Viewed"
                sx={{ color: "text.secondary" }}
              />
            )}
            <SalaryDisplay min={job.salaryMin} max={job.salaryMax} currency={job.salaryCurrency} />
          </Box>

          {job.description && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                whiteSpace: "pre-line",
                overflowWrap: "anywhere",
                display: "-webkit-box",
                WebkitLineClamp: 3,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {job.description}
            </Typography>
          )}
        </Box>

        {match && (
          <>
            <Divider />
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              <SkillProgressBar
                matched={matchedCount}
                total={matchedCount + missingSkills.length}
                label="must-have skills"
              />
              {shownMissing.length > 0 && (
                <Box>
                  <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
                    Missing skills
                  </Typography>
                  <Box component="ul" aria-label="Missing must-have skills" sx={listResetSx}>
                    {shownMissing.map((skill, index) => (
                      <li key={`${skill}-${index}`}>
                        <SkillBadge skill={skill} variant="missing" />
                      </li>
                    ))}
                    {missingSkills.length > shownMissing.length && (
                      <li>
                        <Chip size="small" label={`+${missingSkills.length - shownMissing.length} more`} />
                      </li>
                    )}
                  </Box>
                </Box>
              )}
              {match.fitInsight && (
                <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                  <LightbulbOutlinedIcon fontSize="small" color="primary" aria-hidden sx={{ mt: 0.25 }} />
                  <Typography variant="body2">{match.fitInsight}</Typography>
                </Box>
              )}
              <MatchBreakdown breakdown={match.breakdown} />
            </Box>
          </>
        )}
      </CardContent>

      {actions && (
        <CardActions disableSpacing sx={{ px: 2, pb: 2, pt: 0, flexWrap: "wrap", gap: 1 }}>
          {actions}
        </CardActions>
      )}
    </Card>
  );
}
