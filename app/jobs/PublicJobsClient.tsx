"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Container, FormControlLabel, Switch, Typography } from "@mui/material";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import type { PublicJobSearchResponse } from "@/types/jobs.types";
import { EmptyState, JobCard, JobCardGrid, JobListAttribution, Pagination, SearchBar } from "@/components/jobs";
import { PUBLIC_SEARCH_UNAVAILABLE_MESSAGE, getPublicJobPath, jobKey } from "@/lib/jobs/jobUtils";
import { buildJobsHref, type JobsSearchState } from "./jobsRoutes";

export interface PublicJobsClientProps {
  /** The parsed `/jobs` search params. */
  search: JobsSearchState;
  /** Search response, null when the request failed. */
  data: PublicJobSearchResponse | null;
  /** Friendly message shown when the request failed. */
  errorMessage?: string;
}

const DEFAULT_EMPTY_MESSAGE = "Enter a keyword to search jobs.";
const DEFAULT_NO_RESULTS_MESSAGE = "No jobs found. Try a broader search.";
const DEGRADED_NO_RESULTS_MESSAGE = "No jobs found.";

/** Search form, the "Remote only" switch, results and link pagination of the public job board. */
export default function PublicJobsClient({ search, data, errorMessage }: PublicJobsClientProps) {
  const router = useRouter();
  const { q, remote } = search;

  // A new keyword or filter starts again from page 1.
  const handleSearch = (query: string) => router.push(buildJobsHref({ q: query, remote }));
  const handleRemoteChange = (remoteOnly: boolean) =>
    router.push(buildJobsHref({ q, remote: remoteOnly ? true : undefined }));

  const jobs = data?.jobs ?? [];
  // Every source failed: an outage, not "no results".
  const outage = Boolean(data?.unavailable) && jobs.length === 0;
  const unavailableMessage = errorMessage ?? (outage ? PUBLIC_SEARCH_UNAVAILABLE_MESSAGE : undefined);

  let results: React.ReactNode;
  if (unavailableMessage) {
    results = (
      <EmptyState icon={<SearchOffIcon />} title="Search unavailable" message={unavailableMessage} />
    );
  } else if (jobs.length === 0) {
    // With some sources down, a broader search would not help: the warning above says why.
    const message =
      q && data?.degraded
        ? DEGRADED_NO_RESULTS_MESSAGE
        : (data?.message ?? (q ? DEFAULT_NO_RESULTS_MESSAGE : DEFAULT_EMPTY_MESSAGE));
    results = (
      <EmptyState
        title={q ? "No jobs found" : "Find your next role"}
        message={message}
        action={
          q && remote
            ? { label: "Clear filters", href: buildJobsHref({ q }) }
            : undefined
        }
      />
    );
  } else {
    results = (
      <>
        <JobCardGrid aria-label={q ? `Jobs for ${q}` : "Jobs"}>
          {jobs.map((job) => (
            <JobCard key={jobKey(job)} job={job} href={getPublicJobPath(job)} />
          ))}
        </JobCardGrid>
        <JobListAttribution jobs={jobs} creditExchangeRates sx={{ mt: 2 }} />
        {data && (
          <Pagination
            page={data.page}
            limit={data.limit}
            total={data.total}
            getPageHref={(page) => buildJobsHref({ q, remote, page })}
            sx={{ mt: 4 }}
          />
        )}
      </>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 1, overflowWrap: "anywhere" }}>
        {q ? `${q} jobs` : "Find your next job"}
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Search open roles for free. Sign up to see how your profile matches each one.
      </Typography>

      <SearchBar key={q} defaultValue={q} action="/jobs" onSearch={handleSearch} sx={{ mb: 2 }} />
      <FormControlLabel
        control={
          <Switch checked={remote === true} onChange={(event) => handleRemoteChange(event.target.checked)} />
        }
        label="Remote only"
        sx={{ mb: 3 }}
      />

      {data?.degraded && !outage && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Some job sources did not respond, so these results may be incomplete.
        </Alert>
      )}
      {data && jobs.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            {`${data.total} ${data.total === 1 ? "job" : "jobs"} found`}
          </Typography>
        </Box>
      )}

      {results}
    </Container>
  );
}
