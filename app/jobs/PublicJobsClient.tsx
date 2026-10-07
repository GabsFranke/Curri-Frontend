"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Container, Typography } from "@mui/material";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import type { JobSearchFilters, PublicJobSearchResponse } from "@/types/jobs.types";
import {
  EmptyState,
  FilterChips,
  JobCard,
  JobCardGrid,
  Pagination,
  SearchBar,
} from "@/components/jobs";
import { getPublicJobPath, jobKey } from "@/lib/jobs/jobUtils";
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

/** Search form, filters, results and link pagination of the public job board. */
export default function PublicJobsClient({ search, data, errorMessage }: PublicJobsClientProps) {
  const router = useRouter();
  const { q, remote, source } = search;

  const filters: JobSearchFilters = {};
  if (remote === true) filters.remote = true;
  if (source) filters.sources = [source];

  // A new keyword or filter starts again from page 1.
  const handleSearch = (query: string) => router.push(buildJobsHref({ q: query, remote, source }));
  const handleFilterChange = (next: JobSearchFilters) =>
    router.push(buildJobsHref({ q, remote: next.remote, source: next.sources?.[0] }));

  const jobs = data?.jobs ?? [];

  let results: React.ReactNode;
  if (errorMessage) {
    results = (
      <EmptyState icon={<SearchOffIcon />} title="Search unavailable" message={errorMessage} />
    );
  } else if (jobs.length === 0) {
    results = (
      <EmptyState
        title={q ? "No jobs found" : "Find your next role"}
        message={data?.message ?? (q ? DEFAULT_NO_RESULTS_MESSAGE : DEFAULT_EMPTY_MESSAGE)}
        action={
          q && (remote !== undefined || source)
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
        {data && (
          <Pagination
            page={data.page}
            limit={data.limit}
            total={data.total}
            getPageHref={(page) => buildJobsHref({ q, remote, source, page })}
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
      <FilterChips
        value={filters}
        onFilterChange={handleFilterChange}
        sources={data?.providers ?? []}
        sourceSelection="single"
        salaryOptions={[]}
        sx={{ mb: 3 }}
      />

      {data?.degraded && (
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
