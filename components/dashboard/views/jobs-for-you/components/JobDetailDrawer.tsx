"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Drawer,
  IconButton,
  LinearProgress,
  Link,
  Skeleton,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import InsightsIcon from "@mui/icons-material/Insights";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PostAddIcon from "@mui/icons-material/PostAdd";
import {
  JobDescriptionText,
  JobDetailHeader,
  JobFactsGrid,
  JobStateChips,
  MATCH_TIER_META,
  MatchBadge,
  MatchChecklist,
  OutdatedScoreChip,
  SkillChip,
  StaleBadge,
} from "@/components/jobs";
import { skillKey, uniqueSkills } from "@/components/jobs/JobSkillChips";
import JobsDialog, { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { describeRequiredExperience } from "@/lib/jobs/jobFilters";
import {
  SHORT_DESCRIPTION_NOTE,
  getJobsErrorMessage,
  hasShortDescription,
  isHttpUrl,
  needsFullDescription,
  scoreNotice,
  shownSummary,
  toMatchTier,
  withRequiredExperience,
} from "@/lib/jobs/jobUtils";
import type { FeedItem, JobListing, JobRequirements } from "@/types/jobs.types";
import { useJobsAccess } from "../context/JobsAccessContext";
import { usePostingDescription } from "../hooks/usePostingDescription";
import { usePostingDetail } from "../hooks/usePostingDetail";
import { LockedButton } from "./LockedControls";
import PostingDescriptionDialog from "./PostingDescriptionDialog";

export interface JobDetailDrawerProps {
  /** Posting to show (the URL `job` param); null closes the drawer. */
  postingId: string | null;
  /** The card's feed item (snippet description), shown until the detail arrives. */
  fallback?: FeedItem;
  onClose: () => void;
  /**
   * Marks the posting seen; called once the posting shows while it is
   * unseen. Left out on the public board (a visitor's jobs are never seen).
   */
  onSeen?: (postingId: string) => void;
  /** The posting is not in the user's feed (404); the caller explains and closes the drawer. */
  onNotFound: (postingId: string) => void;
  /** Action row for the posting (Apply, Tailor, Score, Save, Hide or Unhide), kept in reach while scrolling. */
  renderActions: (item: FeedItem) => React.ReactNode;
  /** "See how you match" in the match section of an unscored posting (it scores the job); left out without it. */
  onScore?: (item: FeedItem) => void;
  /**
   * "Add description and score" in the match section of a job that only has
   * a short description (it cannot be scored): opens the dialog that saves
   * the pasted full description, then scores the job. Left out without it.
   */
  onAddDescription?: (item: FeedItem) => void;
  /** The posting's own Score request is on its way: the match section says it waits. */
  scoreRequesting?: boolean;
  /** The dialog `onAddDescription` opened for this posting is open. */
  describing?: boolean;
  /** The posting's "Did you apply?" panel (`ApplyPanel`, inline) or null; shown at the top of the details. */
  renderApplyPanel?: (item: FeedItem) => React.ReactNode;
  /**
   * The bar of the stack the posting is in (`JobStackBar`), or nothing: the
   * first row of the drawer, in view while the details scroll under it.
   */
  stackBar?: React.ReactNode;
}

/** Side padding of the drawer's header, action bar and content. */
const gutterX = { xs: 2, sm: 3 } as const;

const listResetSx = { listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 } as const;

/** A labelled list of skills, as plain chips. */
function SkillList({ label, skills }: { label: string; skills: string[] }) {
  if (skills.length === 0) return null;
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.75 }}>
        {label}
      </Typography>
      {/* role="list": Safari drops the list semantics of a list without bullets. */}
      <Box component="ul" role="list" aria-label={label} sx={listResetSx}>
        {skills.map((skill) => (
          <li key={skillKey(skill)}>
            <SkillChip skill={skill} />
          </li>
        ))}
      </Box>
    </Box>
  );
}

/**
 * The must-have and nice-to-have skills of the job's extracted
 * requirements, for a job without a checklist (unscored, or a score in the
 * old format): what the job asks for, nothing checked.
 */
function SkillLists({ requirements }: { requirements: JobRequirements | null | undefined }) {
  const mustHave = uniqueSkills(requirements?.mustHaveSkills ?? []);
  const niceToHave = uniqueSkills(requirements?.niceToHaveSkills ?? []);
  if (mustHave.length === 0 && niceToHave.length === 0) return null;
  return (
    <>
      <SkillList label="Must-have skills" skills={mustHave} />
      <SkillList label="Nice-to-have skills" skills={niceToHave} />
    </>
  );
}

/** The overall score as a ring in its tier's colour, with the percentage inside. */
function ScoreRing({ score }: { score: number }) {
  const value = Math.min(100, Math.max(0, Math.round(score)));
  const { color } = MATCH_TIER_META[toMatchTier(value)];
  const ringProps = { variant: "determinate", size: 64, thickness: 4, "aria-hidden": true } as const;
  return (
    <Box sx={{ position: "relative", display: "inline-flex", flexShrink: 0 }}>
      <CircularProgress {...ringProps} value={100} sx={{ color: "divider" }} />
      <CircularProgress
        {...ringProps}
        value={value}
        color={color}
        sx={{ position: "absolute", inset: 0, "& .MuiCircularProgress-circle": { strokeLinecap: "round" } }}
      />
      <Typography
        component="span"
        sx={(theme) => ({
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          typography: "h6",
          fontFamily: theme.tokens.font.mono,
        })}
      >
        {`${value}%`}
      </Typography>
    </Box>
  );
}

/**
 * "How you match": the score and its tier ("Score may be outdated" or
 * "Updating..." beside it, see `scoreNotice`), the summary sentence (none
 * for a score from an earlier version, see `shownSummary`) and the
 * checklist (`MatchChecklist`), or the job's skills when the score has no
 * checklist (the old format, until it is scored again); for an unscored posting, a short
 * line and "See how you match" (the score dialog, with the estimate; the
 * action bar's Score queues it at once), or that it is waiting or being
 * scored (also while its own Score request is on its way), then the skills
 * the job asks for when they are known. A job that cannot be scored says
 * why instead: one with only a short description offers "Add description
 * and score" (`onAddDescription`). When that flow ends with the button gone
 * (the description saved), focus moves to the section heading. A visitor of
 * the public board gets a locked "See how you match" (the sign-up prompt)
 * and the skills the job asks for.
 */
function MatchSection({
  item,
  headingId,
  onScore,
  onAddDescription,
  scoreRequesting = false,
  describing = false,
}: {
  item: FeedItem;
  headingId: string;
  onScore?: (item: FeedItem) => void;
  onAddDescription?: (item: FeedItem) => void;
  scoreRequesting?: boolean;
  describing?: boolean;
}) {
  const { guest } = useJobsAccess();
  const { match } = item;
  const notice = scoreNotice(item);
  const summary = shownSummary(match, item.outdatedReason);
  const waiting = Boolean(item.scoring) || scoreRequesting;
  const offersAddDescription =
    !match && !waiting && item.scorable === false && needsFullDescription(item) && onAddDescription !== undefined;
  const headingRef = useRef<HTMLHeadingElement>(null);
  /** Set by "Add description and score": once its dialog closes with the button gone, focus moves to the heading. */
  const focusHeadingRef = useRef(false);

  useEffect(() => {
    if (!focusHeadingRef.current || describing) return;
    focusHeadingRef.current = false;
    // Cancelled: the dialog gave focus back to the button, which is still there.
    if (!offersAddDescription) headingRef.current?.focus();
  }, [describing, offersAddDescription]);

  return (
    <Box
      component="section"
      aria-labelledby={headingId}
      sx={{
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        p: { xs: 2, sm: 2.5 },
        display: "flex",
        flexDirection: "column",
        gap: 2,
      }}
    >
      <Typography
        ref={headingRef}
        id={headingId}
        tabIndex={-1}
        component="h3"
        variant="subtitle1"
        sx={{ fontWeight: 600, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" } }}
      >
        How you match
      </Typography>
      {guest ? (
        <>
          <LockedButton
            feature="match"
            size="small"
            variant="outlined"
            icon={<InsightsIcon fontSize="small" />}
            sx={{ alignSelf: "flex-start" }}
          >
            See how you match
          </LockedButton>
          <SkillLists requirements={item.requirements} />
        </>
      ) : match ? (
        <>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <ScoreRing score={match.overall} />
            <Box sx={{ flexGrow: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
              <Typography variant="subtitle2" component="p" sx={{ fontWeight: 600 }}>
                {MATCH_TIER_META[toMatchTier(match.overall)].label}
              </Typography>
              {notice === "outdated" && <OutdatedScoreChip reason={item.outdatedReason} />}
              {notice === "updating" && (
                <Chip size="small" variant="outlined" icon={<AutorenewIcon />} label="Updating..." />
              )}
            </Box>
          </Box>
          {summary && (
            <Box
              sx={(theme) => ({
                display: "flex",
                gap: 1.25,
                alignItems: "flex-start",
                p: 1.5,
                borderRadius: 1.5,
                bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.12 : 0.08),
              })}
            >
              <FactCheckOutlinedIcon fontSize="small" color="primary" aria-hidden sx={{ mt: 0.25 }} />
              <Typography variant="body2">{summary}</Typography>
            </Box>
          )}
          {(match.requirements ?? []).length === 0 && <SkillLists requirements={item.requirements} />}
          <MatchChecklist match={match} />
        </>
      ) : (
        <>
          {waiting ? (
            // Queued, scoring or being sent: the match shows here when it is ready.
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
              {item.scoring === "scoring" && <CircularProgress size={16} color="inherit" aria-hidden />}
              <Typography variant="body2">
                {item.scoring === "scoring"
                  ? "Scoring this job. The match shows here when it is ready."
                  : "Waiting to be scored. The match shows here when it is ready."}
              </Typography>
            </Box>
          ) : item.scorable === false ? (
            needsFullDescription(item) ? (
              <Box
                sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}
              >
                <Typography variant="body2" color="text.secondary">
                  This job only has a short description, so it is not scored. Add the full description from the posting
                  to score it.
                </Typography>
                {onAddDescription && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PostAddIcon fontSize="small" />}
                    onClick={() => {
                      focusHeadingRef.current = true;
                      onAddDescription(item);
                    }}
                  >
                    Add description and score
                  </Button>
                )}
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">
                This job&apos;s description is too short to score.
              </Typography>
            )
          ) : (
            <Box
              sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}
            >
              <Typography variant="body2" color="text.secondary">
                Not scored yet. Score this job to see how well you fit it.
              </Typography>
              {onScore && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<InsightsIcon fontSize="small" />}
                  onClick={() => onScore(item)}
                >
                  See how you match
                </Button>
              )}
            </Box>
          )}
          <SkillLists requirements={item.requirements} />
        </>
      )}
    </Box>
  );
}

/**
 * Provider credit (L4), small and muted: "View on {name}" opens the
 * provider's job page, with "Job data from {name}"; "View original posting"
 * for a provider that asks for no credit.
 */
function Attribution({ job }: { job: JobListing }) {
  const attribution = job.attribution ?? null;
  const originalUrl = attribution && isHttpUrl(attribution.url) ? attribution.url : job.url;
  const canLink = isHttpUrl(originalUrl);
  if (!canLink && !attribution) return null;

  return (
    <Box
      sx={{
        pt: 2,
        borderTop: 1,
        borderColor: "divider",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        columnGap: 2,
        rowGap: 0.5,
        typography: "caption",
        color: "text.secondary",
      }}
    >
      {canLink && (
        <Link
          href={originalUrl}
          target="_blank"
          // A credited source link must be followable and keep the referrer (provider terms).
          rel={attribution ? "noopener" : "noopener noreferrer"}
          underline="hover"
          color="inherit"
          sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
        >
          {attribution ? `View on ${attribution.name}` : "View original posting"}
          <OpenInNewIcon aria-hidden fontSize="inherit" />
        </Link>
      )}
      {attribution && <span>{`Job data from ${attribution.name}`}</span>}
    </Box>
  );
}

function DetailContent({
  item,
  titleId,
  renderActions,
  onScore,
  onAddDescription,
  scoreRequesting,
  describing,
  renderApplyPanel,
  onClose,
  detailFailed,
  onRetryDetail,
}: {
  item: FeedItem;
  titleId: string;
  renderActions: (item: FeedItem) => React.ReactNode;
  onScore?: (item: FeedItem) => void;
  onAddDescription?: (item: FeedItem) => void;
  scoreRequesting?: boolean;
  describing?: boolean;
  renderApplyPanel?: (item: FeedItem) => React.ReactNode;
  onClose: () => void;
  /** The full posting could not be loaded (the card's item is shown). */
  detailFailed: boolean;
  onRetryDetail: () => void;
}) {
  const { job } = item;

  return (
    <>
      <JobDetailHeader
        job={job}
        titleId={titleId}
        requirements={item.requirements}
        match={item.match}
        aside={
          <>
            {item.match && <MatchBadge score={item.match.overall} size="small" />}
            <IconButton onClick={onClose} aria-label="Close job details" sx={{ mr: -1 }}>
              <CloseIcon />
            </IconButton>
          </>
        }
        chips={
          <>
            {item.isStale && (
              <StaleBadge postedDate={job.postedDate} providerLastSeenAt={item.providerLastSeenAt} expiresAt={job.expiresAt} />
            )}
            <JobStateChips state={item.state} />
          </>
        }
        sx={{ px: gutterX, pt: 2, pb: 2.5, flexShrink: 0 }}
      />

      {/* Stays at the top of the scrolling area (under a stack bar) while the details scroll under it. */}
      <Box
        sx={{
          position: "sticky",
          // Stuck, its top border goes out of view: under a stack bar the two borders do not double up.
          top: "-1px",
          zIndex: 2,
          flexShrink: 0,
          px: gutterX,
          py: 1.25,
          bgcolor: "background.paper",
          borderTop: 1,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        {renderActions(item)}
      </Box>

      <Box sx={{ px: gutterX, pt: 3, pb: 4, display: "flex", flexDirection: "column", gap: 4 }}>
        {renderApplyPanel?.(item)}
        <MatchSection
          item={item}
          headingId={`${titleId}-match`}
          onScore={onScore}
          onAddDescription={onAddDescription}
          scoreRequesting={scoreRequesting}
          describing={describing}
        />
        <JobFactsGrid
          key={`facts-${item.postingId}`}
          job={withRequiredExperience(job, item.requirements)}
          experience={describeRequiredExperience(item.requirements, job)}
        />
        <DescriptionSection
          key={item.postingId}
          item={item}
          headingId={`${titleId}-description`}
          detailFailed={detailFailed}
          onRetryDetail={onRetryDetail}
        />
        <Attribution job={job} />
      </Box>
    </>
  );
}

type DescriptionDialogMode = "add" | "edit" | "replace";

const DESCRIPTION_DIALOG_TITLES: Record<DescriptionDialogMode, string> = {
  add: "Add the full description",
  edit: "Edit the full description",
  replace: "Replace the description",
};

/**
 * The job description. A short excerpt gets its note and "Add the full
 * description"; a description the user pasted shows instead, labelled, with
 * Edit and Remove; a full description can still be replaced (low emphasis).
 * A visitor of the public board can neither add nor replace one.
 */
function DescriptionSection({
  item,
  headingId,
  detailFailed,
  onRetryDetail,
}: {
  item: FeedItem;
  headingId: string;
  detailFailed: boolean;
  onRetryDetail: () => void;
}) {
  const { job } = item;
  const { guest } = useJobsAccess();
  const { save, remove } = usePostingDescription();
  const [dialog, setDialog] = useState<DescriptionDialogMode | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  /** Set when the button that opened a dialog goes away (Add, Remove): focus then moves to the heading. */
  const focusHeadingRef = useRef(false);

  // The pasted text comes with the detail only; the feed item just says that one exists.
  const custom = typeof item.customDescription === "string" ? item.customDescription : null;
  const hasCustom = custom !== null || item.state.hasCustomDescription === true;
  // The user pasted a description, but only the card's item is here (the detail loads or failed).
  const waitingForCustom = hasCustom && custom === null;
  const short = hasShortDescription(job) && !hasCustom;

  useEffect(() => {
    if (!focusHeadingRef.current || dialog !== null || confirmingRemove) return;
    focusHeadingRef.current = false;
    headingRef.current?.focus();
  }, [custom, dialog, confirmingRemove]);

  const handleSave = async (text: string) => {
    await save(item.postingId, text);
    if (dialog !== "edit") focusHeadingRef.current = true;
  };

  const handleRemove = async () => {
    setConfirmingRemove(false);
    setRemoving(true);
    setRemoveError(null);
    // Set before the request: the cache update inside it already removes the Remove button.
    focusHeadingRef.current = true;
    try {
      await remove(item.postingId);
    } catch (err) {
      focusHeadingRef.current = false;
      setRemoveError(getJobsErrorMessage(err, "Could not remove the description. Please try again."));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Box component="section" aria-labelledby={headingId} sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          variant="subtitle1"
          component="h3"
          sx={{ fontWeight: 600, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" } }}
        >
          Job description
        </Typography>
        {!guest && !hasCustom && !short && (
          <Button size="small" color="inherit" onClick={() => setDialog("replace")} sx={{ color: "text.secondary" }}>
            Replace description
          </Button>
        )}
      </Box>
      {custom !== null ? (
        <>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mr: "auto" }}>
              Full description you added
            </Typography>
            <Button
              size="small"
              startIcon={<EditOutlinedIcon />}
              onClick={() => setDialog("edit")}
              disabled={removing}
              aria-label="Edit the full description you added"
            >
              Edit
            </Button>
            <Button
              size="small"
              color="error"
              aria-label="Remove the full description you added"
              startIcon={removing ? <CircularProgress size={14} color="inherit" /> : <DeleteOutlineIcon />}
              onClick={() => setConfirmingRemove(true)}
              disabled={removing}
            >
              Remove
            </Button>
          </Box>
          <JobDescriptionText text={custom} />
        </>
      ) : waitingForCustom ? (
        detailFailed ? (
          <Alert
            severity="warning"
            action={
              <Button color="inherit" size="small" onClick={onRetryDetail}>
                Try again
              </Button>
            }
          >
            Could not load the description you added.
          </Alert>
        ) : (
          <Box aria-busy sx={{ display: "flex", flexDirection: "column" }}>
            <Typography variant="caption" color="text.secondary" component="p">
              Loading the description you added...
            </Typography>
            {[100, 95, 70].map((width) => (
              <Skeleton key={width} variant="text" width={`${width}%`} />
            ))}
          </Box>
        )
      ) : (
        <>
          {detailFailed && (
            <Alert
              severity="warning"
              action={
                <Button color="inherit" size="small" onClick={onRetryDetail}>
                  Try again
                </Button>
              }
            >
              Could not load all the details of this job.
            </Alert>
          )}
          {short && (
            <Typography variant="caption" color="text.secondary" component="p">
              {SHORT_DESCRIPTION_NOTE}
            </Typography>
          )}
          {job.description ? (
            <JobDescriptionText text={job.description} />
          ) : (
            <Typography variant="body2" color="text.secondary">
              No description provided.
            </Typography>
          )}
          {short && !guest && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<PostAddIcon />}
              onClick={() => setDialog("add")}
              sx={{ alignSelf: "flex-start", mt: 0.5 }}
            >
              Add the full description
            </Button>
          )}
        </>
      )}
      {removeError && <Alert severity="error">{removeError}</Alert>}
      <PostingDescriptionDialog
        open={dialog !== null}
        title={dialog ? DESCRIPTION_DIALOG_TITLES[dialog] : ""}
        initialText={dialog === "edit" ? (custom ?? "") : ""}
        onSave={handleSave}
        onClose={() => setDialog(null)}
      />
      <JobsDialog
        open={confirmingRemove}
        onClose={() => setConfirmingRemove(false)}
        maxWidth="xs"
        fullScreen={false}
        title="Remove the description you added?"
        // The sentence describes the dialog, so it is announced with the title.
        subtitle="The job's own description shows again, and scoring and CV tailoring use it."
        actions={
          <>
            <Button onClick={() => setConfirmingRemove(false)}>Cancel</Button>
            <Button variant="contained" color="error" autoFocus onClick={() => void handleRemove()}>
              Confirm
            </Button>
          </>
        }
      />
    </Box>
  );
}

/**
 * Job detail drawer, opened while the URL has `job=<postingId>` (D10), laid
 * out as a job page: the header (`JobDetailHeader`: company avatar, title,
 * company and location, fact chips with "May be closed" and the state chips,
 * the match badge), the job actions in a bar that stays at the top while the
 * rest scrolls, the "Did you apply?" panel after Apply, "How you match", the key facts (`JobFactsGrid`), the
 * description (plain text set for reading, never HTML) and the provider
 * credit ("View on {provider}" with "Job data from {provider}" when the
 * provider asks for it). The user can paste the full description of a job
 * that only has a short excerpt (or replace any description), then edit or
 * remove it. Showing an unseen posting marks it seen. A posting in a stack
 * gets the stack's bar (`stackBar`) as a fixed first row, above the area
 * that scrolls; that area goes back to the top whenever another posting
 * shows. Anchored right, full width below `sm`.
 */
export default function JobDetailDrawer({
  postingId,
  fallback,
  onClose,
  onSeen,
  onNotFound,
  renderActions,
  onScore,
  onAddDescription,
  scoreRequesting,
  describing,
  renderApplyPanel,
  stackBar,
}: JobDetailDrawerProps) {
  const titleId = useId();
  /** The area under the stack bar that scrolls (the action bar sticks at its top). */
  const scrollRef = useRef<HTMLDivElement>(null);
  /**
   * The area that scrolls takes focus when the drawer opens, before the
   * drawer's focus trap would put it on the paper (which no longer scrolls),
   * so PageDown, the arrow keys and Space scroll the details.
   */
  const scrollAreaRef = useCallback((node: HTMLDivElement | null) => {
    scrollRef.current = node;
    if (node && !node.contains(document.activeElement)) node.focus({ preventScroll: true });
  }, []);
  // Reopened while it still slid out, the area stays mounted (no new ref call), and focus is wherever
  // the last close left it (the paper, the Close button): the area takes it, as on a first open.
  const openRef = useRef(postingId !== null);
  useEffect(() => {
    const opened = postingId !== null && !openRef.current;
    openRef.current = postingId !== null;
    if (opened) scrollRef.current?.focus({ preventScroll: true });
  }, [postingId]);
  const { item, error, notFound, isLoading, refresh } = usePostingDetail(postingId, fallback);
  // Keeps the last posting on screen while the drawer slides out.
  const lastItemRef = useRef<FeedItem | null>(null);
  if (item) lastItemRef.current = item;
  const shown = item ?? (postingId === null ? lastItemRef.current : null);
  // And its stack bar, inert: nothing moves the drawer any more.
  const lastStackBarRef = useRef<React.ReactNode>(null);
  if (postingId !== null) lastStackBarRef.current = stackBar ?? null;
  const shownStackBar = postingId !== null ? stackBar : lastStackBarRef.current;

  const unseenId = item && item.state.seenAt === null ? item.postingId : null;
  useEffect(() => {
    if (unseenId) onSeen?.(unseenId);
  }, [unseenId, onSeen]);

  useEffect(() => {
    if (postingId && notFound) onNotFound(postingId);
  }, [postingId, notFound, onNotFound]);

  // Another posting (e.g. the next one of its stack) starts at its top, from its first frame.
  useLayoutEffect(() => {
    if (postingId && scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [postingId]);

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
          // The jobs paper look (no dark mode elevation tint), its divider border on the open edge only.
          sx: {
            ...jobsPaperSx,
            border: 0,
            borderLeft: 1,
            borderRadius: 0,
            width: { xs: "100%", sm: 640 },
            maxWidth: "100%",
            // Keyboard focus on the details that scroll: a frame around the drawer, drawn over the
            // sticky action bar (an outline on the area itself would be broken by it).
            "&:has(> [data-scroll-area]:focus-visible)::after": {
              content: '""',
              position: "absolute",
              inset: 0,
              border: 2,
              borderColor: "primary.main",
              pointerEvents: "none",
              zIndex: 3,
            },
          },
        },
      }}
    >
      {shownStackBar && (
        <Box inert={postingId === null} sx={{ flexShrink: 0 }}>
          {shownStackBar}
        </Box>
      )}
      {isLoading && shown && <LinearProgress aria-label="Loading the full posting" sx={{ flexShrink: 0 }} />}
      {/* Everything else scrolls under the stack bar; the action bar sticks at the top of this area. */}
      <Box
        ref={scrollAreaRef}
        data-scroll-area=""
        tabIndex={0}
        role="region"
        aria-labelledby={shown ? titleId : undefined}
        aria-label={shown ? undefined : "Job details"}
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          "&:focus-visible": { outline: "none" },
        }}
      >
        {shown ? (
          <DetailContent
            item={shown}
            titleId={titleId}
            renderActions={renderActions}
            onScore={onScore}
            onAddDescription={onAddDescription}
            scoreRequesting={scoreRequesting}
            describing={describing}
            renderApplyPanel={renderApplyPanel}
            onClose={onClose}
            // Only while the card's item stands in: a failed refresh of a loaded detail says nothing.
            detailFailed={Boolean(error) && !notFound && shown === fallback}
            onRetryDetail={() => void refresh()}
          />
        ) : (
          <>
            <Box sx={{ display: "flex", justifyContent: "flex-end", px: 1, pt: 1 }}>
              <IconButton onClick={onClose} aria-label="Close job details">
                <CloseIcon />
              </IconButton>
            </Box>
            <Box sx={{ px: gutterX, pb: 4 }}>
              {error && !notFound ? (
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
          </>
        )}
      </Box>
    </Drawer>
  );
}
