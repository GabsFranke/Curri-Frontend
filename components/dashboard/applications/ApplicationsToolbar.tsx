"use client";

import React, { useRef } from "react";
import { Box, Divider, IconButton, InputBase, ToggleButton, ToggleButtonGroup } from "@mui/material";
import {
  Clear as ClearIcon,
  DescriptionOutlined as CvIcon,
  Search as SearchIcon,
  ViewKanbanOutlined as BoardIcon,
  ViewListOutlined as ListIcon,
} from "@mui/icons-material";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import FilterPill from "../views/jobs-for-you/components/FilterPill";
import { getCvLabel } from "../views/jobs-for-you/components/cvOptions";
import { ChoiceItem, MenuButton } from "../cv-gallery/CVGalleryToolbar";
import { NO_CV_FILTER } from "../cv-management/cvRoutes";
import { flowNodeFullLabel, type FlowNodeId } from "./summary/jobSearchFlow";
import type { ApplicationsViewMode } from "./useApplicationsUrlState";

export interface ApplicationsToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  /** The CV filter: a CV's id, `NO_CV_FILTER`, or null for all CVs. */
  cvFilter: string | null;
  onCvFilterChange: (cvFilter: string | null) => void;
  /** The user's CVs, offered by name. */
  cvs: readonly CvMetadata[] | undefined;
  /** The filtered CV's name when it is not among `cvs` (from its applications). */
  cvFilterName?: string;
  /** The chart node the board is filtered to, shown as a removable pill. */
  chartFilter: FlowNodeId | null;
  onClearChartFilter: () => void;
  /** Board or list, chosen at the toolbar's right. */
  view: ApplicationsViewMode;
  onViewChange: (view: ApplicationsViewMode) => void;
}

/** What the CV filter button says after "CV:". */
export function cvFilterLabel(cvFilter: string | null, cvs: readonly CvMetadata[] | undefined, fallback?: string) {
  if (cvFilter === null) return "All CVs";
  if (cvFilter === NO_CV_FILTER) return "No CV";
  const cv = cvs?.find((item) => item.id === cvFilter);
  return cv ? getCvLabel(cv) : (fallback ?? "Unknown CV");
}

/**
 * ApplicationsToolbar Component
 *
 * The slim row of filters right above the board or list: search over
 * company, job title and CV name; "CV: All CVs", a menu of All CVs, No CV
 * and each CV by name; and, while the board follows a node of the chart, a
 * pill naming it with its own remove button; at the right, a Board / List
 * segment. Search and CV filter the panels above and the applications; the
 * chart's pill filters the applications only.
 */
export default function ApplicationsToolbar({
  search,
  onSearchChange,
  cvFilter,
  onCvFilterChange,
  cvs,
  cvFilterName,
  chartFilter,
  onClearChartFilter,
  view,
  onViewChange,
}: ApplicationsToolbarProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
      <Box
        sx={(theme) => ({
          display: "flex",
          alignItems: "center",
          gap: 1,
          height: 34,
          flex: "1 1 15rem",
          maxWidth: "24rem",
          minWidth: 0,
          pl: 1.25,
          pr: 0.5,
          borderRadius: `${theme.tokens.radius.md}px`,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
          color: "text.secondary",
          transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
          "&:focus-within": { borderColor: "primary.main" },
        })}
      >
        <SearchIcon fontSize="small" aria-hidden />
        <InputBase
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          inputRef={searchRef}
          placeholder="Search by company, job title or CV"
          inputProps={{ "aria-label": "Search applications" }}
          sx={{ flex: 1, minWidth: 0, color: "text.primary", typography: "body2" }}
        />
        {search && (
          <IconButton size="small" aria-label="Clear search" onClick={() => onSearchChange("")} sx={{ p: 0.5 }}>
            <ClearIcon fontSize="small" />
          </IconButton>
        )}
      </Box>

      <MenuButton
        label="CV"
        value={cvFilterLabel(cvFilter, cvs, cvFilterName)}
        icon={<CvIcon />}
        menuLabel="Show applications sent with"
        sx={{ height: 34 }}
      >
        {(close) => {
          const choose = (next: string | null) => () => {
            onCvFilterChange(next);
            close();
          };
          return [
            <ChoiceItem key="all" checked={cvFilter === null} label="All CVs" onClick={choose(null)} />,
            <ChoiceItem key="none" checked={cvFilter === NO_CV_FILTER} label="No CV" onClick={choose(NO_CV_FILTER)} />,
            ...((cvs ?? []).length > 0 ? [<Divider key="divider" />] : []),
            ...(cvs ?? []).map((cv) => (
              <ChoiceItem key={cv.id} checked={cvFilter === cv.id} label={getCvLabel(cv)} onClick={choose(cv.id)} />
            )),
          ];
        }}
      </MenuButton>

      {chartFilter && (
        <FilterPill
          label={`Chart: ${flowNodeFullLabel(chartFilter)}`}
          removeLabel="Remove the chart filter"
          onRemove={() => {
            onClearChartFilter();
            // The pill goes away with its button: focus stays in the toolbar.
            searchRef.current?.focus();
          }}
        />
      )}

      <ToggleButtonGroup
        exclusive
        size="small"
        value={view}
        onChange={(_event, next: ApplicationsViewMode | null) => next && onViewChange(next)}
        aria-label="Show the applications as"
        sx={(theme) => ({
          ml: "auto",
          p: 0.375,
          gap: 0.25,
          borderRadius: `${theme.tokens.radius.md - 1}px`,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.default",
          "& .MuiToggleButton-root": {
            height: 26,
            px: 1.25,
            gap: 0.75,
            border: 0,
            borderRadius: `${theme.tokens.radius.sm}px !important`,
            textTransform: "none",
            typography: "caption",
            fontWeight: 500,
            "& .MuiSvgIcon-root": { fontSize: theme.typography.body2.fontSize },
            // The chosen view reads strongest (the theme's default action colour is brighter than its text in some dark themes).
            color: "text.secondary",
            transition: `background-color ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
            "&.Mui-selected, &.Mui-selected:hover": {
              color: "text.primary",
              bgcolor: "background.alternate",
              boxShadow: `0 0 0 1px ${theme.palette.divider}`,
            },
          },
        })}
      >
        <ToggleButton value="board">
          <BoardIcon fontSize="small" />
          Board
        </ToggleButton>
        <ToggleButton value="list">
          <ListIcon fontSize="small" />
          List
        </ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}
