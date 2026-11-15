"use client";

import { Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { intlLocale } from "@/lib/i18n/format";
import { englishText } from "@/lib/jobs/jobsText";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { BoardStats } from "@/types/jobs.types";

/** A count as the site writes it: "21,509". */
export const formatCount = (value: number, locale = "en"): string => value.toLocaleString(intlLocale(locale));

/** "21,509 open jobs from 1,966 companies": the board's stats in words, for any place that names them. */
export function openJobsText({ jobs, companies }: Pick<BoardStats, "jobs" | "companies">, { t } = englishText): string {
  return t("stats.openJobs", { jobs, companies });
}

/** Company job boards checked within this long of the stats count as checked daily. */
export const BOARD_CHECK_FRESH_MS = 36 * 60 * 60 * 1000;

/** "Oct 15, 2026": a date in UTC, the same on the server and in the browser. */
export function formatCheckedDate(iso: string, { locale } = englishText): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale), {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export interface BoardStatsLineProps {
  /** Nothing renders without them (not computed yet, or the request failed). */
  stats: BoardStats | null | undefined;
  sx?: SxProps<Theme>;
}

/**
 * The public board's stats line: "21,509 open jobs from 1,966 companies."
 * then how fresh they are: "Updated daily; company job boards last checked
 * Oct 15, 2026." when the boards were checked within 36 hours of the stats,
 * else "Company job boards last checked Oct 15, 2026.", and nothing more
 * before any check. Measured against the stats' own time, so the server
 * and the browser write the same words.
 */
export default function BoardStatsLine({ stats, sx }: BoardStatsLineProps) {
  const text = useJobsText();
  if (!stats) return null;
  const { t } = text;
  const checkedAt = stats.checkedAt ? new Date(stats.checkedAt) : null;
  const checked = checkedAt !== null && !Number.isNaN(checkedAt.getTime());
  const fresh =
    checked && new Date(stats.computedAt).getTime() - (checkedAt as Date).getTime() <= BOARD_CHECK_FRESH_MS;

  return (
    <Typography
      variant="body1"
      sx={[{
        color: "text.secondary"
      }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {checked && stats.checkedAt
        ? t.rich(fresh ? "stats.lineFresh" : "stats.lineChecked", {
            stats: openJobsText(stats, text),
            date: formatCheckedDate(stats.checkedAt, text),
            time: (chunks) => <time dateTime={stats.checkedAt ?? undefined}>{chunks}</time>,
          })
        : t("stats.line", { stats: openJobsText(stats, text) })}
    </Typography>
  );
}
