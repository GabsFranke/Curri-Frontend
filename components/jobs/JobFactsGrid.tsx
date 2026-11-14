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
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { JobsText } from "@/lib/jobs/jobsText";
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
  const { t } = useJobsText();
  const [expanded, setExpanded] = useState(false);
  const hidden = countries.length - ELIGIBLE_COUNTRIES_PREVIEW;
  if (hidden <= 0) return <>{t("eligibility.candidatesIn", { countries: countries.join(", ") })}</>;
  const shown = expanded ? countries : countries.slice(0, ELIGIBLE_COUNTRIES_PREVIEW);
  return (
    <>
      {t.rich(expanded ? "eligibility.candidatesInAll" : "eligibility.candidatesInMore", {
        countries: shown.join(", "),
        count: hidden,
        toggle: (chunks) => (
          <Link
            component="button"
            type="button"
            variant="body2"
            onClick={() => setExpanded((current) => !current)}
            aria-expanded={expanded}
            sx={{ verticalAlign: "baseline" }}
          >
            {chunks}
          </Link>
        ),
      })}
    </>
  );
}

interface Fact {
  term: string;
  icon: React.ReactElement;
  detail: React.ReactNode;
}

/** "Oct 6, 2026 (4d ago)", or "Oct 10, 2026 (today)"; null for an unknown date. */
function formatPosted(postedDate: string, now: Date | null, timeZone: string | undefined, text: JobsText): React.ReactNode {
  const { t } = text;
  const date = formatPostedDate(postedDate, timeZone, text);
  if (!date || Number.isNaN(new Date(postedDate).getTime())) return null;
  const age = now ? getAgeBucket(postedDate, now, text) : null;
  const time = (chunks: React.ReactNode) => <time dateTime={postedDate}>{chunks}</time>;
  if (!age) return t.rich("facts.postedDate", { date, time });
  return t.rich("facts.postedWithAge", {
    date,
    age: age.label === t("age.today") ? t("age.todayInline") : age.label,
    time,
  });
}

/**
 * The posted salary, with its yearly USD estimate under it and the exchange
 * rate credit when the amounts were converted.
 */
function Salary({ job }: { job: JobListing }) {
  const text = useJobsText();
  const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod, text);
  const estimate = formatSalaryEstimate(job, text);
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
  const text = useJobsText();
  const { t } = text;
  const eligibility = getEligibility(job, text);
  const timeZones = formatTimeZones(job.timezoneRestrictions, text);
  const experience = experienceProp ?? describeExperience(job, text);
  const employmentType = formatEmploymentType(job.employmentType, text);
  const location = formatJobLocation(job, text);
  // The server's time zone and clock are not the browser's: until hydrated
  // the posted date shows in UTC with no relative age.
  const hydrated = useHydrated();
  const posted = formatPosted(job.postedDate, now ?? (hydrated ? new Date() : null), hydrated ? undefined : "UTC", text);
  const hasSalary =
    formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod, text) !== null;

  let whoCanApply: React.ReactNode = null;
  if (eligibility?.scope === "worldwide") whoCanApply = t("eligibility.worldwide");
  else if (eligibility?.scope === "restricted") whoCanApply = <CandidatesIn countries={eligibility.countries} />;
  else if (eligibility?.scope === "unknown") whoCanApply = t("eligibility.unknown");

  const facts: Fact[] = [];
  if (location) facts.push({ term: t("facts.location"), icon: <PlaceOutlinedIcon fontSize="small" />, detail: location });
  if (whoCanApply) facts.push({ term: t("facts.whoCanApply"), icon: <PublicOutlinedIcon fontSize="small" />, detail: whoCanApply });
  if (timeZones) facts.push({ term: t("facts.timeZones"), icon: <ScheduleOutlinedIcon fontSize="small" />, detail: timeZones });
  if (experience) facts.push({ term: t("facts.experience"), icon: <WorkHistoryOutlinedIcon fontSize="small" />, detail: experience });
  if (employmentType) facts.push({ term: t("facts.jobType"), icon: <WorkOutlineIcon fontSize="small" />, detail: employmentType });
  if (posted) facts.push({ term: t("facts.posted"), icon: <EventOutlinedIcon fontSize="small" />, detail: posted });
  if (hasSalary) facts.push({ term: t("facts.salary"), icon: <PaymentsOutlinedIcon fontSize="small" />, detail: <Salary job={job} /> });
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
