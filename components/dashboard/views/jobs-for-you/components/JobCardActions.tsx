"use client";

import React from "react";
import { Box, Button } from "@mui/material";
import InsightsIcon from "@mui/icons-material/Insights";
import type { FeedItem } from "@/types/jobs.types";
import AddJobToChatButton from "./AddJobToChatButton";
import ApplyButton, { type ApplyButtonProps } from "./ApplyButton";
import { CardScoreErrorLine, CardScoreState, type CardScoring } from "./CardScoreButton";
import HideButton from "./HideButton";
import SaveJobButton from "./SaveJobButton";
import TailorCvButton from "./TailorCvButton";
import UnhideButton from "./UnhideButton";

export interface JobCardActionsProps {
  item: FeedItem;
  /** Persists the bookmark. Reject on failure: the button rolls back and shows the error. */
  onToggleSave: (item: FeedItem, nextSaved: boolean) => Promise<void>;
  /** Optimistic "Not interested" (and its undo). Shown only while the job is not hidden. */
  onHide?: (item: FeedItem) => void;
  /** Optimistic unhide. Shown only while the job is hidden. */
  onUnhide?: (item: FeedItem) => void;
  /** Apply opened the posting of a job not applied to yet: the caller shows its "Did you apply?" panel. */
  onApply?: ApplyButtonProps["onApply"];
  /** This job's "Did you apply?" panel is open (focus returns to Apply when it closes). */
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
 * job, through the dialog), Add to Chat, Save, and Not interested or Unhide,
 * then why the last Score failed. With `primaryApply`, Apply leads, contained.
 * Short labels keep the drawer's bar on one row; their accessible names stay
 * descriptive.
 */
export default function JobCardActions({
  item,
  onToggleSave,
  onHide,
  onUnhide,
  onApply,
  applyPanelOpen = false,
  onRescore,
  scoring,
  primaryApply = false,
  onAddedToChat,
}: JobCardActionsProps): React.JSX.Element {
  const hidden = item.state.hiddenAt !== null;
  // While the job waits or scores, its state shows instead of any score button.
  const busyScoring = Boolean(item.scoring);
  const offerRescore = onRescore && !busyScoring && (item.match !== null || !scoring);
  // Queued, scoring or scored another way since: that failure no longer applies.
  const scoreError = scoring?.error && !busyScoring && item.match === null ? scoring.error : null;
  const apply = (
    <ApplyButton
      item={item}
      onApply={onApply}
      panelOpen={applyPanelOpen}
      variant={primaryApply ? "contained" : "text"}
    />
  );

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
          aria-label={item.match ? "Re-score this job" : undefined}
        >
          {item.match ? "Re-score" : "Score this job"}
        </Button>
      )}
      {/* Pushed to the end of the row, also when the row wraps. */}
      <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 0.5, sm: 1 }, ml: "auto" }}>
        <AddJobToChatButton item={item} onAdded={onAddedToChat} />
        <SaveJobButton item={item} onToggleSave={onToggleSave} />
        {hidden
          ? onUnhide && <UnhideButton item={item} onUnhide={onUnhide} />
          : onHide && <HideButton item={item} onHide={onHide} />}
      </Box>
      {scoreError && <CardScoreErrorLine error={scoreError} />}
    </Box>
  );
}
