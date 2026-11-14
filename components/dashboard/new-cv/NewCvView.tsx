"use client";

import { useLocale, useTranslations } from "next-intl";
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, Divider } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import WorkOutlineIcon from "@mui/icons-material/WorkOutlined";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import FlowLayout from "@/components/ui/patterns/FlowLayout";
import { NEW_CV_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import { getPathname } from "@/i18n/navigation";
import { useCardScoring } from "@/components/dashboard/views/jobs-for-you/hooks/useCardScoring";
import { useMatchRuns } from "@/components/dashboard/views/jobs-for-you/hooks/useMatchRuns";
import { usePostingDetail } from "@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail";
import { useSearchStatus } from "@/components/dashboard/views/jobs-for-you/hooks/useSearchStatus";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { MatchRun } from "@/types/jobs.types";
import PasteStep from "./PasteStep";
import ScoredJob, { scoreStatusOf } from "./ScoredJob";
import TailorStep from "./TailorStep";

export interface NewCvViewProps {
  /** A saved or scored job to start from (`?postingId=`); null starts from a pasted posting. */
  postingId: string | null;
  /** The scoring run a paste queued for the job (`&runId=`), followed from the start. */
  runId?: string | null;
  /** The template to start with (`?templateId=`, from a template's Use this template). */
  templateId?: string | null;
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
 * that holds it (`runId` from the paste, `scoringRunId`, or the one its
 * Score queued) is polled through the scoring queue, and the job is read
 * again as the run scores it and when it ends. The status region is
 * mounted before the job loads, so its first message is read out.
 */
function PostingSteps({ postingId, runId, templateId }: { postingId: string; runId: string | null; templateId: string | null }) {
  const t = useTranslations("cv.newCv");
  const tCv = useTranslations("cv");
  const tJobsForYou = useTranslations("jobsForYou");
  const jobs = useJobsText();
  const locale = useLocale();
  const { item, error, notFound, refresh } = usePostingDetail(postingId);
  const { status: searchStatus, refresh: refreshStatus } = useSearchStatus();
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

  // The run the paste queued, followed whatever the job's state reads (a fast run may have ended already).
  useEffect(() => {
    if (runId) adopt(runId);
  }, [runId, adopt]);

  // A job that waits or scores (pasted just now, or scored elsewhere): follow its run.
  const scoringRunId = item?.scoring ? (item.scoringRunId ?? null) : null;
  useEffect(() => {
    if (scoringRunId) adopt(scoringRunId);
  }, [scoringRunId, adopt]);

  const requesting = scoring.isRequesting(postingId);
  const scoreStatus = item ? scoreStatusOf(item, requesting, finishedRun, { cv: tCv, jobsForYou: tJobsForYou, jobs }) : null;

  let steps: React.ReactNode;
  if (notFound) {
    steps = (
      <EmptyState
        icon={<WorkOutlineIcon />}
        title={jobs.t("errors.jobNotFound")}
        description={t("pasteDescription")}
        action={{ label: t("pasteAction"), href: getPathname({ href: NEW_CV_PATH, locale }) }}
      />
    );
  } else if (!item && error) {
    steps = (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void refresh()}>
            {t("retry")}
          </Button>
        }
      >
        {getJobsErrorMessage(error, t("loadFailed"), jobs)}
      </Alert>
    );
  } else if (!item) {
    steps = <CircularProgress aria-label={t("loadingJob")} sx={{ alignSelf: "center" }} />;
  } else {
    steps = (
      <Box sx={[panelSx, (theme) => ({ borderRadius: `${theme.tokens.radius.lg}px` })]}>
        <ScoredJob
          item={item}
          onScore={() => void scoring.score(item)}
          requesting={requesting}
          error={scoring.errorOf(postingId)}
          status={scoreStatus}
          freeScoresLeft={searchStatus ? (searchStatus.freeScoresLeft ?? 0) : null}
        />
        <Divider />
        <TailorStep item={item} initialTemplateId={templateId} />
      </Box>
    );
  }

  return (
    <>
      <Box role="status" sx={visuallyHidden}>
        {scoreStatus?.message}
      </Box>
      {steps}
    </>
  );
}

/**
 * The New CV page (`FlowLayout`): paste a job posting, score it like a job
 * card (match ring and requirement chips), then tailor a CV for it through
 * the existing generation flow, which opens the new CV's workspace with the
 * chat showing its progress. With `postingId` (a saved or scored job, e.g.
 * from a job card's Tailor CV) the paste step is skipped.
 */
export default function NewCvView({ postingId, runId = null, templateId = null }: NewCvViewProps) {
  const t = useTranslations("cv.newCv");
  return (
    <Box sx={{ height: "100%", overflowY: "auto", bgcolor: "background.default" }}>
      <FlowLayout
        header={
          <PageHeader
            title={t("title")}
            description={
              postingId
                ? t("descriptionPosting")
                : t("descriptionPaste")
            }
          />
        }
      >
        {postingId ? <PostingSteps postingId={postingId} runId={runId} templateId={templateId} /> : <PasteStep templateId={templateId} />}
      </FlowLayout>
    </Box>
  );
}
