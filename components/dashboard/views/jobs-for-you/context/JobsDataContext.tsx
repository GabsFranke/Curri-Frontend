"use client";

import { createContext, useContext } from "react";
import {
  getBoardFeed,
  getBoardFeedFacets,
  getBoardPosting,
  getBoardSalaryOptions,
  getFeed,
  getFeedFacets,
  getPosting,
  getSalaryOptions,
} from "@/lib/api/jobs";
import type {
  BoardFeedResponse,
  FeedFacets,
  FeedItem,
  FeedQuery,
  FeedResponse,
  FeedView,
  SalaryFilterPeriod,
  SalaryOptions,
} from "@/types/jobs.types";

/** Whose list the view shows: the signed-in user's inbox, or the public job board. */
export type JobsScope = NonNullable<FeedQuery["scope"]>;

/** The public board's search: its words and its Location (comma-separated ISO codes). The inbox has none. */
export interface JobsSearch {
  q?: string[];
  where?: string;
  /** The list's remote filter, sent with the facets so they search what the list searches. */
  remote?: "true" | "false";
}

/** A salary options request; the board also names its Location. */
export interface SalaryOptionsRequest {
  currency?: string;
  period?: SalaryFilterPeriod;
  where?: string;
}

/**
 * Where the jobs view reads from: the feed pages and stack batches, the
 * filters dialog's count, facets and salary options, and the drawer's
 * posting. `scope` names it in the SWR keys that would otherwise be the
 * same for both. Provide a constant (or memoized) value: a new one is read
 * as new requests.
 */
export interface JobsData {
  scope: JobsScope;
  getFeed: (query: FeedQuery) => Promise<FeedResponse | BoardFeedResponse>;
  getFeedFacets: (view: FeedView, search?: JobsSearch) => Promise<FeedFacets>;
  getSalaryOptions: (request: SalaryOptionsRequest) => Promise<SalaryOptions>;
  getPosting: (postingId: string) => Promise<FeedItem>;
}

/** The signed-in inbox's requests (`/dashboard/jobs`), each looked up when it is called. */
export const MEMBER_JOBS_DATA: JobsData = {
  scope: "member",
  getFeed: (query) => getFeed(query),
  getFeedFacets: (view) => getFeedFacets(view),
  getSalaryOptions: (request) => getSalaryOptions(request),
  getPosting: (postingId) => getPosting(postingId),
};

/** The public board's requests (`/job-board`, no account): the board has only the All view. */
export const BOARD_JOBS_DATA: JobsData = {
  scope: "board",
  getFeed: (query) => getBoardFeed(query),
  getFeedFacets: (_view, search) => getBoardFeedFacets(search),
  getSalaryOptions: (request) => getBoardSalaryOptions(request),
  getPosting: (postingId) => getBoardPosting(postingId),
};

/** The jobs view's data source; the inbox's when no provider is above. */
export const JobsDataContext = createContext<JobsData>(MEMBER_JOBS_DATA);

export function useJobsData(): JobsData {
  return useContext(JobsDataContext);
}
