"use client";

import React, { useId } from "react";
import NextLink from "next/link";
import { Box, Button, Card, CardActions, CardContent, Chip, Divider, Link, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import UpdateOutlinedIcon from "@mui/icons-material/UpdateOutlined";
import { SHORT_DESCRIPTION_NOTE, collapseBlankLines, hasShortDescription } from "@/lib/jobs/jobUtils";
import type { JobListing, JobMatchScore, JobRequirements } from "@/types/jobs.types";
import JobFactChips from "./JobFactChips";
import JobSkillChips, { requiredSkills } from "./JobSkillChips";
import MatchBadge from "./MatchBadge";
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
  /** The job's extracted requirements (dashboard): skill chips below the description, the match's skills checked. */
  requirements?: JobRequirements | null;
  /** Render slot for card actions (Tailor, Apply, Save, Hide). Clicks here never trigger `onClick`. */
  actions?: React.ReactNode;
  /** Dims the card (opacity 0.6) and ends the meta line with "Viewed". */
  seen?: boolean;
  /** Kept for API compatibility: the card shows no "New" chip. */
  isNew?: boolean;
  /** Shows a "May be closed" chip whose tooltip gives the posted date and `providerLastSeenAt`. */
  stale?: boolean;
  /** When a provider last returned the posting (`FeedItem.providerLastSeenAt`), for the stale tooltip. */
  providerLastSeenAt?: string;
  /** The user pasted the full description: no "Short description" note. */
  hasCustomDescription?: boolean;
  /**
   * The note under a description that is only the source's short one
   * (`SHORT_DESCRIPTION_NOTE` by default; the dashboard says the job is not
   * scored).
   */
  shortDescriptionNote?: string;
  /** Shows a "Score may be outdated" chip in the match area. Ignored without `match`. */
  scoreOutdated?: boolean;
  /** Adds a "Re-score" button next to the outdated chip. Clicks never trigger `onClick`. */
  onRescore?: (job: JobListing) => void;
  /** Render slot for state chips (`JobStateChips`), placed in the first chip row after the facts. */
  stateChips?: React.ReactNode;
  /** Called when the title, or anywhere on the card outside its controls, is activated. */
  onClick?: (job: JobListing) => void;
  /** Internal route for the title and the card around it, rendered as a Next.js link. */
  href?: string;
  /** Reference time for the posting age chip, defaults to now. */
  now?: Date;
  /**
   * Covers the card on a translucent backdrop, above its title link and
   * actions (e.g. the "Did you apply?" panel). The card under it is inert
   * and not dimmed.
   */
  overlay?: React.ReactNode;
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
 * stretches over the whole card (the `Card` is its positioned ancestor), so
 * a click anywhere on the card opens the job, and a middle or ctrl click on
 * a public card opens it in a new tab. The controls and the chips with a MUI
 * tooltip sit above the overlay ({@link stretchedOverlayExemptSx}) and do
 * only their own action; a native `title` under the overlay (a missing
 * skill's) is not shown. Keyboard focus on the title outlines the whole card.
 */
const stretchedTitleSx = {
  // Not positioned itself (MUI's button Link is), so its overlay reaches the card.
  position: "static",
  color: "text.primary",
  font: "inherit",
  textAlign: "left",
  verticalAlign: "baseline",
  // The Card's radius (theme.shape.borderRadius).
  "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: 1 },
  "&:focus-visible": { outline: "none" },
  // Drawn inside the overlay: the Card clips its overflow, so a ring outside it would not show.
  "&:focus-visible::after": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" },
} as const;

/** Lifts a control or a chip with a tooltip above the stretched title overlay, so it receives clicks, hover and focus. */
const stretchedOverlayExemptSx = { position: "relative", zIndex: 1 } as const;

/** The skills row, below the description. Its plain chips open the job like the facts; "+N" (a tooltip) sits above. */
const skillsRowSx = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 } as const;

/**
 * Job listing card for the dashboard and the public board.
 *
 * Under the title, one plain meta line: company · location (as the provider
 * gives it) · "Viewed". Then one chip row: the facts (`JobFactChips`: age,
 * Remote, experience, job type, salary), "May be closed" and the state
 * chips; the first four lines of the description and its short-description
 * note; then the skills the job asks for (`JobSkillChips`), in a row of
 * their own when the requirements are known. The whole card opens the job
 * (`onClick`, `href`), except its controls.
 *
 * Without `match` (public mode) it shows the listing only. With `match`
 * (dashboard mode) it adds the match badge, must-have skill coverage, missing
 * skills and the one-sentence fit insight (the score breakdown is the
 * drawer's).
 * The inbox extras (state chips, "May be closed", "Score may be outdated")
 * render only when their props are set, so the public board never shows them.
 * Stacks into a single column below `sm`. `overlay` covers the card's own
 * area, not the page.
 */
export default function JobCard({
  job,
  match,
  requirements,
  actions,
  seen = false,
  stale = false,
  providerLastSeenAt,
  scoreOutdated = false,
  hasCustomDescription = false,
  shortDescriptionNote = SHORT_DESCRIPTION_NOTE,
  onRescore,
  stateChips,
  onClick,
  href,
  now,
  overlay,
  sx,
}: JobCardProps) {
  const titleId = useId();
  const meta = [job.company, (job.location || "").trim()].filter(Boolean);
  if (seen) meta.push("Viewed");
  const handleClick = onClick ? () => onClick(job) : undefined;
  const covered = Boolean(overlay);
  const dimmed = seen && !covered;
  // Blank lines would spend some of the four lines; a blank description shows nothing.
  const description = job.description ? collapseBlankLines(job.description) : "";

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
          position: "relative",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          opacity: dimmed ? 0.6 : 1,
          transition: "opacity 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease",
          "&:hover": { borderColor: "primary.main", boxShadow: 2 },
        },
        // Hover or keyboard focus undims a seen card. Focus that returns to the title when
        // the drawer closes after a click is not :focus-visible, so the card stays dimmed.
        // Two rules: a browser without :has() drops that one only and still undims on hover.
        dimmed && { "&:hover": { opacity: 1 }, "&:has(:focus-visible)": { opacity: 1 } },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <CardContent inert={covered} sx={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 1.5 }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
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
                {meta.join(" · ")}
              </Typography>
            </Box>
            {match && <MatchBadge score={match.overall} sx={{ flexShrink: 0 }} />}
          </Box>

          <JobFactChips job={job} requirements={requirements} now={now} showSkills={false}>
            {stale && (
              <StaleBadge
                postedDate={job.postedDate}
                providerLastSeenAt={providerLastSeenAt}
                expiresAt={job.expiresAt}
                sx={stretchedOverlayExemptSx}
              />
            )}
            {stateChips}
          </JobFactChips>

          {description && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                whiteSpace: "pre-line",
                overflowWrap: "anywhere",
                display: "-webkit-box",
                WebkitLineClamp: 4,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {description}
            </Typography>
          )}
          {hasShortDescription(job) && !hasCustomDescription && (
            <Typography variant="caption" color="text.secondary">
              {shortDescriptionNote}
            </Typography>
          )}
          {requiredSkills(requirements).length > 0 && (
            <Box role="group" aria-label="Skills" sx={skillsRowSx}>
              <JobSkillChips requirements={requirements} match={match} matchOutdated={scoreOutdated} />
            </Box>
          )}
        </Box>

        {match && (
          <>
            <Divider />
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                // The must-have bar is positioned, so it would sit above the title's overlay and swallow the click.
                "& .MuiLinearProgress-root": { pointerEvents: "none" },
              }}
            >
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
                    <Button size="small" variant="text" onClick={() => onRescore(job)} sx={stretchedOverlayExemptSx}>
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
            </Box>
          </>
        )}
      </CardContent>

      {actions && (
        <CardActions
          inert={covered}
          disableSpacing
          // The slot's content sits above the overlay; the padding around it opens the job.
          sx={{ px: 2, pb: 2, pt: 0, flexWrap: "wrap", gap: 1, "& > *": stretchedOverlayExemptSx }}
        >
          {actions}
        </CardActions>
      )}

      {covered && (
        <Box
          sx={(theme) => ({
            position: "absolute",
            inset: 0,
            zIndex: 2,
            display: "flex",
            p: 2,
            overflowY: "auto",
            bgcolor: alpha(theme.palette.background.paper, 0.8),
            backdropFilter: "blur(3px)",
          })}
        >
          {/* Auto margins centre the panel and keep its top reachable when it is taller than the card. */}
          <Box sx={{ m: "auto", width: "100%", display: "flex", justifyContent: "center" }}>{overlay}</Box>
        </Box>
      )}
    </Card>
  );
}
