"use client";

import React from "react";
import { Link as LocaleLink } from "@/i18n/navigation";
import { Box, Pagination as MuiPagination, PaginationItem, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { useJobsText } from "@/lib/jobs/useJobsText";
import { isPlainClick } from "./plainClick";

/** Highest page the jobs search endpoints accept (`page` is an int 1..50). */
export const MAX_JOB_PAGES = 50;

export interface PaginationProps {
  /** Current 1-based page. */
  page: number;
  /** Page size. */
  limit: number;
  /** Total results across all pages. */
  total: number;
  /**
   * Called with the new page when a different page is chosen. With
   * `getPageHref`, only a plain left click on a page link calls it, and the
   * link then does not navigate; a middle, ctrl, cmd or shift click is left
   * to the browser.
   */
  onPageChange?: (page: number) => void;
  /** When set, every page item is a Next.js link to this href (public board). */
  getPageHref?: (page: number) => string;
  /** Upper bound on the page count, defaults to the API maximum of 50. */
  maxPages?: number;
  /** Shows "Showing 21 to 40 of 134 jobs" above the pages. Defaults to true. */
  showSummary?: boolean;
  /** What `total` counts, named in the summary: "jobs" (the default message) or e.g. "companies" for a stacked list. */
  unit?: string;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/** Page navigation for job results. Renders nothing when everything fits on one page. */
export default function Pagination({
  page,
  limit,
  total,
  onPageChange,
  getPageHref,
  maxPages = MAX_JOB_PAGES,
  showSummary = true,
  unit,
  disabled = false,
  sx,
}: PaginationProps) {
  const { t } = useJobsText();
  const pageCount = limit > 0 ? Math.min(Math.ceil(total / limit), maxPages) : 0;
  if (pageCount <= 1) return null;

  const current = Math.min(Math.max(1, page), pageCount);
  const first = (current - 1) * limit + 1;
  const last = Math.min(current * limit, total);

  return (
    <Box
      sx={[
        { display: "flex", flexDirection: "column", alignItems: "center", gap: 1 },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {showSummary && (
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {t("pagination.summary", { first, last, total, unit: unit ?? t("pagination.unitJobs") })}
        </Typography>
      )}
      <MuiPagination
        count={pageCount}
        page={current}
        disabled={disabled}
        color="primary"
        shape="rounded"
        getItemAriaLabel={(type, itemPage, selected) => {
          if (type === "page") return selected ? t("pagination.page", { page: itemPage ?? 0 }) : t("pagination.goToPage", { page: itemPage ?? 0 });
          if (type === "first") return t("pagination.goToFirst");
          if (type === "last") return t("pagination.goToLast");
          return type === "next" ? t("pagination.goToNext") : t("pagination.goToPrevious");
        }}
        onChange={(_event, next) => {
          if (next !== current) onPageChange?.(next);
        }}
        renderItem={(item) =>
          getPageHref && item.page !== null && !item.disabled ? (
            <PaginationItem
              component={LocaleLink}
              href={getPageHref(item.page)}
              {...item}
              onClick={
                onPageChange
                  ? (event: React.MouseEvent) => {
                      if (!isPlainClick(event)) return;
                      event.preventDefault();
                      item.onClick(event);
                    }
                  : item.onClick
              }
            />
          ) : (
            <PaginationItem {...item} />
          )
        }
      />
    </Box>
  );
}
