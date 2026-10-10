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
  Skeleton,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PostAddIcon from "@mui/icons-material/PostAdd";
import UpdateOutlinedIcon from "@mui/icons-material/UpdateOutlined";
import {
  JobStateChips,
  MatchBadge,
  MatchBreakdown,
  SalaryDisplay,
  SkillBadge,
  StaleBadge,
} from "@/components/jobs";
import JobsDialog from "@/components/jobs/JobsDialog";
import { describeExperience, formatTimeZones, getEligibility } from "@/lib/jobs/jobFilters";
import {
  EXCHANGE_RATES_CREDIT,
  SHORT_DESCRIPTION_NOTE,
  SHORT_DESCRIPTION_SCORE_NOTE,
  formatJobLocation,
  formatPostedDate,
  formatSalaryEstimate,
  getAgeBucket,
  getJobsErrorMessage,
  hasShortDescription,
  isHttpUrl,
  isScoreFromShortDescription,
} from "@/lib/jobs/jobUtils";
import type { FeedItem, JobListing, JobMatchScore } from "@/types/jobs.types";
import { usePostingDescription } from "../hooks/usePostingDescription";
import { usePostingDetail } from "../hooks/usePostingDetail";
import PostingDescriptionDialog from "./PostingDescriptionDialog";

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
  detailFailed,
  onRetryDetail,
}: {
  item: FeedItem;
  titleId: string;
  renderActions: (item: FeedItem) => React.ReactNode;
  /** The full posting could not be loaded (the card's item is shown). */
  detailFailed: boolean;
  onRetryDetail: () => void;
}) {
  const { job } = item;
  const age = getAgeBucket(job.postedDate);
  const meta: React.ReactNode[] = [job.company, formatJobLocation(job)].filter(Boolean);
  if (age) {
    meta.push(
      <time dateTime={job.postedDate} title={formatPostedDate(job.postedDate) ?? undefined}>
        {age.label}
      </time>
    );
  }
  const experience = describeExperience(job);
  // Provider credit (L4): "View on {name}" opens the provider's job page.
  const attribution = job.attribution ?? null;
  const originalUrl = attribution && isHttpUrl(attribution.url) ? attribution.url : job.url;
  const salaryEstimate = formatSalaryEstimate(job);

  return (
    <>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Typography id={titleId} variant="h6" component="h2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
          {job.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          {meta.map((part, index) => (
            <React.Fragment key={index}>
              {index > 0 && " · "}
              {part}
            </React.Fragment>
          ))}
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
          <SalaryDisplay min={job.salaryMin} max={job.salaryMax} currency={job.salaryCurrency} period={job.salaryPeriod} />
        </Box>
        {salaryEstimate && (
          <Typography variant="caption" color="text.secondary">
            {salaryEstimate.text}
            {salaryEstimate.converted && (
              <>
                {" · "}
                <Link href={EXCHANGE_RATES_CREDIT.href} target="_blank" rel="noopener" underline="hover">
                  {EXCHANGE_RATES_CREDIT.label}
                </Link>
              </>
            )}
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
          shortDescription={isScoreFromShortDescription(job, item.match, item.state.hasCustomDescription)}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">
          Not scored yet. Score this job to see how well you fit it.
        </Typography>
      )}

      <Divider />
      <DescriptionSection
        key={item.postingId}
        item={item}
        headingId={`${titleId}-description`}
        detailFailed={detailFailed}
        onRetryDetail={onRetryDetail}
      />
    </>
  );
}

type DescriptionDialogMode = "add" | "edit" | "replace";

const DESCRIPTION_DIALOG_TITLES: Record<DescriptionDialogMode, string> = {
  add: "Add the full description",
  edit: "Edit the full description",
  replace: "Replace the description",
};

const descriptionTextSx = { whiteSpace: "pre-line", overflowWrap: "anywhere" } as const;

/**
 * The job description. A short excerpt gets its note and "Add the full
 * description"; a description the user pasted shows instead, labelled, with
 * Edit and Remove; a full description can still be replaced (low emphasis).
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
    <Box component="section" aria-labelledby={headingId} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          variant="subtitle2"
          component="h3"
          sx={{ "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" } }}
        >
          Job description
        </Typography>
        {!hasCustom && !short && (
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
          <Typography variant="body2" sx={descriptionTextSx}>
            {custom}
          </Typography>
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
          <Typography variant="body2" sx={descriptionTextSx}>
            {job.description || "No description provided."}
          </Typography>
          {short && (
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
 * Job detail drawer, opened while the URL has `job=<postingId>` (D10): full
 * description (plain text, never HTML), company, location, seniority and
 * years of experience, who can apply and the accepted time zones, salary,
 * age, "May be closed", state chips, the match breakdown with insight and
 * skills, the job actions and a link to the original posting ("View on
 * {provider}" with "Job data from {provider}" when the provider asks for
 * credit). The user can paste the full description of a job that only has a
 * short excerpt (or replace any description), then edit or remove it.
 * Showing an unseen posting marks it seen. Anchored right, full width below
 * `sm`.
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
          <DetailContent
            item={shown}
            titleId={titleId}
            renderActions={renderActions}
            // Only while the card's item stands in: a failed refresh of a loaded detail says nothing.
            detailFailed={Boolean(error) && !notFound && shown === fallback}
            onRetryDetail={() => void refresh()}
          />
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
