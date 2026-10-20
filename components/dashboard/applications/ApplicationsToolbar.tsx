"use client";

import React, { useRef } from "react";
import { Box, Divider, IconButton, InputAdornment, TextField } from "@mui/material";
import {
  Clear as ClearIcon,
  DescriptionOutlined as CvIcon,
  Search as SearchIcon,
} from "@mui/icons-material";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import FilterPill from "../views/jobs-for-you/components/FilterPill";
import { getCvLabel } from "../views/jobs-for-you/components/TailorCvDialog";
import { ChoiceItem, MenuButton } from "../cv-gallery/CVGalleryToolbar";
import { NO_CV_FILTER } from "../cv-management/cvRoutes";
import { flowNodeFullLabel, type FlowNodeId } from "./summary/jobSearchFlow";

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
 * The Applications page's filters, in the gallery's toolbar style: search
 * over company, job title and CV name; "CV: All CVs", a menu of All CVs, No
 * CV and each CV by name; and, while the board follows a node of the chart,
 * a pill naming it with its own remove button. Search and CV filter the
 * chart and the board; the chart's pill filters the board only.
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
}: ApplicationsToolbarProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
      <TextField
        size="small"
        placeholder="Search by company, job title or CV"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        inputRef={searchRef}
        slotProps={{
          htmlInput: { "aria-label": "Search applications" },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
            endAdornment: search ? (
              <InputAdornment position="end">
                <IconButton size="small" aria-label="Clear search" onClick={() => onSearchChange("")}>
                  <ClearIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ) : undefined,
          },
        }}
        sx={{ flex: "1 1 260px", maxWidth: { sm: 380 }, "& .MuiInputBase-root": { height: 36 } }}
      />

      <MenuButton
        label="CV"
        value={cvFilterLabel(cvFilter, cvs, cvFilterName)}
        icon={<CvIcon />}
        menuLabel="Show applications sent with"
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
    </Box>
  );
}
