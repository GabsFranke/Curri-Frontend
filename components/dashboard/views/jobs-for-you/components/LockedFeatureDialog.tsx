"use client";

import { useRef } from "react";
import { useLocale } from "next-intl";
import { Button, Typography } from "@mui/material";
import { openJobsText } from "@/components/jobs/BoardStatsLine";
import JobsDialog from "@/components/jobs/JobsDialog";
import { getPathname } from "@/i18n/navigation";
import { logInHref, signUpHref } from "@/lib/jobs/boardUrlState";
import type { BoardStats } from "@/types/jobs.types";
import type { LockedFeature } from "../context/JobsAccessContext";
import { LOCKED_FEATURES } from "./lockedFeatures";

export interface LockedFeatureDialogProps {
  /** The feature whose locked control was pressed; null while closed. */
  feature: LockedFeature | null;
  /** Where signing up (or in) lands: Jobs For You with the board's search (`carryOverPath`), as a path without the locale prefix. */
  returnTo: string;
  /** Already signed in: one link straight to `returnTo` instead of sign-up and log-in. */
  signedIn: boolean;
  /** The board's open jobs and companies: one more line when present. */
  stats?: BoardStats | null;
  onClose: () => void;
}

/**
 * The public board's prompt for a feature that needs an account: it names
 * the feature (`LOCKED_FEATURES`), says how big the board is when the stats
 * are known ("21,509 open jobs from 1,966 companies, free to search."), and
 * offers "Sign up free" and "Log in", both coming back to `returnTo`, or
 * "Not now". A visitor who is signed in gets "Open in Jobs For You"
 * instead. The links are plain anchors, so `/auth` is never prefetched. A
 * modal: nothing under it moves while it is open, and focus goes back to
 * the locked control when it closes.
 */
export default function LockedFeatureDialog({
  feature,
  returnTo,
  signedIn,
  stats = null,
  onClose,
}: LockedFeatureDialogProps) {
  const locale = useLocale();
  // The words stay while the dialog fades out.
  const shownRef = useRef<{ feature: LockedFeature; returnTo: string } | null>(null);
  if (feature) shownRef.current = { feature, returnTo };
  const shown = shownRef.current;
  const copy = shown ? LOCKED_FEATURES[shown.feature] : null;
  // The prefixed address, for the link and for Auth0 to come back to.
  const target = getPathname({ href: shown?.returnTo ?? returnTo, locale });

  return (
    <JobsDialog
      open={feature !== null}
      onClose={onClose}
      maxWidth="xs"
      fullScreen={false}
      title={copy?.title ?? ""}
      subtitle={copy?.line}
      actions={
        signedIn ? (
          <Button variant="contained" href={target}>
            Open in Jobs For You
          </Button>
        ) : (
          <>
            <Button onClick={onClose}>Not now</Button>
            <Button href={logInHref(target)}>Log in</Button>
            <Button variant="contained" href={signUpHref(target)}>
              Sign up free
            </Button>
          </>
        )
      }
    >
      {stats && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {`${openJobsText(stats)}, free to search.`}
        </Typography>
      )}
    </JobsDialog>
  );
}
