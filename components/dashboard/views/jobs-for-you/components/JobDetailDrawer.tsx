"use client";

import React, { useEffect, useId, useRef } from "react";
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
import { describeExperience } from "@/lib/jobs/jobFilters";
import { getJobsErrorMessage, isHttpUrl } from "@/lib/jobs/jobUtils";
import type { FeedItem, JobMatchScore } from "@/types/jobs.types";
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

function MatchSection({ match, outdated }: { match: JobMatchScore; outdated: boolean }) {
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
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}>
          <JobStateChips state={item.state} />
          {item.isStale && <StaleBadge postedDate={job.postedDate} providerLastSeenAt={item.providerLastSeenAt} />}
          <AgeBadge postedDate={job.postedDate} />
          {job.isRemote && <Chip size="small" variant="outlined" label="Remote" />}
          <SalaryDisplay min={job.salaryMin} max={job.salaryMax} currency={job.salaryCurrency} />
        </Box>
      </Box>

      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>{renderActions(item)}</Box>
      {isHttpUrl(job.url) && (
        <Link
          href={job.url}
          target="_blank"
          rel="noopener noreferrer"
          underline="hover"
          sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, alignSelf: "flex-start" }}
        >
          View original posting
          <OpenInNewIcon fontSize="inherit" aria-hidden />
        </Link>
      )}

      <Divider />
      {item.match ? (
        <MatchSection match={item.match} outdated={item.scoreOutdated} />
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
 * years of experience, salary, age, "May be closed", state chips, the match
 * breakdown with insight and skills, the job actions and a link to the
 * original posting. Showing an unseen posting marks it seen. Anchored right,
 * full width below `sm`.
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
