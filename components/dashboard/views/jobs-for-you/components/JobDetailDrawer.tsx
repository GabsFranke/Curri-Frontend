"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  LinearProgress,
  Link,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import UpdateOutlinedIcon from "@mui/icons-material/UpdateOutlined";
import {
  AgeBadge,
  JobStateChips,
  MatchBadge,
  MatchBreakdown,
  SalaryDisplay,
  SkillBadge,
  StaleBadge,
} from "@/components/jobs";
import { describeExperience, formatTimeZones, getEligibility } from "@/lib/jobs/jobFilters";
import {
  EXCHANGE_RATES_CREDIT,
  SHORT_DESCRIPTION_NOTE,
  SHORT_DESCRIPTION_SCORE_NOTE,
  formatConvertedSalary,
  getJobsErrorMessage,
  hasShortDescription,
  isHttpUrl,
  isScoreFromShortDescription,
} from "@/lib/jobs/jobUtils";
import type { FeedItem, JobListing, JobMatchScore } from "@/types/jobs.types";
import { usePostingDetail } from "../hooks/usePostingDetail";

export interface JobDetailDrawerProps {
  /** Posting to show (the URL `job` param); null closes the drawer. */
  postingId: string | null;
  /** The card's feed item (snippet description), shown until the detail arrives. */
  fallback?: FeedItem;
  onClose: () => void;
  /** Marks the posting seen; called once the posting shows while it is unseen. */
  onSeen: (postingId: string) => void;
  /** The posting is not in the user's feed (404); the caller explains and closes the drawer. */
  onNotFound: (postingId: string) => void;
  /** Action row for the posting (Tailor, Apply, Score, Save, Hide or Unhide). */
  renderActions: (item: FeedItem) => React.ReactNode;
}

const listResetSx = { listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 } as const;

/** Countries named in "Who can apply" before the rest collapse into "and N more". */
export const ELIGIBLE_COUNTRIES_PREVIEW = 6;

/** "Candidates in Argentina, Brazil and 30 more" with a toggle for the full list. */
function CandidatesIn({ countries }: { countries: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const hidden = countries.length - ELIGIBLE_COUNTRIES_PREVIEW;
  if (hidden <= 0) return <>{`Candidates in ${countries.join(", ")}`}</>;
  const shown = expanded ? countries : countries.slice(0, ELIGIBLE_COUNTRIES_PREVIEW);
  return (
    <>
      {`Candidates in ${shown.join(", ")} `}
      <Link
        component="button"
        type="button"
        variant="body2"
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
        sx={{ verticalAlign: "baseline" }}
      >
        {expanded ? "Show fewer" : `and ${hidden} more`}
      </Link>
    </>
  );
}

/**
 * Who can apply to a remote posting (L3) and the time zones it accepts, as a
 * small definition list; nothing for on-site postings without time zones.
 */
function Eligibility({ job }: { job: JobListing }) {
  const eligibility = getEligibility(job);
  const timeZones = formatTimeZones(job.timezoneRestrictions);
  if (!eligibility && !timeZones) return null;

  let whoCanApply: React.ReactNode = null;
  if (eligibility?.scope === "worldwide") whoCanApply = "Anyone, worldwide";
  else if (eligibility?.scope === "restricted") whoCanApply = <CandidatesIn countries={eligibility.countries} />;
  else if (eligibility?.scope === "unknown") whoCanApply = "Not stated";

  const termSx = { typography: "body2", fontWeight: 600, color: "text.secondary" } as const;
  const detailSx = { typography: "body2", m: 0, overflowWrap: "anywhere" } as const;
  return (
    <Box
      component="dl"
      sx={{ m: 0, display: "grid", gridTemplateColumns: "max-content minmax(0, 1fr)", columnGap: 1.5, rowGap: 0.5 }}
    >
      {whoCanApply && (
        <>
          <Box component="dt" sx={termSx}>
            Who can apply
          </Box>
          <Box component="dd" sx={detailSx}>
            {whoCanApply}
          </Box>
        </>
      )}
      {timeZones && (
        <>
          <Box component="dt" sx={termSx}>
            Time zones
          </Box>
          <Box component="dd" sx={detailSx}>
            {timeZones}
          </Box>
        </>
      )}
    </Box>
  );
}

function SkillList({ label, skills, variant }: { label: string; skills: string[]; variant: "matched" | "missing" }) {
  if (skills.length === 0) return null;
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
        {label}
      </Typography>
      <Box component="ul" aria-label={label} sx={listResetSx}>
        {skills.map((skill, index) => (
          <li key={`${skill}-${index}`}>
            <SkillBadge skill={skill} variant={variant} />
          </li>
        ))}
      </Box>
    </Box>
  );
}

function MatchSection({
  match,
  outdated,
  shortDescription,
}: {
  match: JobMatchScore;
  outdated: boolean;
  /** The score rests on a short excerpt of the description. */
  shortDescription: boolean;
}) {
  return (
    <Box component="section" aria-label="Match" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        <MatchBadge score={match.overall} />
        {outdated && (
          <Chip
            size="small"
            variant="outlined"
            color="warning"
            icon={<UpdateOutlinedIcon />}
            label="Score may be outdated"
          />
        )}
      </Box>
      {match.fitInsight && (
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
          <LightbulbOutlinedIcon fontSize="small" color="primary" aria-hidden sx={{ mt: 0.25 }} />
          <Typography variant="body2">{match.fitInsight}</Typography>
        </Box>
      )}
      {shortDescription && (
        <Typography variant="caption" color="text.secondary">
          {SHORT_DESCRIPTION_SCORE_NOTE}
        </Typography>
      )}
      <SkillList label="Matched must-have skills" skills={match.matchedMustHaveSkills} variant="matched" />
      <SkillList label="Missing must-have skills" skills={match.missingMustHaveSkills} variant="missing" />
      <SkillList label="Matched nice-to-have skills" skills={match.matchedNiceToHaveSkills} variant="matched" />
      <SkillList label="Missing nice-to-have skills" skills={match.missingNiceToHaveSkills} variant="missing" />
      <MatchBreakdown breakdown={match.breakdown} defaultExpanded />
    </Box>
  );
}

function DetailContent({
  item,
  titleId,
  renderActions,
}: {
  item: FeedItem;
  titleId: string;
  renderActions: (item: FeedItem) => React.ReactNode;
}) {
  const { job } = item;
  const location = job.location || (job.isRemote ? "Remote" : "");
  const experience = describeExperience(job);
  // Provider credit (L4): "View on {name}" opens the provider's job page.
  const attribution = job.attribution ?? null;
  const originalUrl = attribution && isHttpUrl(attribution.url) ? attribution.url : job.url;
  const salaryInUsd = formatConvertedSalary(job);

  return (
    <>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Typography id={titleId} variant="h6" component="h2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
          {job.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          {[job.company, location].filter(Boolean).join(" · ")}
        </Typography>
        {experience && (
          <Typography variant="body2" color="text.secondary">
            {experience}
          </Typography>
        )}
        <Eligibility key={item.postingId} job={job} />
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}>
          <JobStateChips state={item.state} />
          {item.isStale && (
            <StaleBadge
              postedDate={job.postedDate}
              providerLastSeenAt={item.providerLastSeenAt}
              expiresAt={job.expiresAt}
            />
          )}
          <AgeBadge postedDate={job.postedDate} />
          {job.isRemote && <Chip size="small" variant="outlined" label="Remote" />}
          <SalaryDisplay min={job.salaryMin} max={job.salaryMax} currency={job.salaryCurrency} />
        </Box>
        {salaryInUsd && (
          <Typography variant="caption" color="text.secondary">
            {`${salaryInUsd} · `}
            <Link href={EXCHANGE_RATES_CREDIT.href} target="_blank" rel="noopener" underline="hover">
              {EXCHANGE_RATES_CREDIT.label}
            </Link>
          </Typography>
        )}
      </Box>

      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>{renderActions(item)}</Box>
      {(isHttpUrl(originalUrl) || attribution) && (
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.25 }}>
          {isHttpUrl(originalUrl) && (
            <Link
              href={originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              underline="hover"
              sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
            >
              {attribution ? `View on ${attribution.name}` : "View original posting"}
              <OpenInNewIcon fontSize="inherit" aria-hidden />
            </Link>
          )}
          {attribution && (
            <Typography variant="caption" color="text.secondary">
              {`Job data from ${attribution.name}`}
            </Typography>
          )}
        </Box>
      )}

      <Divider />
      {item.match ? (
        <MatchSection
          match={item.match}
          outdated={item.scoreOutdated}
          shortDescription={isScoreFromShortDescription(job, item.match)}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">
          Not scored yet. Score this job to see how well you fit it.
        </Typography>
      )}

      <Divider />
      <Box component="section" aria-labelledby={`${titleId}-description`}>
        <Typography id={`${titleId}-description`} variant="subtitle2" component="h3" sx={{ mb: 1 }}>
          Job description
        </Typography>
        {hasShortDescription(job) && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
            {SHORT_DESCRIPTION_NOTE}
          </Typography>
        )}
        <Typography variant="body2" sx={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
          {job.description || "No description provided."}
        </Typography>
      </Box>
    </>
  );
}

/**
 * Job detail drawer, opened while the URL has `job=<postingId>` (D10): full
 * description (plain text, never HTML), company, location, seniority and
 * years of experience, who can apply and the accepted time zones, salary,
 * age, "May be closed", state chips, the match breakdown with insight and
 * skills, the job actions and a link to the original posting ("View on
 * {provider}" with "Job data from {provider}" when the provider asks for
 * credit). Showing an unseen posting marks it seen. Anchored right, full
 * width below `sm`.
 */
export default function JobDetailDrawer({
  postingId,
  fallback,
  onClose,
  onSeen,
  onNotFound,
  renderActions,
}: JobDetailDrawerProps) {
  const titleId = useId();
  const { item, error, notFound, isLoading, refresh } = usePostingDetail(postingId, fallback);
  // Keeps the last posting on screen while the drawer slides out.
  const lastItemRef = useRef<FeedItem | null>(null);
  if (item) lastItemRef.current = item;
  const shown = item ?? (postingId === null ? lastItemRef.current : null);

  const unseenId = item && item.state.seenAt === null ? item.postingId : null;
  useEffect(() => {
    if (unseenId) onSeen(unseenId);
  }, [unseenId, onSeen]);

  useEffect(() => {
    if (postingId && notFound) onNotFound(postingId);
  }, [postingId, notFound, onNotFound]);

  return (
    <Drawer
      anchor="right"
      open={postingId !== null}
      onClose={onClose}
      slotProps={{
        paper: {
          role: "dialog",
          "aria-labelledby": shown ? titleId : undefined,
          "aria-label": shown ? undefined : "Job details",
          sx: { width: { xs: "100%", sm: 560 }, maxWidth: "100%" },
        },
      }}
    >
      {isLoading && shown && <LinearProgress aria-label="Loading the full posting" />}
      <Box sx={{ display: "flex", justifyContent: "flex-end", px: 1, pt: 1 }}>
        <IconButton onClick={onClose} aria-label="Close job details">
          <CloseIcon />
        </IconButton>
      </Box>
      <Box sx={{ px: { xs: 2, sm: 3 }, pb: 4, display: "flex", flexDirection: "column", gap: 2.5 }}>
        {shown ? (
          <DetailContent item={shown} titleId={titleId} renderActions={renderActions} />
        ) : error && !notFound ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void refresh()}>
                Try again
              </Button>
            }
          >
            {getJobsErrorMessage(error, "Could not load this job. Please try again.")}
          </Alert>
        ) : (
          postingId !== null && (
            <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
              <CircularProgress aria-label="Loading the job" />
            </Box>
          )
        )}
      </Box>
    </Drawer>
  );
}
