"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Box, Button, CircularProgress, Typography, type AlertColor } from "@mui/material";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import InsightsIcon from "@mui/icons-material/Insights";
import AddToChatButton from "@/components/ui/AddToChatButton";
import MatchRing from "@/components/ui/MatchRing";
import JobRequirementChips, { requirementChipEntries } from "@/components/jobs/JobRequirementChips";
import OutdatedScoreChip from "@/components/jobs/OutdatedScoreChip";
import { CardScoreErrorLine } from "@/components/dashboard/views/jobs-for-you/components/CardScoreButton";
import type { JobsT } from "@/components/dashboard/views/jobs-for-you/jobsT";
import type { JobsText } from "@/lib/jobs/jobsText";
import { useJobsText } from "@/lib/jobs/useJobsText";
import { englishJobsT } from "@/components/dashboard/views/jobs-for-you/jobsT";
import { describeMatchRun } from "@/components/dashboard/views/jobs-for-you/components/RunProgressBanner";
import type { CardScoreError } from "@/components/dashboard/views/jobs-for-you/hooks/useCardScoring";
import { shownSummary } from "@/lib/jobs/jobUtils";
import type { CvT } from "@/components/dashboard/cv-management/cvText";
import type { FeedItem, MatchRun } from "@/types/jobs.types";

/** What a score costs, as a job card's Score says it: free while free scores are left, else the usual cost. */
export const scoreCostText = (freeScoresLeft: number, t: JobsT = englishJobsT): string =>
  freeScoresLeft > 0 ? t("cardScore.freeTooltip", { count: freeScoresLeft }) : t("cardScore.tooltip");

/** The translators the page's status line needs: the `cv`, `jobsForYou` and `jobs` ones. */
export interface ScoreStatusText {
  cv: CvT;
  jobsForYou: JobsT;
  jobs: JobsText;
}

/** The colour of a finished run's summary: muted when it went well, the status colour when not. */
const RUN_SUMMARY_COLOR: Record<AlertColor, string> = {
  success: "text.secondary",
  info: "text.secondary",
  warning: "warning.text",
  error: "error.text",
};

/**
 * A run as far as one job goes: a run that held more jobs is cut down to
 * this one (scored when it was not skipped and its score is current), and
 * the run's charge, which is for every job, is left out.
 */
function runOfJob(run: MatchRun, item: FeedItem): MatchRun {
  if (run.postingIds.length <= 1) return run;
  const skipped = run.skipped.filter((posting) => posting.postingId === item.postingId);
  const scored = skipped.length === 0 && item.match !== null && !item.scoreOutdated ? 1 : 0;
  return { ...run, postingIds: [item.postingId], total: 1, scored, skipped, charge: null };
}

/** What the page says of the job's score: that it waits or scores, else how the run that scored it here ended. */
export interface ScoreStatus {
  message: string;
  /** Waiting or scoring: the line shows a spinner. */
  busy: boolean;
  color: string;
}

/** The job's `ScoreStatus`, or null when there is nothing to say. */
export function scoreStatusOf(
  item: FeedItem,
  requesting: boolean,
  finishedRun: MatchRun | null,
  { cv, jobsForYou, jobs }: ScoreStatusText
): ScoreStatus | null {
  if (requesting || item.scoring) {
    return {
      message: item.scoring === "queued" ? jobsForYou("cardScore.queuedTooltip") : cv("scoredJob.scoring"),
      busy: true,
      color: "text.secondary",
    };
  }
  if (!finishedRun) return null;
  const summary = describeMatchRun(runOfJob(finishedRun, item), item.job.title || null, jobsForYou, jobs);
  return { message: summary.message, busy: false, color: RUN_SUMMARY_COLOR[summary.severity] };
}

/** A place focus is moved to from code: no ring of its own. */
const focusTargetSx = { "&:focus": { outline: "none" } } as const;

export interface ScoredJobProps {
  item: FeedItem;
  /** Scores the job (`POST postings/:postingId/score`); offered while it has no score and can be scored. */
  onScore: () => void;
  /** The score request is on its way. */
  requesting: boolean;
  /** Why the last score request failed. */
  error: CardScoreError | null;
  /** `scoreStatusOf` the job; the page's status region, mounted before the job loaded, reads it out. */
  status: ScoreStatus | null;
  /** Free scores left (`search-status`): Score is free while any are; null while they load. */
  freeScoresLeft: number | null;
}

/**
 * The job the New CV page tailors for, shown as a scored job card shows it:
 * the title, company and location, the match ring, each requirement met,
 * partial or missing, and the judge's sentence. While the job has no score
 * it offers Score with its cost (free while free scores are left), then
 * says it waits or scores; once the run ends, what it cost. Add to chat
 * makes the job the chat's context. Focus moves to the job's title when the
 * step mounts and when Score goes away, and to the error when Score fails.
 */
export default function ScoredJob({ item, onScore, requesting, error, status, freeScoresLeft }: ScoredJobProps) {
  const t = useTranslations("cv.scoredJob");
  const tJobsForYou = useTranslations("jobsForYou");
  const jobs = useJobsText();
  const { job, match } = item;
  const title = job.title || t("jobFallback");
  const meta = [job.company, (job.location || "").trim()].filter(Boolean).join(" · ");
  const entries = requirementChipEntries(match);
  const summary = shownSummary(match, item.outdatedReason);
  const busy = requesting || Boolean(item.scoring);
  // Kept while the request is on its way (aria-disabled), so focus stays on it.
  const offerScore = !match && !item.scoring && item.scorable !== false;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const offeredRef = useRef(offerScore);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    // Score went away (the job waits or scores now): focus stays on the job instead of the page.
    if (offeredRef.current && !offerScore && document.activeElement === document.body) headingRef.current?.focus();
    offeredRef.current = offerScore;
  }, [offerScore]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  return (
    <Box component="section" aria-label={t("job")} sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto", alignItems: "start", gap: 1.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            ref={headingRef}
            tabIndex={-1}
            variant="h6"
            component="h2"
            sx={{ overflowWrap: "anywhere", ...focusTargetSx }}
          >
            {title}
          </Typography>
          {meta && (
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                overflowWrap: "anywhere"
              }}>
              {meta}
            </Typography>
          )}
        </Box>
        {match && <MatchRing score={match.overall} />}
        <AddToChatButton
          item={{
            id: `job-${item.postingId}`,
            type: "job",
            data: {
              jobTitle: job.title || undefined,
              companyName: job.company || undefined,
              jobDescription: item.customDescription || job.description,
              jobPostUrl: job.url || undefined,
            },
            label: job.title || job.company || t("jobFallback"),
          }}
        />
      </Box>

      {entries.length > 0 && (
        <Box role="group" aria-label={t("requirements")} sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}>
          <JobRequirementChips entries={entries} max={entries.length} />
        </Box>
      )}
      {match && item.scoreOutdated && !busy && (
        <Box>
          <OutdatedScoreChip reason={item.outdatedReason} />
        </Box>
      )}
      {summary && (
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
          <FactCheckOutlinedIcon fontSize="small" aria-hidden sx={{ mt: 0.25, color: "primary.text" }} />
          <Typography variant="body2">{summary}</Typography>
        </Box>
      )}

      {status && (
        // Read out by the page's status region (mounted before the job loaded), not here.
        <Box aria-hidden sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {status.busy && <CircularProgress size={16} />}
          <Typography variant="body2" sx={{ color: status.color }}>
            {status.message}
          </Typography>
        </Box>
      )}

      {offerScore && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
          <Button
            variant="outlined"
            aria-disabled={requesting || undefined}
            startIcon={requesting ? <CircularProgress size={18} color="inherit" /> : <InsightsIcon fontSize="small" />}
            onClick={() => {
              if (!requesting) onScore();
            }}
          >
            {t("scoreJob")}
          </Button>
          {freeScoresLeft !== null && (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {scoreCostText(freeScoresLeft, tJobsForYou)}
            </Typography>
          )}
        </Box>
      )}
      {!match && !busy && item.scorable === false && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {jobs.t("shortDescriptionNotScored")}
        </Typography>
      )}
      {error && !busy && !match && (
        <Box ref={errorRef} tabIndex={-1} sx={focusTargetSx}>
          <CardScoreErrorLine error={error} />
        </Box>
      )}
    </Box>
  );
}
