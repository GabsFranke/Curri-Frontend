"use client";

import { Chip, Tooltip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import { intlLocale } from "@/lib/i18n/format";
import type { JobsText } from "@/lib/jobs/jobsText";
import { useJobsText } from "@/lib/jobs/useJobsText";
import { useHydrated } from "@/hooks/useHydrated";

export interface StaleBadgeProps {
  /** ISO 8601 posting date (`JobListing.postedDate`), '' when unknown. */
  postedDate: string;
  /** When the listing expires (`JobListing.expiresAt`); named in the tooltip once it has passed. */
  expiresAt?: string | null;
  sx?: SxProps<Theme>;
}

function formatDate(iso: string | undefined, timeZone: string | undefined, locale: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(intlLocale(locale), { year: "numeric", month: "short", day: "numeric", timeZone });
}

/**
 * Tooltip text: why the posting may be closed, from its expiry (once
 * passed) and posted date.
 */
function getStaleTooltip(
  postedDate: string,
  expiresAt: string | null | undefined,
  timeZone: string | undefined,
  now: number | null,
  { t, locale }: JobsText
): string {
  const posted = formatDate(postedDate, timeZone, locale);
  const expiry = expiresAt ? new Date(expiresAt).getTime() : Number.NaN;
  const expired =
    now !== null && !Number.isNaN(expiry) && expiry <= now
      ? formatDate(expiresAt ?? undefined, timeZone, locale)
      : null;
  return [
    t("stale.noLongerAccepting"),
    expired && t("stale.expiredOn", { date: expired }),
    posted ? t("stale.postedOn", { date: posted }) : t("stale.postedUnknown"),
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * "May be closed" chip for a stale posting (D12: posted more than 90 days ago,
 * or past its expiry date). The label carries the meaning, so colour is never
 * the only signal. The chip is focusable so keyboard users reach the tooltip;
 * the tooltip text is its accessible description.
 */
export default function StaleBadge({ postedDate, expiresAt, sx }: StaleBadgeProps) {
  // The server's time zone and clock are not the browser's: until hydrated,
  // dates show in UTC and the expiry clause is left out.
  const hydrated = useHydrated();
  const text = useJobsText();
  const timeZone = hydrated ? undefined : "UTC";
  const tooltip = getStaleTooltip(postedDate, expiresAt, timeZone, hydrated ? Date.now() : null, text);
  return (
    <Tooltip title={tooltip} describeChild arrow>
      <Chip
        size="small"
        variant="outlined"
        color="warning"
        icon={<EventBusyOutlinedIcon />}
        label={text.t("stale.label")}
        tabIndex={0}
        data-stale
        sx={Array.isArray(sx) ? sx : [sx]}
      />
    </Tooltip>
  );
}
