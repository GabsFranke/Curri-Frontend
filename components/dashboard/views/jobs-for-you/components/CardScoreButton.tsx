"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link as NextLink } from "@/i18n/navigation";
import { Box, Button, CircularProgress, Tooltip, Typography } from "@mui/material";
import InsightsIcon from "@mui/icons-material/Insights";
import PostAddIcon from "@mui/icons-material/PostAdd";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { PROFILE_PATH, needsFullDescription } from "@/lib/jobs/jobUtils";
import type { FeedItem } from "@/types/jobs.types";
import type { CardScoreError } from "../hooks/useCardScoring";
import { englishJobsT } from "../jobsT";
import { BILLING_PATH } from "./InsufficientFundsAlert";

// English, from the message file, for callers outside the area and the tests (`cardScore.*`).
export const CARD_SCORE_TOOLTIP = englishJobsT("cardScore.tooltip");
export const cardFreeScoreTooltip = (left: number) => englishJobsT("cardScore.freeTooltip", { count: left });
export const CARD_QUEUED_TOOLTIP = englishJobsT("cardScore.queuedTooltip");
export const CARD_ADD_DESCRIPTION_TOOLTIP = englishJobsT("cardScore.addDescriptionTooltip");

/** A job's own Score (no dialog) and its state, for its card and its drawer. */
export interface CardScoring {
  onScore: (item: FeedItem) => void;
  /** The request is on its way. */
  requesting?: boolean;
  /** Why the last try did not queue the job. */
  error?: CardScoreError | null;
  /**
   * In Score's place for a job that only has a short description (it cannot
   * be scored): "Add description", which opens the dialog to paste the full
   * description and score the job. Without it, nothing shows there.
   */
  onAddDescription?: (item: FeedItem) => void;
  /** The dialog `onAddDescription` opened for this job is open: closing it without queueing forgets the press. */
  describing?: boolean;
  /** Free scores left: while any are, Score is free and its description says how many. */
  freeScoresLeft?: number;
}

export interface CardScoreButtonProps extends CardScoring {
  item: FeedItem;
}

/** Out of the layout but read by screen readers. */
const visuallyHiddenSx = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

/**
 * The job's own Score and, in the same place, its state in the scoring
 * queue (from the feed's `scoring`): one button that keeps focus from the
 * click to the match, reading "Score" (its tooltip gives the usual cost, or
 * that it is free while free scores are left),
 * then "Queued" (tooltip "Waiting to be scored") or "Scoring..." with a
 * small spinner, inactive (`aria-disabled`) while the job waits or scores.
 * A polite status that is there before the change says "Queued" and
 * "Scoring", only after a press of this button: a bulk run turns many cards
 * at once and they stay quiet. Icon only below `sm`, so the card's actions
 * keep one row.
 * Nothing for a scored job that is not being scored again (Re-score is the
 * dialog's). A job that cannot be scored (`scorable` false) shows "Add
 * description" in the same button when its description is only the
 * source's short one (`onAddDescription`), else nothing.
 */
export function CardScoreState({
  item,
  onScore,
  requesting = false,
  onAddDescription,
  describing = false,
  freeScoresLeft = 0,
}: CardScoreButtonProps) {
  const t = useTranslations("jobsForYou");
  const { scoring } = item;
  // This button queued the job: its states are said until the job settles (or the request is refused,
  // or the Add description dialog closes without queueing it).
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    if (!requesting && !scoring && !describing) setPressed(false);
  }, [requesting, scoring, describing]);
  if (!scoring && item.match) return null;
  const addDescription = !scoring && !requesting && item.scorable === false;
  if (addDescription && (!onAddDescription || !needsFullDescription(item))) return null;
  const actionable = !scoring && !requesting;

  let label = t("cardScore.score");
  let name = t("cardScore.scoreThisJob");
  const scoreTooltip = freeScoresLeft > 0 ? t("cardScore.freeTooltip", { count: freeScoresLeft }) : t("cardScore.tooltip");
  let tooltip = requesting ? "" : scoreTooltip;
  let icon = requesting ? <CircularProgress size={14} color="inherit" /> : <InsightsIcon fontSize="small" />;
  if (addDescription) {
    label = t("cardScore.addDescription");
    name = t("cardScore.addDescriptionName");
    tooltip = t("cardScore.addDescriptionTooltip");
    icon = <PostAddIcon fontSize="small" />;
  } else if (scoring === "queued") {
    label = t("cardScore.queued");
    name = t("cardScore.queued");
    tooltip = t("cardScore.queuedTooltip");
    icon = <ScheduleIcon fontSize="small" />;
  } else if (scoring === "scoring") {
    label = t("cardScore.scoringLabel");
    name = t("cardScore.scoring");
    tooltip = "";
    icon = <CircularProgress size={14} color="inherit" />;
  }

  return (
    <>
      <Tooltip title={tooltip} describeChild>
        <Button
          size="small"
          variant="text"
          aria-label={name}
          aria-disabled={actionable ? undefined : true}
          onClick={
            !actionable
              ? undefined
              : addDescription
                ? () => {
                    // Save and score queues it through this button: its states are said, as after Score.
                    setPressed(true);
                    onAddDescription?.(item);
                  }
                : () => {
                    setPressed(true);
                    onScore(item);
                  }
          }
          startIcon={icon}
          sx={[
            {
              minWidth: { xs: 0, sm: 64 },
              "& .MuiButton-startIcon": { mr: { xs: 0, sm: 1 }, ml: { xs: 0, sm: -0.5 } },
            },
            !actionable && {
              color: "text.secondary",
              cursor: "default",
              "&:hover": { bgcolor: "transparent" },
            },
          ]}
        >
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            {label}
          </Box>
        </Button>
      </Tooltip>
      <Box component="span" role="status" sx={visuallyHiddenSx}>
        {!pressed ? "" : scoring === "queued" ? t("cardScore.queued") : scoring === "scoring" ? t("cardScore.scoring") : ""}
      </Box>
    </>
  );
}

/**
 * Why a job's own Score failed, under its action row: "Not enough balance."
 * with Add balance, an empty profile with Go to my profile, and the like.
 */
export function CardScoreErrorLine({ error }: { error: CardScoreError }) {
  const t = useTranslations("jobsForYou");
  return (
    <Box
      role="alert"
      sx={{ width: "100%", display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, color: "error.main" }}
    >
      <Typography variant="body2" component="span">
        {error.message}
      </Typography>
      {error.addBalance && (
        <Button component={NextLink} href={BILLING_PATH} size="small" sx={{ minWidth: 0 }}>
          {t("cardScore.addBalance")}
        </Button>
      )}
      {error.profileLink && (
        <Button component={NextLink} href={PROFILE_PATH} size="small" sx={{ minWidth: 0 }}>
          {t("cardScore.goToProfile")}
        </Button>
      )}
    </Box>
  );
}
