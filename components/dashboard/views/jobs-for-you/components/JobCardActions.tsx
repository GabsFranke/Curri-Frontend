"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { Box, Button } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import InsightsIcon from "@mui/icons-material/Insights";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import type { FeedItem } from "@/types/jobs.types";
import { useJobsAccess } from "../context/JobsAccessContext";
import AddJobToChatButton from "./AddJobToChatButton";
import ApplyButton, { type ApplyButtonProps } from "./ApplyButton";
import { CardScoreErrorLine, CardScoreState, type CardScoring } from "./CardScoreButton";
import HideButton from "./HideButton";
import { LockedButton, LockedIconButton } from "./LockedControls";
import MarkAppliedButton from "./MarkAppliedButton";
import SaveJobButton from "./SaveJobButton";
import TailorCvButton from "./TailorCvButton";
import UnhideButton from "./UnhideButton";

export interface JobCardActionsProps {
  item: FeedItem;
  /**
   * Persists the bookmark. Reject on failure: the button rolls back and
   * shows the error. Not needed for a visitor of the public board (Save is
   * locked).
   */
  onToggleSave?: (item: FeedItem, nextSaved: boolean) => Promise<void>;
  /** Optimistic "Not interested" (and its undo). Shown only while the job is not hidden. */
  onHide?: (item: FeedItem) => void;
  /** Optimistic unhide. Shown only while the job is hidden. */
  onUnhide?: (item: FeedItem) => void;
  /** Apply opened the posting of a job not applied to yet: the caller shows its "Did you apply?" panel. */
  onApply?: ApplyButtonProps["onApply"];
  /**
   * "Mark as applied" of a job not applied to yet: the caller shows its "Did
   * you apply?" panel as for Apply, with no posting opened. Shown with
   * `onUnmarkApplied`.
   */
  onMarkApplied?: (item: FeedItem) => void;
  /** "Mark as not applied" of an applied job (optimistic). */
  onUnmarkApplied?: (item: FeedItem) => void;
  /** This job's "Did you apply?" panel is open (focus returns to the button that opened it when it closes). */
  applyPanelOpen?: boolean;
  /**
   * Shows "Re-score this job" for a scored job (or, without `scoring`, "Score
   * this job" for an unscored one); the caller opens the score dialog.
   */
  onRescore?: (item: FeedItem) => void;
  /** The job's own Score for an unscored job (no dialog), and its queued or scoring state. */
  scoring?: CardScoring;
  /** Apply first and contained, the single primary action (the drawer); cards lead with Tailor CV. */
  primaryApply?: boolean;
  /** After Add to Chat added the job and opened the chat (the drawer closes, so the chat shows). */
  onAddedToChat?: () => void;
}

/**
 * Action row rendered in the `actions` slot of a dashboard `JobCard` and in the
 * job drawer: Tailor CV (or Open tailored CV and New CV), Apply, Score (an
 * unscored job, at once) or its Queued or Scoring state, Re-score (a scored
 * job, through the dialog), Add to Chat, Save, Mark as applied (or Mark as
 * not applied), and Not interested or Unhide, then why the last Score
 * failed. With `primaryApply`, Apply leads, contained. Short labels keep the
 * drawer's bar on one row; their accessible names stay descriptive.
 *
 * For a visitor of the public board (`JobsAccessContext`), Apply opens the
 * company's site and nothing else (no "Did you apply?"), and Tailor CV,
 * Score, Add to Chat, Save, Mark as applied and Not interested are locked in
 * their places and sizes: each opens the sign-up prompt that names it.
 */
export default function JobCardActions({
  item,
  onToggleSave,
  onHide,
  onUnhide,
  onApply,
  onMarkApplied,
  onUnmarkApplied,
  applyPanelOpen = false,
  onRescore,
  scoring,
  primaryApply = false,
  onAddedToChat,
}: JobCardActionsProps): React.JSX.Element {
  const t = useTranslations("jobsForYou");
  const { guest } = useJobsAccess();
  // The button that opened the "Did you apply?" panel: focus goes back to it.
  const [panelOpener, setPanelOpener] = useState<"apply" | "mark">("apply");
  const hidden = item.state.hiddenAt !== null;
  // While the job waits or scores, its state shows instead of any score button.
  const busyScoring = Boolean(item.scoring);
  const offerRescore = onRescore && !busyScoring && (item.match !== null || !scoring);
  // Queued, scoring or scored another way since: that failure no longer applies.
  const scoreError = scoring?.error && !busyScoring && item.match === null ? scoring.error : null;
  const apply = (
    <ApplyButton
      item={item}
      onApply={
        onApply &&
        ((target) => {
          setPanelOpener("apply");
          onApply(target);
        })
      }
      panelOpen={applyPanelOpen && panelOpener === "apply"}
      variant={primaryApply ? "contained" : "text"}
    />
  );

  if (guest) {
    return (
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: { xs: 0.5, sm: 1 }, width: "100%" }}>
        {primaryApply && apply}
        <LockedButton
          feature="tailor"
          size="small"
          variant="outlined"
          icon={<AutoAwesomeOutlinedIcon fontSize="small" />}
        >
          {t("tailorCvButton.tailor")}
        </LockedButton>
        {!primaryApply && apply}
        {/* Icon only below sm, as the job's own Score. */}
        <LockedButton
          feature="score"
          size="small"
          variant="text"
          icon={<InsightsIcon fontSize="small" />}
          aria-label={t("jobCardActions.scoreThisJob")}
          sx={{
            minWidth: { xs: 0, sm: 64 },
            "& .MuiButton-startIcon": { mr: { xs: 0, sm: 1 }, ml: { xs: 0, sm: -0.5 } },
          }}
        >
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            {t("jobCardActions.score")}
          </Box>
        </LockedButton>
        <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 0.5, sm: 1 }, ml: "auto" }}>
          <LockedIconButton feature="chat" label={t("addJobToChatButton.label")} icon={<ChatIcon fontSize="small" />} />
          <LockedIconButton feature="save" label={t("saveJobButton.save")} icon={<BookmarkBorderIcon fontSize="small" />} />
          <LockedIconButton
            feature="applied"
            label={t("markAppliedButton.markApplied")}
            icon={<CheckCircleOutlineIcon fontSize="small" />}
          />
          <LockedIconButton
            feature="hide"
            label={t("hideButton.label")}
            icon={<VisibilityOffOutlinedIcon fontSize="small" />}
          />
        </Box>
      </Box>
    );
  }

  return (
    // Tighter below sm, so a card's row keeps one line on a phone.
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: { xs: 0.5, sm: 1 }, width: "100%" }}>
      {primaryApply && apply}
      <TailorCvButton item={item} />
      {!primaryApply && apply}
      {scoring && <CardScoreState item={item} {...scoring} />}
      {offerRescore && (
        <Button
          size="small"
          variant="text"
          startIcon={<InsightsIcon fontSize="small" />}
          onClick={() => onRescore(item)}
          // Short on screen, so the drawer's bar fits one row.
          aria-label={item.match ? t("jobCardActions.rescoreThisJob") : undefined}
        >
          {item.match ? t("jobCardActions.rescore") : t("jobCardActions.scoreThisJob")}
        </Button>
      )}
      {/* Pushed to the end of the row, also when the row wraps. */}
      <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 0.5, sm: 1 }, ml: "auto" }}>
        <AddJobToChatButton item={item} onAdded={onAddedToChat} />
        {onToggleSave && <SaveJobButton item={item} onToggleSave={onToggleSave} />}
        {onMarkApplied && onUnmarkApplied && (
          <MarkAppliedButton
            item={item}
            onMarkApplied={(target) => {
              setPanelOpener("mark");
              onMarkApplied(target);
            }}
            onUnmarkApplied={onUnmarkApplied}
            panelOpen={applyPanelOpen && panelOpener === "mark"}
          />
        )}
        {hidden
          ? onUnhide && <UnhideButton item={item} onUnhide={onUnhide} />
          : onHide && <HideButton item={item} onHide={onHide} />}
      </Box>
      {scoreError && <CardScoreErrorLine error={scoreError} />}
    </Box>
  );
}
