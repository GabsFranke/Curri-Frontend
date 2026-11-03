"use client";

import React, { useState } from "react";
import { Box, Link, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import WorkHistoryOutlinedIcon from "@mui/icons-material/WorkHistoryOutlined";
import WorkOutlineIcon from "@mui/icons-material/WorkOutlined";
import { describeExperience, formatEmploymentType, formatTimeZones, getEligibility } from "@/lib/jobs/jobFilters";
import {
  EXCHANGE_RATES_CREDIT,
  formatJobLocation,
  formatPostedDate,
  formatSalaryEstimate,
  formatSalaryRange,
  getAgeBucket,
} from "@/lib/jobs/jobUtils";
import type { JobListing } from "@/types/jobs.types";
import { useHydrated } from "@/hooks/useHydrated";

export interface JobFactsGridProps {
  job: JobListing;
  /** The Experience fact, when the caller knows better than the listing (e.g. the extracted requirements). */
  experience?: string | null;
  /** Reference time for the posting age, defaults to now. */
  now?: Date;
  sx?: SxProps<Theme>;
}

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

interface Fact {
  term: string;
  icon: React.ReactElement;
  detail: React.ReactNode;
}

/** "Oct 6, 2026 (4d ago)", or "Oct 10, 2026 (today)"; null for an unknown date. */
function formatPosted(postedDate: string, now: Date | null, timeZone?: string): React.ReactNode {
  const date = formatPostedDate(postedDate, timeZone);
  if (!date || Number.isNaN(new Date(postedDate).getTime())) return null;
  const age = now ? getAgeBucket(postedDate, now) : null;
  return (
    <>
      <time dateTime={postedDate}>{date}</time>
      {age && ` (${age.label === "Today" ? "today" : age.label})`}
    </>
  );
}

/**
 * The posted salary, with its yearly USD estimate under it and the exchange
 * rate credit when the amounts were converted.
 */
function Salary({ job }: { job: JobListing }) {
  const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod);
  const estimate = formatSalaryEstimate(job);
  return (
    <>
      {salary}
      {estimate && (
        <Typography
          variant="caption"
          component="span"
          sx={{
            color: "text.secondary",
            display: "block"
          }}>
          {estimate.text}
          {estimate.converted && (
            <>
              {" · "}
              <Link href={EXCHANGE_RATES_CREDIT.href} target="_blank" rel="noopener" underline="hover" color="inherit">
                {EXCHANGE_RATES_CREDIT.label}
              </Link>
            </>
          )}
        </Typography>
      )}
    </>
  );
}

/**
 * A job's key facts as a definition list, two columns from `sm` (one on
 * phones), each only when known: Location, Who can apply (L3; remote
 * postings), Time zones, Experience, Job type, Posted (date and age) and
 * Salary (as posted, with its USD estimate). Renders nothing without facts.
 */
export default function JobFactsGrid({ job, experience: experienceProp, now, sx }: JobFactsGridProps) {
  const eligibility = getEligibility(job);
  const timeZones = formatTimeZones(job.timezoneRestrictions);
  const experience = experienceProp ?? describeExperience(job);
  const employmentType = formatEmploymentType(job.employmentType);
  const location = formatJobLocation(job);
  // The server's time zone and clock are not the browser's: until hydrated
  // the posted date shows in UTC with no relative age.
  const hydrated = useHydrated();
  const posted = formatPosted(job.postedDate, now ?? (hydrated ? new Date() : null), hydrated ? undefined : "UTC");
  const hasSalary = formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod) !== null;

  let whoCanApply: React.ReactNode = null;
  if (eligibility?.scope === "worldwide") whoCanApply = "Anyone, worldwide";
  else if (eligibility?.scope === "restricted") whoCanApply = <CandidatesIn countries={eligibility.countries} />;
  else if (eligibility?.scope === "unknown") whoCanApply = "Not stated";

  const facts: Fact[] = [];
  if (location) facts.push({ term: "Location", icon: <PlaceOutlinedIcon fontSize="small" />, detail: location });
  if (whoCanApply) facts.push({ term: "Who can apply", icon: <PublicOutlinedIcon fontSize="small" />, detail: whoCanApply });
  if (timeZones) facts.push({ term: "Time zones", icon: <ScheduleOutlinedIcon fontSize="small" />, detail: timeZones });
  if (experience) facts.push({ term: "Experience", icon: <WorkHistoryOutlinedIcon fontSize="small" />, detail: experience });
  if (employmentType) facts.push({ term: "Job type", icon: <WorkOutlineIcon fontSize="small" />, detail: employmentType });
  if (posted) facts.push({ term: "Posted", icon: <EventOutlinedIcon fontSize="small" />, detail: posted });
  if (hasSalary) facts.push({ term: "Salary", icon: <PaymentsOutlinedIcon fontSize="small" />, detail: <Salary job={job} /> });
  if (facts.length === 0) return null;

  return (
    <Box
      component="dl"
      sx={[
        {
          m: 0,
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
          columnGap: 3,
          rowGap: 2,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {/* Each group holds only its term and its detail; the icon sits in the term, out to its left. */}
      {facts.map(({ term, icon, detail }) => (
        <Box key={term} sx={{ position: "relative", minWidth: 0, pl: "30px" }}>
          <Box component="dt" sx={{ typography: "caption", color: "text.secondary" }}>
            <Box
              component="span"
              aria-hidden
              sx={{ position: "absolute", left: 0, top: 2, display: "flex" }}
            >
              {icon}
            </Box>
            {term}
          </Box>
          <Box component="dd" sx={{ m: 0, typography: "body2", fontWeight: 500, overflowWrap: "anywhere" }}>
            {detail}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
