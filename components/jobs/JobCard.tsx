"use client";

import React, { useId } from "react";
import NextLink from "next/link";
import { Box, Button, Card, CardActions, CardContent, Chip, Divider, Link, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import UpdateOutlinedIcon from "@mui/icons-material/UpdateOutlined";
import {
  SHORT_DESCRIPTION_NOTE,
  formatJobLocation,
  formatPostedDate,
  formatSalaryEstimate,
  getAgeBucket,
  SHORT_DESCRIPTION_SCORE_NOTE,
  hasShortDescription,
  isScoreFromShortDescription,
} from "@/lib/jobs/jobUtils";
import type { JobListing, JobMatchScore } from "@/types/jobs.types";
import MatchBadge from "./MatchBadge";
import MatchBreakdown from "./MatchBreakdown";
import SalaryDisplay from "./SalaryDisplay";
import SkillBadge from "./SkillBadge";
import SkillProgressBar from "./SkillProgressBar";
import StaleBadge from "./StaleBadge";

/** Missing must-have skills shown as chips before collapsing into "+N more". */
const MAX_MISSING_SKILLS = 5;

export interface JobCardProps {
  /** The listing. `description` is rendered as plain text, never as HTML. */
  job: JobListing;
  /** Stored match result. When set the card shows the dashboard match area; omit it on the public board. */
  match?: JobMatchScore | null;
  /** Render slot for card actions (Tailor, Apply, Save, Hide). Clicks here never trigger `onClick`. */
  actions?: React.ReactNode;
  /** Dims the card (opacity 0.6) and ends the meta line with "Viewed". */
  seen?: boolean;
  /** Shows a "New" chip (dashboard: entered the feed with the latest search and never opened). */
  isNew?: boolean;
  /** Shows a "May be closed" chip whose tooltip gives the posted date and `providerLastSeenAt`. */
  stale?: boolean;
  /** When a provider last returned the posting (`FeedItem.providerLastSeenAt`), for the stale tooltip. */
  providerLastSeenAt?: string;
  /** The user pasted the full description: no "Short description" notes. */
  hasCustomDescription?: boolean;
  /** Shows a "Score may be outdated" chip in the match area. Ignored without `match`. */
  scoreOutdated?: boolean;
  /** Adds a "Re-score" button next to the outdated chip. Clicks never trigger `onClick`. */
  onRescore?: (job: JobListing) => void;
  /** Render slot for state chips (`JobStateChips`), placed in the chip row. */
  stateChips?: React.ReactNode;
  /** Called when the title, or anywhere on the card body, is activated. */
  onClick?: (job: JobListing) => void;
  /** Internal route for the title and card body, rendered as a Next.js link. */
  href?: string;
  /** Reference time for the posting age, defaults to now. */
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

/** Lifts a chip above the stretched title overlay so it receives hover and focus (tooltips). */
const stretchedOverlayExemptSx = { position: "relative", zIndex: 1 } as const;

/**
 * Job listing card for the dashboard and the public board.
 *
 * Under the title, one plain meta line: company · location ("(Remote)" added
 * when the location does not say it) · age · "Viewed". Then the badges (New,
 * state chips, "May be closed") and the salary as plain text, and the first
 * two lines of the description.
 *
 * Without `match` (public mode) it shows the listing only. With `match`
 * (dashboard mode) it adds the match badge, must-have skill coverage, missing
 * skills, the one-sentence fit insight and the expandable score breakdown.
 * The inbox extras (state chips, "May be closed", "Score may be outdated")
 * render only when their props are set, so the public board never shows them.
 * Stacks into a single column below `sm`.
 */
export default function JobCard({
  job,
  match,
  actions,
  seen = false,
  isNew = false,
  stale = false,
  providerLastSeenAt,
  scoreOutdated = false,
  hasCustomDescription = false,
  onRescore,
  stateChips,
  onClick,
  href,
  now,
  sx,
}: JobCardProps) {
  const titleId = useId();
  const salaryEstimate = formatSalaryEstimate(job)?.text ?? null;
  const age = getAgeBucket(job.postedDate, now);
  const meta: React.ReactNode[] = [job.company, formatJobLocation(job)].filter(Boolean);
  if (age) {
    meta.push(
      <time dateTime={job.postedDate} title={formatPostedDate(job.postedDate) ?? undefined}>
        {age.label}
      </time>
    );
  }
  if (seen) meta.push("Viewed");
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
                {meta.map((part, index) => (
                  <React.Fragment key={index}>
                    {index > 0 && " · "}
                    {part}
                  </React.Fragment>
                ))}
              </Typography>
            </Box>
            {match && <MatchBadge score={match.overall} sx={{ flexShrink: 0 }} />}
          </Box>

          {/* Badges, then the salary; the row is left out when it has nothing to show. */}
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, "&:empty": { display: "none" } }}>
            {isNew && <Chip size="small" color="primary" label="New" />}
            {stateChips}
            {stale && (
              <StaleBadge
                postedDate={job.postedDate}
                providerLastSeenAt={providerLastSeenAt}
                expiresAt={job.expiresAt}
                sx={stretchedOverlayExemptSx}
              />
            )}
            <SalaryDisplay
              min={job.salaryMin}
              max={job.salaryMax}
              currency={job.salaryCurrency}
              period={job.salaryPeriod}
              hint={salaryEstimate}
              icon={false}
              sx={salaryEstimate ? stretchedOverlayExemptSx : undefined}
            />
          </Box>

          {job.description && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                whiteSpace: "pre-line",
                overflowWrap: "anywhere",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {job.description}
            </Typography>
          )}
          {hasShortDescription(job) && !hasCustomDescription && (
            <Typography variant="caption" color="text.secondary">
              {SHORT_DESCRIPTION_NOTE}
            </Typography>
          )}
        </Box>

        {match && (
          <>
            <Divider />
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {scoreOutdated && (
                <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
                  <Chip
                    size="small"
                    variant="outlined"
                    color="warning"
                    icon={<UpdateOutlinedIcon />}
                    label="Score may be outdated"
                  />
                  {onRescore && (
                    <Button size="small" variant="text" onClick={() => onRescore(job)}>
                      Re-score
                    </Button>
                  )}
                </Box>
              )}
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
              {isScoreFromShortDescription(job, match, hasCustomDescription) && (
                <Typography variant="caption" color="text.secondary">
                  {SHORT_DESCRIPTION_SCORE_NOTE}
                </Typography>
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
