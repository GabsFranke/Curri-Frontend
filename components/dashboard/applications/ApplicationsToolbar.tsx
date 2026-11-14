"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Box, Divider, ToggleButton, ToggleButtonGroup } from "@mui/material";
import {
  DescriptionOutlined as CvIcon,
  ViewKanbanOutlined as BoardIcon,
  ViewListOutlined as ListIcon,
} from "@mui/icons-material";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import Toolbar from "@/components/ui/Toolbar";
import FilterPill from "../views/jobs-for-you/components/FilterPill";
import { getCvLabel } from "../views/jobs-for-you/components/cvOptions";
import { ChoiceItem, MenuButton } from "../cv-gallery/CVGalleryToolbar";
import { NO_CV_FILTER } from "../cv-management/cvRoutes";
import { flowNodeFullLabel, type FlowNodeId } from "./summary/jobSearchFlow";
import type { ApplicationsViewMode } from "./useApplicationsUrlState";
import type { ApplicationsT } from "./applicationsT";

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
export function cvFilterLabel(
  cvFilter: string | null,
  cvs: readonly CvMetadata[] | undefined,
  t: ApplicationsT,
  fallback?: string
) {
  if (cvFilter === null) return t("toolbar.allCvs");
  if (cvFilter === NO_CV_FILTER) return t("toolbar.noCv");
  const cv = cvs?.find((item) => item.id === cvFilter);
  return cv ? getCvLabel(cv, t("card.untitledCv")) : (fallback ?? t("toolbar.unknownCv"));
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
  const t = useTranslations("app.applications");
  const rowRef = useRef<HTMLDivElement>(null);
  return (
    <Box ref={rowRef}>
      <Toolbar
        search={{
          value: search,
          onChange: onSearchChange,
          placeholder: t("toolbar.searchPlaceholder"),
          label: t("toolbar.searchLabel"),
          onClear: () => onSearchChange(""),
        }}
      >
        <MenuButton
          label={t("toolbar.cv")}
          value={cvFilterLabel(cvFilter, cvs, t, cvFilterName)}
          icon={<CvIcon />}
          menuLabel={t("toolbar.cvMenu")}
        >
          {(close) => {
            const choose = (next: string | null) => () => {
              onCvFilterChange(next);
              close();
            };
            return [
              <ChoiceItem key="all" checked={cvFilter === null} label={t("toolbar.allCvs")} onClick={choose(null)} />,
              <ChoiceItem key="none" checked={cvFilter === NO_CV_FILTER} label={t("toolbar.noCv")} onClick={choose(NO_CV_FILTER)} />,
              ...((cvs ?? []).length > 0 ? [<Divider key="divider" />] : []),
              ...(cvs ?? []).map((cv) => (
                <ChoiceItem key={cv.id} checked={cvFilter === cv.id} label={getCvLabel(cv, t("card.untitledCv"))}onClick={choose(cv.id)} />
              )),
            ];
          }}
        </MenuButton>

        {chartFilter && (
          <FilterPill
            label={t("toolbar.chartPill", { label: flowNodeFullLabel(chartFilter, t) })}
            removeLabel={t("toolbar.removeChart")}
            onRemove={() => {
              onClearChartFilter();
              // The pill goes away with its button: focus stays in the toolbar.
              rowRef.current?.querySelector("input")?.focus();
            }}
          />
        )}

        <ToggleButtonGroup
          exclusive
          size="small"
          value={view}
          onChange={(_event, next: ApplicationsViewMode | null) => next && onViewChange(next)}
          aria-label={t("toolbar.viewLabel")}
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
            {t("toolbar.board")}
          </ToggleButton>
          <ToggleButton value="list">
            <ListIcon fontSize="small" />
            {t("toolbar.list")}
          </ToggleButton>
        </ToggleButtonGroup>
      </Toolbar>
    </Box>
  );
}
