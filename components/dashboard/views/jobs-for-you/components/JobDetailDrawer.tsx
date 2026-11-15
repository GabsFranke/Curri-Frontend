"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Link,
  Skeleton,
  Typography,
} from "@mui/material";
import { useTranslations } from "next-intl";
import { alpha } from "@mui/material/styles";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import InsightsIcon from "@mui/icons-material/Insights";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PostAddIcon from "@mui/icons-material/PostAdd";
import {
  CompanyTile,
  JobDescriptionText,
  JobFactChips,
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
import JobsDialog from "@/components/jobs/JobsDialog";
import DetailPanel, { DetailPanelHeader, DetailSection } from "@/components/ui/patterns/DetailPanel";
import { describeRequiredExperience } from "@/lib/jobs/jobFilters";
import {
  getJobsErrorMessage,
  hasShortDescription,
  isHttpUrl,
  needsFullDescription,
  scoreNotice,
  shownSummary,
  toMatchTier,
  withRequiredExperience,
} from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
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
  /** Action row for the posting (Apply, Tailor, Score, Save, Hide or Unhide), a fixed row under the header. */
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
   * row between the header and the actions, in view while the details scroll.
   */
  stackBar?: React.ReactNode;
}

const listResetSx = { listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 } as const;

/** A labelled list of skills, as plain chips. */
function SkillList({ label, skills }: { label: string; skills: string[] }) {
  if (skills.length === 0) return null;
  return (
    <Box>
      <Typography
        variant="caption"
        component="p"
        sx={{
          color: "text.secondary",
          mb: 0.75
        }}>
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
  const t = useTranslations("jobsForYou");
  const mustHave = uniqueSkills(requirements?.mustHaveSkills ?? []);
  const niceToHave = uniqueSkills(requirements?.niceToHaveSkills ?? []);
  if (mustHave.length === 0 && niceToHave.length === 0) return null;
  return (
    <>
      <SkillList label={t("jobDetail.mustHave")} skills={mustHave} />
      <SkillList label={t("jobDetail.niceToHave")} skills={niceToHave} />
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
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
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
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: { xs: 2, sm: 2.5 } }}>
      <DetailSection title={t("jobDetail.howYouMatch")} titleId={headingId} headingRef={headingRef} headingTabIndex={-1}>
        {guest ? (
          <>
            <LockedButton
              feature="match"
              size="small"
              variant="outlined"
              icon={<InsightsIcon fontSize="small" />}
              sx={{ alignSelf: "flex-start" }}
            >
              {t("jobDetail.seeHowYouMatch")}
            </LockedButton>
            <SkillLists requirements={item.requirements} />
          </>
        ) : match ? (
          <>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <ScoreRing score={match.overall} />
              <Box sx={{ flexGrow: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
                <Typography variant="subtitle2" component="p" sx={{ fontWeight: 600 }}>
                  {text.t(`matchTier.${toMatchTier(match.overall)}`)}
                </Typography>
                {notice === "outdated" && <OutdatedScoreChip reason={item.outdatedReason} />}
                {notice === "updating" && (
                  <Chip size="small" variant="outlined" icon={<AutorenewIcon />} label={t("jobDetail.updating")} />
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
                  {item.scoring === "scoring" ? t("jobDetail.scoringNow") : t("jobDetail.waitingToScore")}
                </Typography>
              </Box>
            ) : item.scorable === false ? (
              needsFullDescription(item) ? (
                <Box
                  sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}
                >
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {t("jobDetail.shortNotScored")}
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
                      {t("jobDetail.addAndScore")}
                    </Button>
                  )}
                </Box>
              ) : (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  {t("jobDetail.tooShort")}
                </Typography>
              )
            ) : (
              <Box
                sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}
              >
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  {t("jobDetail.notScored")}
                </Typography>
                {onScore && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<InsightsIcon fontSize="small" />}
                    onClick={() => onScore(item)}
                  >
                    {t("jobDetail.seeHowYouMatch")}
                  </Button>
                )}
              </Box>
            )}
            <SkillLists requirements={item.requirements} />
          </>
        )}
      </DetailSection>
    </Box>
  );
}

/**
 * Provider credit (L4), small and muted: "View on {name}" opens the
 * provider's job page, with "Job data from {name}"; "View original posting"
 * for a provider that asks for no credit.
 */
function Attribution({ job }: { job: JobListing }) {
  const t = useTranslations("jobsForYou");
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
          {attribution ? t("jobDetail.viewOn", { name: attribution.name }) : t("jobDetail.viewOriginal")}
          <OpenInNewIcon aria-hidden fontSize="inherit" />
        </Link>
      )}
      {attribution && <span>{t("jobDetail.dataFrom", { name: attribution.name })}</span>}
    </Box>
  );
}

function DetailContent({
  item,
  titleId,
  onScore,
  onAddDescription,
  scoreRequesting,
  describing,
  renderApplyPanel,
  detailFailed,
  onRetryDetail,
}: {
  item: FeedItem;
  titleId: string;
  onScore?: (item: FeedItem) => void;
  onAddDescription?: (item: FeedItem) => void;
  scoreRequesting?: boolean;
  describing?: boolean;
  renderApplyPanel?: (item: FeedItem) => React.ReactNode;
  /** The full posting could not be loaded (the card's item is shown). */
  detailFailed: boolean;
  onRetryDetail: () => void;
}) {
  const { job } = item;
  const text = useJobsText();

  return (
    <>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, "&:empty": { display: "none" } }}>
        {item.match && <MatchBadge score={item.match.overall} size="small" />}
        {/* display: contents, so the fact chips wrap in this row, after the badge. */}
        <JobFactChips
          job={job}
          requirements={item.requirements}
          match={item.match}
          childrenBeforeSkills
          sx={{ display: "contents" }}
        >
          {item.isStale && <StaleBadge postedDate={job.postedDate} expiresAt={job.expiresAt} />}
          <JobStateChips state={item.state} />
        </JobFactChips>
      </Box>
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
        experience={describeRequiredExperience(item.requirements, job, text)}
      />
      <DescriptionSection
        key={item.postingId}
        item={item}
        headingId={`${titleId}-description`}
        detailFailed={detailFailed}
        onRetryDetail={onRetryDetail}
      />
      <Attribution job={job} />
    </>
  );
}

type DescriptionDialogMode = "add" | "edit" | "replace";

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
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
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
      setRemoveError(getJobsErrorMessage(err, t("jobDetail.removeFailed"), text));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <DetailSection
      title={t("jobDetail.description")}
      titleId={headingId}
      headingRef={headingRef}
      headingTabIndex={-1}
      aside={
        !guest && !hasCustom && !short ? (
          <Button size="small" color="inherit" onClick={() => setDialog("replace")} sx={{ color: "text.secondary" }}>
            {t("jobDetail.replaceDescription")}
          </Button>
        ) : undefined
      }
    >
      {custom !== null ? (
        <>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
            <Typography
              variant="caption"
              component="p"
              sx={{
                color: "text.secondary",
                mr: "auto"
              }}>
              {t("jobDetail.addedDescription")}
            </Typography>
            <Button
              size="small"
              startIcon={<EditOutlinedIcon />}
              onClick={() => setDialog("edit")}
              disabled={removing}
              aria-label={t("jobDetail.editAddedLabel")}
            >
              {t("jobDetail.edit")}
            </Button>
            <Button
              size="small"
              color="error"
              aria-label={t("jobDetail.removeAddedLabel")}
              startIcon={removing ? <CircularProgress size={14} color="inherit" /> : <DeleteOutlineIcon />}
              onClick={() => setConfirmingRemove(true)}
              disabled={removing}
            >
              {t("jobDetail.remove")}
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
                {t("jobDetail.tryAgain")}
              </Button>
            }
          >
            {t("jobDetail.addedFailed")}
          </Alert>
        ) : (
          <Box aria-busy sx={{ display: "flex", flexDirection: "column" }}>
            <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
              {t("jobDetail.addedLoading")}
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
                  {t("jobDetail.tryAgain")}
                </Button>
              }
            >
              {t("jobDetail.detailsFailed")}
            </Alert>
          )}
          {short && (
            <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
              {text.t("shortDescriptionNote")}
            </Typography>
          )}
          {job.description ? (
            <JobDescriptionText text={job.description} />
          ) : (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {t("jobDetail.noDescription")}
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
              {t("jobDetail.addFullDescription")}
            </Button>
          )}
        </>
      )}
      {removeError && <Alert severity="error">{removeError}</Alert>}
      <PostingDescriptionDialog
        open={dialog !== null}
        title={dialog ? t(`jobDetail.dialogTitles.${dialog}`) : ""}
        initialText={dialog === "edit" ? (custom ?? "") : ""}
        onSave={handleSave}
        onClose={() => setDialog(null)}
      />
      <JobsDialog
        open={confirmingRemove}
        onClose={() => setConfirmingRemove(false)}
        maxWidth="xs"
        fullScreen={false}
        title={t("jobDetail.removeTitle")}
        // The sentence describes the dialog, so it is announced with the title.
        subtitle={t("jobDetail.removeSubtitle")}
        actions={
          <>
            <Button onClick={() => setConfirmingRemove(false)}>{t("jobDetail.cancel")}</Button>
            <Button variant="contained" color="error" autoFocus onClick={() => void handleRemove()}>
              {t("jobDetail.confirm")}
            </Button>
          </>
        }
      />
    </DetailSection>
  );
}

/**
 * Job detail drawer, opened while the URL has `job=<postingId>` (D10), a
 * `DetailPanel` on the right (640px, full width below `sm`, the page behind
 * dimmed). Its fixed rows are the 56px header (company tile, the job title,
 * the company and Close), the stack bar (`stackBar`, for a posting in a
 * stack), the job actions (`renderActions`) and a loading line while the full
 * posting loads. The body scrolls, and goes back to its top whenever another
 * posting shows: a row of chips (the match badge, the fact chips with "May be
 * closed" and the state chips), the "Did you apply?" panel after Apply, "How
 * you match", the key facts (`JobFactsGrid`, with the location), the
 * description (plain text set for reading, never HTML) and the provider
 * credit ("View on {provider}" with "Job data from {provider}" when the
 * provider asks for it). The user can paste the full description of a job
 * that only has a short excerpt (or replace any description), then edit or
 * remove it. Showing an unseen posting marks it seen. While it slides out,
 * the last posting stays on screen with its stack bar inert.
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
  const t = useTranslations("jobsForYou");
  const text = useJobsText();
  const titleId = useId();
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

  return (
    <DetailPanel
      open={postingId !== null}
      onClose={onClose}
      labelledBy={shown ? titleId : undefined}
      label={t("jobDetail.label")}
      header={
        <DetailPanelHeader
          titleId={shown ? titleId : undefined}
          title={shown ? shown.job.title : t("jobDetail.job")}
          subtitle={shown?.job.company}
          tile={shown?.job.company ? <CompanyTile name={shown.job.company} /> : undefined}
          closeLabel={t("jobDetail.close")}
          onClose={onClose}
        />
      }
      beforeActions={
        shownStackBar ? <Box inert={postingId === null}>{shownStackBar}</Box> : undefined
      }
      actions={shown ? renderActions(shown) : undefined}
      loading={isLoading && Boolean(shown)}
      loadingLabel={t("jobDetail.loadingPosting")}
      contentKey={postingId}
    >
      {shown ? (
        <DetailContent
          item={shown}
          titleId={titleId}
          onScore={onScore}
          onAddDescription={onAddDescription}
          scoreRequesting={scoreRequesting}
          describing={describing}
          renderApplyPanel={renderApplyPanel}
          // Only while the card's item stands in: a failed refresh of a loaded detail says nothing.
          detailFailed={Boolean(error) && !notFound && shown === fallback}
          onRetryDetail={() => void refresh()}
        />
      ) : error && !notFound ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void refresh()}>
              {t("jobDetail.tryAgain")}
            </Button>
          }
        >
          {getJobsErrorMessage(error, t("jobDetail.loadFailed"), text)}
        </Alert>
      ) : (
        postingId !== null && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress aria-label={t("jobDetail.loadingJob")} />
          </Box>
        )
      )}
    </DetailPanel>
  );
}
