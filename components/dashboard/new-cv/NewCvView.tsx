"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, Divider } from "@mui/material";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import FlowLayout from "@/components/ui/patterns/FlowLayout";
import { NEW_CV_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import { useCardScoring } from "@/components/dashboard/views/jobs-for-you/hooks/useCardScoring";
import { useMatchRuns } from "@/components/dashboard/views/jobs-for-you/hooks/useMatchRuns";
import { usePostingDetail } from "@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail";
import { useSearchStatus } from "@/components/dashboard/views/jobs-for-you/hooks/useSearchStatus";
import { JOB_NOT_FOUND_MESSAGE, getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import type { MatchRun } from "@/types/jobs.types";
import PasteStep from "./PasteStep";
import ScoredJob from "./ScoredJob";
import TailorStep from "./TailorStep";

export interface NewCvViewProps {
  /** A saved or scored job to start from (`?postingId=`); null starts from a pasted posting. */
  postingId: string | null;
}

/** A bordered panel for the job and its tailoring, like a card. */
const panelSx = {
  display: "flex",
  flexDirection: "column",
  gap: 2.5,
  p: { xs: 2, sm: 2.5 },
  border: 1,
  borderColor: "divider",
  bgcolor: "background.paper",
} as const;

/**
 * The job of the New CV page and its Tailor step. The job's score is read
 * from `GET postings/:postingId` and followed like a job card's: the run
 * that holds it (`scoringRunId`, or the one its Score queued) is polled
 * through the scoring queue, and the job is read again as the run scores
 * it and when it ends.
 */
function PostingSteps({ postingId }: { postingId: string }) {
  const { item, error, notFound, refresh } = usePostingDetail(postingId);
  const { status, refresh: refreshStatus } = useSearchStatus();
  const [finishedRun, setFinishedRun] = useState<MatchRun | null>(null);

  const holdsPosting = useCallback((run: MatchRun) => run.postingIds.includes(postingId), [postingId]);
  const { adopt, follow } = useMatchRuns({
    onProgress: (run) => {
      if (holdsPosting(run)) void refresh();
    },
    onFinished: (run) => {
      if (!holdsPosting(run)) return;
      setFinishedRun(run);
      void refresh();
      // A free score was used: the next Score says how many are left.
      void refreshStatus();
    },
  });
  const scoring = useCardScoring({
    onQueued: (response) => {
      setFinishedRun(null);
      follow(response.run);
    },
  });

  // A job that waits or scores (pasted just now, or scored elsewhere): follow its run.
  const scoringRunId = item?.scoring ? (item.scoringRunId ?? null) : null;
  useEffect(() => {
    if (scoringRunId) adopt(scoringRunId);
  }, [scoringRunId, adopt]);

  if (notFound) {
    return (
      <EmptyState
        icon={<WorkOutlineIcon />}
        title={JOB_NOT_FOUND_MESSAGE}
        description="Paste the job posting to score it and tailor a CV for it."
        action={{ label: "Paste a posting", href: NEW_CV_PATH }}
      />
    );
  }
  if (!item) {
    if (error) {
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void refresh()}>
              Retry
            </Button>
          }
        >
          {getJobsErrorMessage(error, "Could not load this job. Please try again.")}
        </Alert>
      );
    }
    return <CircularProgress aria-label="Loading the job" sx={{ alignSelf: "center" }} />;
  }

  return (
    <Box sx={[panelSx, (theme) => ({ borderRadius: `${theme.tokens.radius.lg}px` })]}>
      <ScoredJob
        item={item}
        onScore={() => void scoring.score(item)}
        requesting={scoring.isRequesting(postingId)}
        error={scoring.errorOf(postingId)}
        finishedRun={finishedRun}
        freeScoresLeft={status?.freeScoresLeft ?? 0}
      />
      <Divider />
      <TailorStep item={item} />
    </Box>
  );
}

/**
 * The New CV page (`FlowLayout`): paste a job posting, score it like a job
 * card (match ring and requirement chips), then tailor a CV for it through
 * the existing generation flow, which opens the new CV's workspace with the
 * chat showing its progress. With `postingId` (a saved or scored job, e.g.
 * from a job card's Tailor CV) the paste step is skipped.
 */
export default function NewCvView({ postingId }: NewCvViewProps) {
  return (
    <Box sx={{ height: "100%", overflowY: "auto", bgcolor: "background.default" }}>
      <FlowLayout
        header={
          <PageHeader
            title="New CV"
            description="Paste any job posting, from our board or anywhere else. Curri scores it against your profile, then tailors a CV."
          />
        }
      >
        {postingId ? <PostingSteps postingId={postingId} /> : <PasteStep />}
      </FlowLayout>
    </Box>
  );
}
