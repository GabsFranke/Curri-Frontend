"use client";

import React, { useId } from "react";
import { Link as LocaleLink } from "@/i18n/navigation";
import { Box, Button, Card, CardActions, CardContent, Chip, Divider, Link, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import { collapseBlankLines, hasShortDescription, shownSummary } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { JobListing, JobMatchScore, JobRequirements, ScoreOutdatedReason } from "@/types/jobs.types";
import JobFactChips from "./JobFactChips";
import MatchRing from "@/components/ui/MatchRing";
import JobRequirementChips, { requirementChipEntries } from "./JobRequirementChips";
import JobSkillChips, { skillChipEntries } from "./JobSkillChips";
import OutdatedScoreChip from "./OutdatedScoreChip";
import { isPlainClick } from "./plainClick";
import StaleBadge from "./StaleBadge";

export interface JobCardProps {
  /** The listing. `description` is rendered as plain text, never as HTML. */
  job: JobListing;
  /** Stored match result. When set the card shows the dashboard match area; omit it on the public board. */
  match?: JobMatchScore | null;
  /**
   * The job's extracted requirements (dashboard): skill chips below the
   * description, all plain until a match checked them (then the match's own
   * requirements show, met ones checked).
   */
  requirements?: JobRequirements | null;
  /** Render slot for card actions (Tailor, Apply, Save, Hide). Clicks here never trigger `onClick`. */
  actions?: React.ReactNode;
  /** Dims the card (opacity 0.6) and ends the meta line with "Viewed". */
  seen?: boolean;
  /** Kept for API compatibility: the card shows no "New" chip. */
  isNew?: boolean;
  /** Shows a "May be closed" chip whose tooltip gives the posted date. */
  stale?: boolean;
  /** The user pasted the full description: no "Short description" note. */
  hasCustomDescription?: boolean;
  /**
   * The note under a description that is only the source's short one
   * (the "Short description" message by default; the dashboard says the job is
   * not scored).
   */
  shortDescriptionNote?: string;
  /** Shows a "Score may be outdated" chip in the match area (`scoreNotice`). Ignored without `match`. */
  scoreOutdated?: boolean;
  /** Why the score may be outdated: the chip's tooltip. A score from an earlier version shows no summary (`shownSummary`). */
  outdatedReason?: ScoreOutdatedReason | null;
  /** A run holds the scored job (queued or scoring): "Updating..." in the match area instead. Ignored without `match`. */
  updating?: boolean;
  /** Adds a "Re-score" button next to the outdated chip. Clicks never trigger `onClick`. */
  onRescore?: (job: JobListing) => void;
  /** Render slot for state chips (`JobStateChips`), placed in the first chip row after the facts. */
  stateChips?: React.ReactNode;
  /**
   * Called when the title, or anywhere on the card outside its controls, is
   * activated. With `href`, only a plain left click calls it, and the link
   * then does not navigate (the job opens in place); a middle, ctrl, cmd or
   * shift click is left to the browser.
   */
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
  /**
   * Render slot at the top of the card, above the title (the stack bar of
   * `JobCardStack`). Clicks here never trigger `onClick`; inert with the rest
   * of the card under `overlay`.
   */
  header?: React.ReactNode;
  /** The title's element: `h3` by default; a repeated copy of a card (a marquee's loop) uses a non-heading one. */
  titleComponent?: React.ElementType;
  sx?: SxProps<Theme>;
}

/**
 * The title is the card's only primary control; its `::after` overlay
 * stretches over the whole card (the `Card` is its positioned ancestor), so
 * a click anywhere on the card opens the job, and a middle or ctrl click on
 * a public card opens it in a new tab. The controls and the chips with a MUI
 * tooltip sit above the overlay ({@link stretchedOverlayExemptSx}) and do
 * only their own action. Keyboard focus on the title outlines the whole card.
 */
const stretchedTitleSx = (theme: Theme) =>
  ({
    // Not positioned itself (MUI's button Link is), so its overlay reaches the card.
    position: "static",
    color: "text.primary",
    font: "inherit",
    textAlign: "left",
    verticalAlign: "baseline",
    // The card's radius.
    "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: `${theme.tokens.radius.lg}px` },
    "&:focus-visible": { outline: "none" },
    // Drawn inside the overlay: the Card clips its overflow, so a ring outside it would not show.
    "&:focus-visible::after": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" },
  }) as const;

/** Lifts a control or a chip with a tooltip above the stretched title overlay, so it receives clicks, hover and focus. */
const stretchedOverlayExemptSx = { position: "relative", zIndex: 1 } as const;

/** The skills (or requirements) row, below the description. Its chips open the job like the facts; "+N" (a tooltip) sits above. */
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
 * (dashboard mode) it adds the match ring (`MatchRing`: Strong match, Good
 * match or Stretch) beside the title, requirement chips in place of the
 * skill chips (`JobRequirementChips`: each requirement met or missing, the
 * experience partial when the judge found it close) and the one-sentence
 * summary, none for a score from an earlier version, which keeps the plain
 * skill chips (the checklist itself is the drawer's).
 * The inbox extras (state chips, "May be closed", "Score may be outdated",
 * "Updating...") render only when their props are set, so the public board
 * never shows them.
 * `overlay` covers the card's own
 * area, not the page. `header` (a stack bar) sits on top, above the title.
 */
export default function JobCard({
  job,
  match,
  requirements,
  actions,
  seen = false,
  stale = false,
  scoreOutdated = false,
  updating = false,
  outdatedReason = null,
  hasCustomDescription = false,
  shortDescriptionNote,
  onRescore,
  stateChips,
  onClick,
  href,
  now,
  overlay,
  header,
  titleComponent = "h3",
  sx,
}: JobCardProps) {
  const titleId = useId();
  const text = useJobsText();
  const { t } = text;
  const meta = [job.company, (job.location || "").trim()].filter(Boolean);
  if (seen) meta.push(t("card.viewed"));
  const handleClick = onClick ? () => onClick(job) : undefined;
  const covered = Boolean(overlay);
  const dimmed = seen && !covered;
  // Blank lines would spend some of the four lines; a blank description shows nothing.
  const description = job.description ? collapseBlankLines(job.description) : "";
  const summary = shownSummary(match, outdatedReason);
  // A score that judged requirements shows them; an unscored job (or an older score) its skills.
  const requirementEntries = requirementChipEntries(match, text);
  const scoredRow = requirementEntries.length > 0;
  const skillsRow = !scoredRow && skillChipEntries(requirements, match).length > 0;

  let title: React.ReactNode = job.title;
  if (href) {
    const handleLinkClick = onClick
      ? (event: React.MouseEvent) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          onClick(job);
        }
      : undefined;
    title = (
      <Link component={LocaleLink} href={href} onClick={handleLinkClick} underline="hover" sx={stretchedTitleSx}>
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
        },
        (theme: Theme) => ({
          borderRadius: `${theme.tokens.radius.lg}px`,
          borderColor: "divider",
          bgcolor: "background.paper",
          transition: ["opacity", "border-color", "box-shadow"]
            .map((property) => `${property} ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`)
            .join(", "),
          "&:hover": { borderColor: theme.palette.primary.line, boxShadow: theme.tokens.shadow.sm },
        }),
        // Hover or keyboard focus undims a seen card. Focus that returns to the title when
        // the drawer closes after a click is not :focus-visible, so the card stays dimmed.
        // Two rules: a browser without :has() drops that one only and still undims on hover.
        dimmed && { "&:hover": { opacity: 1 }, "&:has(:focus-visible)": { opacity: 1 } },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {header && (
        // Above the title link's overlay, so its controls get clicks, hover and focus.
        <Box inert={covered} sx={stretchedOverlayExemptSx}>
          {header}
        </Box>
      )}
      <CardContent inert={covered} sx={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 1.5 }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
          <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "start", gap: 1.5 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography
                id={titleId}
                component={titleComponent}
                variant="subtitle1"
                sx={{ fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}
              >
                {title}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: "text.secondary",
                  overflowWrap: "anywhere"
                }}>
                {meta.join(" · ")}
              </Typography>
            </Box>
            {match && <MatchRing score={match.overall} />}
          </Box>

          <JobFactChips job={job} requirements={requirements} now={now} showSkills={false}>
            {stale && (
              <StaleBadge
                postedDate={job.postedDate}
                expiresAt={job.expiresAt}
                sx={stretchedOverlayExemptSx}
              />
            )}
            {stateChips}
          </JobFactChips>

          {description && (
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                whiteSpace: "pre-line",
                overflowWrap: "anywhere",
                display: "-webkit-box",
                WebkitLineClamp: 4,
                WebkitBoxOrient: "vertical",
                overflow: "hidden"
              }}>
              {description}
            </Typography>
          )}
          {hasShortDescription(job) && !hasCustomDescription && (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {shortDescriptionNote ?? t("shortDescriptionNote")}
            </Typography>
          )}
          {scoredRow && (
            <Box role="group" aria-label={t("card.requirements")} sx={skillsRowSx}>
              <JobRequirementChips entries={requirementEntries} />
            </Box>
          )}
          {skillsRow && (
            <Box role="group" aria-label={t("card.skills")} sx={skillsRowSx}>
              <JobSkillChips requirements={requirements} match={match} />
            </Box>
          )}
        </Box>

        {match && (
          <>
            <Divider />
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {updating ? (
                <Box>
                  <Chip size="small" variant="outlined" icon={<AutorenewIcon />} label={t("card.updating")} />
                </Box>
              ) : (
                scoreOutdated && (
                  <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
                    <OutdatedScoreChip reason={outdatedReason} />
                    {onRescore && (
                      <Button size="small" variant="text" onClick={() => onRescore(job)} sx={stretchedOverlayExemptSx}>
                        {t("card.rescore")}
                      </Button>
                    )}
                  </Box>
                )
              )}
              {summary && (
                <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                  <FactCheckOutlinedIcon fontSize="small" aria-hidden sx={{ mt: 0.25, color: "primary.text" }} />
                  <Typography variant="body2">{summary}</Typography>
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
