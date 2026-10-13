"use client";

import React from "react";
import { Box, Chip, Tooltip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import HomeWorkOutlinedIcon from "@mui/icons-material/HomeWorkOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import WorkHistoryOutlinedIcon from "@mui/icons-material/WorkHistoryOutlined";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import {
  describeExperience,
  formatEmploymentType,
  formatExperienceChip,
  toEmploymentType,
} from "@/lib/jobs/jobFilters";
import { formatSalaryEstimate, formatSalaryRange, withRequiredExperience } from "@/lib/jobs/jobUtils";
import type { JobListing, JobRequirements } from "@/types/jobs.types";
import AgeBadge from "./AgeBadge";
import JobSkillChips, { type SkillMatch } from "./JobSkillChips";

export interface JobFactChipsProps {
  job: JobListing;
  /** The job's extracted requirements (dashboard): its skills follow the facts, and its years of experience win. */
  requirements?: JobRequirements | null;
  /** The user's match: the skills it found in the profile get a check. */
  match?: SkillMatch | null;
  /** The match is outdated: only skills named like the profile skills it credited get a check. */
  matchOutdated?: boolean;
  /** Reference time for the posting age, defaults to now. */
  now?: Date;
  /** Chips that follow the facts and skills in the same row, e.g. "May be closed" and the state chips. */
  children?: React.ReactNode;
  /** `children` come right after the facts, before the skills (so state chips never read as skills). */
  childrenBeforeSkills?: boolean;
  /** False leaves the skills out (the job card shows them in a row of their own, below the description). */
  showSkills?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * A chip with a tooltip is focusable, so keyboard users reach the tooltip,
 * and sits above a card's stretched title link, so it receives hover.
 */
const tooltipChipSx = { position: "relative", zIndex: 1 } as const;

/** A fact chip, with its tooltip (the chip's accessible description) when the tooltip says more than the label. */
function FactChip({ icon, label, tooltip }: { icon: React.ReactElement; label: string; tooltip?: string | null }) {
  const withTooltip = Boolean(tooltip) && tooltip !== label;
  const chip = (
    <Chip
      size="small"
      variant="outlined"
      icon={icon}
      label={label}
      tabIndex={withTooltip ? 0 : undefined}
      sx={withTooltip ? tooltipChipSx : undefined}
    />
  );
  return withTooltip ? (
    <Tooltip title={tooltip} describeChild arrow>
      {chip}
    </Tooltip>
  ) : (
    chip
  );
}

/**
 * One row of small outlined chips with a job's key facts, each only when
 * known, in this order: the posting age (`AgeBadge`), "Remote", the
 * experience asked for ("5+ yrs" from the extracted requirements when they
 * state years, else from the listing; "No experience" or the seniority, with
 * `describeExperience` as its tooltip), the job type when it is not
 * full-time, the salary as posted (its yearly USD estimate as the tooltip),
 * then the skills of the extracted requirements (`JobSkillChips`, unless
 * `showSkills` is false). `children` follow in the same row. Used by the job
 * card (without the skills), the detail drawer and the public detail page;
 * the row is left out when it has nothing to show.
 */
export default function JobFactChips({
  job,
  requirements,
  match,
  matchOutdated = false,
  now,
  children,
  childrenBeforeSkills = false,
  showSkills = true,
  sx,
}: JobFactChipsProps) {
  const experienceJob = withRequiredExperience(job, requirements);
  const experience = formatExperienceChip(experienceJob);
  const employmentType = formatEmploymentType(job.employmentType);
  const fullTime = toEmploymentType(job.employmentType) === "FULLTIME";
  const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod);

  return (
    <Box
      sx={[
        { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, "&:empty": { display: "none" } },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <AgeBadge postedDate={job.postedDate} now={now} />
      {job.isRemote && <FactChip icon={<HomeWorkOutlinedIcon />} label="Remote" />}
      {experience && (
        <FactChip icon={<WorkHistoryOutlinedIcon />} label={experience} tooltip={describeExperience(experienceJob)} />
      )}
      {employmentType && !fullTime && <FactChip icon={<WorkOutlineIcon />} label={employmentType} />}
      {salary && <FactChip icon={<PaymentsOutlinedIcon />} label={salary} tooltip={formatSalaryEstimate(job)?.text} />}
      {childrenBeforeSkills && children}
      {showSkills && <JobSkillChips requirements={requirements} match={match} matchOutdated={matchOutdated} />}
      {!childrenBeforeSkills && children}
    </Box>
  );
}
