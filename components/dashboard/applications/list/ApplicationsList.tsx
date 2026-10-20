"use client";

import React from "react";
import {
  Box,
  Card,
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
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import { JOBS_SELECT_MENU_PROPS } from "../../views/jobs-for-you/components/TailorCvDialog";
import { StatusDot } from "../ApplicationDrawer";
import { APPLICATION_STATUS_LABELS, APPLICATION_STATUS_ORDER } from "../applicationStatus";
import { followUpOf, formatDay } from "../applicationDates";
import { CARD_ATTR, CARD_TITLE_ATTR } from "../board/ApplicationBoardCard";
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
}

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
  onSelect,
  onMove,
  onOpen,
}: {
  application: Application;
  position: number;
  selected: boolean;
} & Pick<ApplicationsListProps, "onSelect" | "onMove" | "onOpen">) {
  const company = application.company_name;
  const outcome = closedOutcome(application);
  const followUpDate = shownFollowUpDate(application);
  const followUp = followUpDate ? followUpOf(followUpDate) : null;

  return (
    <TableRow hover selected={selected} {...{ [CARD_ATTR]: application.id }}>
      <TableCell padding="checkbox">
        <Checkbox
          size="small"
          checked={selected}
          onClick={(event) => onSelect(application.id, position, event.shiftKey)}
          slotProps={{ input: { "aria-label": `Select ${company}` } }}
        />
      </TableCell>
      <TableCell>
        <Link
          component="button"
          type="button"
          underline="hover"
          onClick={() => onOpen(application.id)}
          {...{ [CARD_TITLE_ATTR]: "" }}
          sx={{
            display: "block",
            maxWidth: "100%",
            color: "text.primary",
            fontWeight: 600,
            typography: "body2",
            textAlign: "left",
            ...ellipsisSx,
          }}
        >
          {company}
        </Link>
        {application.job_title && (
          <Typography variant="caption" component="div" color="text.secondary" title={application.job_title} sx={ellipsisSx}>
            {application.job_title}
          </Typography>
        )}
      </TableCell>
      <TableCell>
        <TextField
          select
          size="small"
          value={application.status}
          onChange={(event) => onMove(application.id, event.target.value as ApplicationStatus)}
          slotProps={{
            select: { MenuProps: JOBS_SELECT_MENU_PROPS },
            htmlInput: { "aria-label": `Status of ${company}` },
          }}
          sx={{
            width: "100%",
            "& .MuiInputBase-root": { typography: "body2" },
            "& .MuiSelect-select": { display: "flex", alignItems: "center", py: 0.5 },
          }}
        >
          {APPLICATION_STATUS_ORDER.map((status) => (
            <MenuItem key={status} value={status}>
              <Box sx={{ display: "flex", alignItems: "center" }}>
                <StatusDot status={status} />
                {APPLICATION_STATUS_LABELS[status]}
              </Box>
            </MenuItem>
          ))}
        </TextField>
        {outcome && (
          <Typography variant="caption" component="div" color="text.secondary" sx={{ mt: 0.5 }}>
            {outcome}
          </Typography>
        )}
      </TableCell>
      <TableCell>
        {application.cv ? (
          <Typography variant="body2" title={application.cv.cv_name || "Untitled CV"} sx={ellipsisSx}>
            {application.cv.cv_name || "Untitled CV"}
          </Typography>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No CV
          </Typography>
        )}
      </TableCell>
      <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDay(application.application_date)}</TableCell>
      <TableCell sx={{ whiteSpace: "nowrap", color: followUp?.overdue ? "error.main" : undefined }}>
        {followUp?.text}
      </TableCell>
      <TableCell>
        {application.source && (
          <Typography variant="body2" title={application.source} sx={ellipsisSx}>
            {application.source}
          </Typography>
        )}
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
 * row shown. As tall as the board at most, its header stays in view.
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
}: ApplicationsListProps) {
  const selectedCount = applications.filter((application) => selectedIds.has(application.id)).length;
  const allSelected = applications.length > 0 && selectedCount === applications.length;
  const header = { sort, onSortChange };

  return (
    <Card variant="outlined">
      <TableContainer sx={[{ maxHeight: "calc(100vh - 48px)" }, thinScrollbarSx]}>
        <Table
          size="small"
          stickyHeader
          aria-label="Applications"
          sx={{
            tableLayout: "fixed",
            minWidth: 720,
            "& .MuiTableCell-stickyHeader": { bgcolor: "background.paper", fontWeight: 600 },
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
                  slotProps={{ input: { "aria-label": "Select every application shown" } }}
                />
              </TableCell>
              <SortableHeader sortKey="company" label="Company" sx={{ width: "26%" }} {...header} />
              <SortableHeader sortKey="status" label="Status" sx={{ width: 152 }} {...header} />
              <TableCell>CV</TableCell>
              <SortableHeader sortKey="applied" label="Applied" sx={{ width: 96 }} {...header} />
              <SortableHeader sortKey="followUp" label="Follow-up" sx={{ width: 148 }} {...header} />
              <TableCell>Source</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {applications.map((application, position) => (
              <ApplicationRow
                key={application.id}
                application={application}
                position={position}
                selected={selectedIds.has(application.id)}
                onSelect={onSelect}
                onMove={onMove}
                onOpen={onOpen}
              />
            ))}
            {applications.length === 0 && (
              <TableRow>
                <TableCell colSpan={COLUMN_COUNT} sx={{ py: 4, textAlign: "center", color: "text.secondary", borderBottom: 0 }}>
                  No applications match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Card>
  );
}
