"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Box,
  Checkbox,
  Link,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from "@mui/material";
import type { Application } from "@/lib/api/applications";
import type { ApplicationStatus } from "../../cv-management/types";
import CompanyTile from "@/components/jobs/CompanyTile";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import AddToChatButton from "@/components/ui/AddToChatButton";
import { JOBS_SELECT_MENU_PROPS } from "../../views/jobs-for-you/components/cvOptions";
import { StatusDot } from "../ApplicationDrawer";
import { APPLICATION_STATUS_ORDER, statusLabel } from "../applicationStatus";
import { followUpOf, formatDay } from "../applicationDates";
import { CARD_ATTR, CARD_TITLE_ATTR, NoDrag, applicationChatItem } from "../board/ApplicationBoardCard";
import { closedOutcome } from "../board/boardColumns";
import { nextListSort, shownFollowUpDate, type ListSort, type ListSortKey } from "./listSort";

/** Columns of the table, checkbox included (for the row that says nothing matches). */
const COLUMN_COUNT = 7;

const ellipsisSx = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

export interface ApplicationsListProps {
  /** The rows, in the sort's order (`sortApplications`). */
  applications: readonly Application[];
  sort: ListSort;
  onSortChange: (sort: ListSort) => void;
  selectedIds: ReadonlySet<string>;
  /** A row's checkbox: `range` (Shift) adds every row from the last one toggled to this one (`position`). */
  onSelect: (id: string, position: number, range: boolean) => void;
  /** The header's checkbox: every row shown, or none. */
  onSelectAll: (selected: boolean) => void;
  /** A status chosen in a row (optimistic, `moveApplication`). */
  onMove: (id: string, status: ApplicationStatus) => void;
  onOpen: (id: string) => void;
  /** Rows a bulk move on its way includes: their status waits for it. */
  busyIds?: ReadonlySet<string>;
}

const NO_IDS: ReadonlySet<string> = new Set();

function SortableHeader({
  sortKey,
  label,
  sort,
  onSortChange,
  sx,
}: {
  sortKey: ListSortKey;
  label: string;
  sort: ListSort;
  onSortChange: (sort: ListSort) => void;
  sx?: React.ComponentProps<typeof TableCell>["sx"];
}) {
  const active = sort.key === sortKey;
  return (
    <TableCell sortDirection={active ? sort.direction : false} sx={sx}>
      <TableSortLabel
        active={active}
        direction={active ? sort.direction : "asc"}
        onClick={() => onSortChange(nextListSort(sort, sortKey))}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );
}

function ApplicationRow({
  application,
  position,
  selected,
  busy,
  onSelect,
  onMove,
  onOpen,
}: {
  application: Application;
  position: number;
  selected: boolean;
  busy: boolean;
} & Pick<ApplicationsListProps, "onSelect" | "onMove" | "onOpen">) {
  const t = useTranslations("app.applications");
  const locale = useLocale();
  const company = application.company_name;
  // The row's controls name it as the row shows it: "Stripe, Frontend Engineer".
  const rowName = application.job_title ? `${company}, ${application.job_title}` : company;
  const outcome = closedOutcome(application, t);
  const followUpDate = shownFollowUpDate(application);
  const followUp = followUpDate ? followUpOf(followUpDate, t) : null;

  const cvName = application.cv ? application.cv.cv_name || t("card.untitledCv") : null;
  const chatItem = applicationChatItem(application, t);

  return (
    <TableRow hover selected={selected} {...{ [CARD_ATTR]: application.id }}>
      <TableCell padding="checkbox">
        <Checkbox
          size="small"
          checked={selected}
          onClick={(event) => onSelect(application.id, position, event.shiftKey)}
          slotProps={{ input: { "aria-label": t("list.select", { name: rowName }) } }}
        />
      </TableCell>
      <TableCell>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <CompanyTile name={company} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Link
              component="button"
              type="button"
              underline="hover"
              onClick={() => onOpen(application.id)}
              {...{ [CARD_TITLE_ATTR]: "" }}
              sx={{
                display: "block",
                maxWidth: "100%",
                typography: "body2",
                fontWeight: 600,
                color: "text.primary",
                textAlign: "left",
                ...ellipsisSx,
              }}
            >
              {company}
            </Link>
            {application.job_title && (
              <Typography
                variant="caption"
                component="div"
                title={application.job_title}
                sx={[{
                  color: "text.secondary"
                }, ...(Array.isArray(ellipsisSx) ? ellipsisSx : [ellipsisSx])]}>
                {application.job_title}
              </Typography>
            )}
          </Box>
          <NoDrag>
            <AddToChatButton item={chatItem} label={chatItem.label} />
          </NoDrag>
        </Box>
      </TableCell>
      <TableCell>
        <TextField
          select
          size="small"
          variant="standard"
          value={application.status}
          onChange={(event) => onMove(application.id, event.target.value as ApplicationStatus)}
          disabled={busy}
          slotProps={{
            input: { disableUnderline: true },
            select: { MenuProps: JOBS_SELECT_MENU_PROPS },
            htmlInput: { "aria-label": t("list.statusOf", { name: rowName }) },
          }}
          sx={(theme) => ({
            maxWidth: "100%",
            // A quiet select: its value and arrow, a tint under the pointer or on focus, and a
            // primary ring when the keyboard brought focus there.
            "& .MuiInputBase-root": { typography: "body2", borderRadius: 1 },
            "& .MuiInputBase-root:hover, & .MuiInputBase-root.Mui-focused": { bgcolor: "action.hover" },
            "& .MuiSelect-select": { display: "flex", alignItems: "center", py: 0.5, pl: 0.5, borderRadius: 1 },
            "& .MuiSelect-select:focus": { bgcolor: "transparent" },
            "& .MuiSelect-select:focus-visible": {
              outline: `2px solid ${theme.palette.primary.main}`,
              outlineOffset: -2,
            },
          })}
        >
          {APPLICATION_STATUS_ORDER.map((status) => (
            <MenuItem key={status} value={status}>
              <Box sx={{ display: "flex", alignItems: "center" }}>
                <StatusDot status={status} />
                {statusLabel(status, t)}
              </Box>
            </MenuItem>
          ))}
        </TextField>
        {outcome && (
          <Typography
            variant="caption"
            component="div"
            sx={{
              color: "text.secondary",
              pl: 0.5,
              lineHeight: 1.3
            }}>
            {outcome}
          </Typography>
        )}
      </TableCell>
      <TableCell title={cvName ?? undefined} sx={[ellipsisSx, cvName ? {} : { color: "text.secondary" }]}>
        {cvName ?? t("list.noCv")}
      </TableCell>
      <TableCell sx={ellipsisSx}>{formatDay(application.application_date, new Date(), locale)}</TableCell>
      <TableCell sx={[ellipsisSx, followUp?.overdue ? { color: "error.main" } : {}]}>{followUp?.text}</TableCell>
      <TableCell title={application.source ?? undefined} sx={ellipsisSx}>
        {application.source}
      </TableCell>
    </TableRow>
  );
}

/**
 * ApplicationsList Component
 *
 * The applications as a table, one row each: a checkbox (Shift adds a
 * range), the company (opens the application) with its job title, the
 * status as a select (and how a closed one ended), the CV it was sent with,
 * the day applied, the follow-up while open, and the source. Company,
 * Status, Applied and Follow-up sort; the header's checkbox selects every
 * row shown. A row's checkbox and status are named with its company and
 * job title; its status waits while a bulk move includes it. In an
 * outlined panel as tall as the window at most, its header stays in view.
 */
export default function ApplicationsList({
  applications,
  sort,
  onSortChange,
  selectedIds,
  onSelect,
  onSelectAll,
  onMove,
  onOpen,
  busyIds = NO_IDS,
}: ApplicationsListProps) {
  const t = useTranslations("app.applications");
  const selectedCount = applications.filter((application) => selectedIds.has(application.id)).length;
  const allSelected = applications.length > 0 && selectedCount === applications.length;
  const header = { sort, onSortChange };

  return (
    <Box
      sx={(theme) => ({
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.lg}px`,
        bgcolor: "background.paper",
        overflow: "hidden",
      })}
    >
      <TableContainer sx={[{ maxHeight: "calc(100vh - 48px)" }, thinScrollbarSx]}>
        <Table
          size="small"
          stickyHeader
          aria-label={t("list.table")}
          sx={{
            tableLayout: "fixed",
            // Company takes what the other columns leave, never under 120px (784 = 120 + the other six).
            minWidth: 784,
            // Narrow gutters, so seven columns fit beside the chat.
            "& .MuiTableCell-root:last-of-type": { pr: 2 },
            "& .MuiTableCell-root": { px: 1, borderColor: "divider" },
            "& .MuiTableCell-root.MuiTableCell-paddingCheckbox": { width: 48, pl: 1.5, pr: 1 },
            "& .MuiTableCell-stickyHeader": {
              bgcolor: "background.paper",
              typography: "caption",
              fontWeight: 600,
              color: "text.secondary",
            },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  size="small"
                  checked={allSelected}
                  indeterminate={selectedCount > 0 && !allSelected}
                  disabled={applications.length === 0}
                  onChange={() => onSelectAll(!allSelected)}
                  slotProps={{ input: { "aria-label": t("list.selectAll") } }}
                />
              </TableCell>
              <SortableHeader sortKey="company" label={t("list.company")} {...header} />
              <SortableHeader sortKey="status" label={t("list.status")} sx={{ width: 152 }} {...header} />
              <TableCell sx={{ width: 100 }}>{t("list.cv")}</TableCell>
              <SortableHeader sortKey="applied" label={t("list.applied")} sx={{ width: 96 }} {...header} />
              <SortableHeader sortKey="followUp" label={t("list.followUp")} sx={{ width: 148 }} {...header} />
              <TableCell sx={{ width: 120 }}>{t("list.source")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {applications.map((application, position) => (
              <ApplicationRow
                key={application.id}
                application={application}
                position={position}
                selected={selectedIds.has(application.id)}
                busy={busyIds.has(application.id)}
                onSelect={onSelect}
                onMove={onMove}
                onOpen={onOpen}
              />
            ))}
            {applications.length === 0 && (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} sx={{ py: 4, textAlign: "center", color: "text.secondary", borderBottom: 0 }}>
                  {t("list.noMatch")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
