"use client";

import { createContext, useContext } from "react";

/** A feature that needs an account (or AI): on the public board its control shows locked and names it. */
export type LockedFeature =
  | "match"
  | "score"
  | "autoScore"
  | "suggest"
  | "tailor"
  | "chat"
  | "save"
  | "hide"
  | "viewed"
  | "applied"
  | "savedSearches";

/** Who is looking at the jobs view, read by the controls that are locked for a visitor. */
export interface JobsAccess {
  /** A visitor of the public board: features that need an account show locked. */
  guest: boolean;
  /** Someone is signed in (always, in the inbox). */
  signedIn: boolean;
  /** A locked control was pressed: the page offers a sign-up for `feature`. */
  requestAccess: (feature: LockedFeature) => void;
}

/** The signed-in inbox: nothing is locked, so nothing asks for access. */
export const MEMBER_ACCESS: JobsAccess = {
  guest: false,
  signedIn: true,
  requestAccess: () => undefined,
};

/** Visitor or member; the member's when no provider is above. */
export const JobsAccessContext = createContext<JobsAccess>(MEMBER_ACCESS);

export function useJobsAccess(): JobsAccess {
  return useContext(JobsAccessContext);
}
