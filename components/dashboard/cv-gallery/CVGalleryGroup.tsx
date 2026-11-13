"use client";

import React, { useId } from "react";
import { Box, ButtonBase, Checkbox, Typography } from "@mui/material";
import { ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import { CvMetadata } from "../cv-view/types/cv.types";
import { REDUCED_MOTION } from "@/lib/motion";
import type { CvGroup } from "./groupCvs";

/** The narrowest card before the grid drops a column (the collection's). */
export const GALLERY_CARD_MIN_WIDTH = 220;

/** Width of the page preview on a gallery card (a CV's first page, a template). */
export const GALLERY_THUMBNAIL_WIDTH = 148;

/** Height of the preview's placeholder on a loading gallery card. */
export const GALLERY_SKELETON_HEIGHT = 210;

/** Card columns as the collection lays them out; empty columns keep every card the same size. */
export const GALLERY_GRID_SX = {
  display: "grid",
  gap: 2,
  gridTemplateColumns: `repeat(auto-fill, minmax(min(${GALLERY_CARD_MIN_WIDTH}px, 100%), 1fr))`,
} as const;

/**
 * The narrowest CV card (the prototype's): four to a row on a full-width
 * page, three beside the open chat on a 1440px screen, never five.
 */
export const CV_CARD_MIN_WIDTH = 230;

/** The CV gallery's columns. */
export const CV_GRID_SX = {
  ...GALLERY_GRID_SX,
  gridTemplateColumns: `repeat(auto-fill, minmax(min(${CV_CARD_MIN_WIDTH}px, 100%), 1fr))`,
} as const;

interface CVGalleryGroupProps {
  group: CvGroup;
  /** False for "Group by: None": one flat grid, no header. */
  showHeader: boolean;
  collapsed: boolean;
  onToggleCollapsed: (groupKey: string) => void;
  selectedIds: ReadonlySet<string>;
  /** Something is selected: the group's select-all checkbox always shows. */
  selecting: boolean;
  /** The group's select-all: selects (or deselects) its CVs. */
  onSelectGroup: (ids: string[], selected: boolean) => void;
  /** `index`: the card's place inside this group. */
  renderCard: (cv: CvMetadata, index: number) => React.ReactNode;
}

/**
 * CVGalleryGroup Component
 *
 * A collapsible group of the All CVs gallery, across the whole row of the
 * collection's grid: a heading that holds the collapse button (chevron,
 * label, count), a rule to the edge, and a select-all checkbox (partly
 * checked when some of its CVs are selected; shown on hover or focus, or
 * while selecting). A collapsed group renders no cards.
 */
const CVGalleryGroup: React.FC<CVGalleryGroupProps> = ({
  group,
  showHeader,
  collapsed,
  onToggleCollapsed,
  selectedIds,
  selecting,
  onSelectGroup,
  renderCard,
}) => {
  const gridId = useId();
  const ids = group.cvs.map((cv) => cv.id);
  const selectedCount = ids.filter((id) => selectedIds.has(id)).length;
  const allSelected = ids.length > 0 && selectedCount === ids.length;
  const checkboxVisible = selecting || selectedCount > 0;

  return (
    <Box
      component="section"
      aria-label={showHeader ? group.label : undefined}
      sx={{ gridColumn: "1 / -1", minWidth: 0, mb: showHeader ? 1.5 : 0 }}
    >
      {showHeader && (
        <Box
          sx={(theme) => ({
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            mb: 1.5,
            "& .cv-group-select": {
              opacity: checkboxVisible ? 1 : 0,
              transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
              [REDUCED_MOTION]: { transition: "none" },
            },
            "&:hover .cv-group-select, &:focus-within .cv-group-select": { opacity: 1 },
            "@media (hover: none)": { "& .cv-group-select": { opacity: 1 } },
          })}
        >
          <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600, lineHeight: 1.4 }}>
            <ButtonBase
              onClick={() => onToggleCollapsed(group.key)}
              aria-expanded={!collapsed}
              aria-controls={gridId}
              sx={(theme) => ({
                borderRadius: `${theme.tokens.radius.sm}px`,
                pr: 0.75,
                py: 0.25,
                ml: -0.5,
                gap: 0.75,
                font: "inherit",
                color: "inherit",
                "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
              })}
            >
              <ExpandMoreIcon
                fontSize="small"
                sx={(theme) => ({
                  color: "text.secondary",
                  transition: `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
                  transform: collapsed ? "rotate(-90deg)" : "rotate(0deg)",
                  [REDUCED_MOTION]: { transition: "none" },
                })}
              />
              <span>{group.label}</span>
              <Box
                component="span"
                sx={(theme) => ({
                  minWidth: 22,
                  height: 20,
                  px: 0.75,
                  borderRadius: `${theme.tokens.radius.pill}px`,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  typography: "caption",
                  fontFamily: theme.tokens.font.mono,
                  fontWeight: 500,
                  lineHeight: 1,
                  bgcolor: "background.alternate",
                  color: "text.secondary",
                })}
              >
                {group.cvs.length}
              </Box>
            </ButtonBase>
          </Typography>
          <Box aria-hidden sx={{ flex: 1, height: "1px", bgcolor: "divider" }} />
          <Checkbox
            className="cv-group-select"
            size="small"
            checked={allSelected}
            indeterminate={selectedCount > 0 && !allSelected}
            disabled={collapsed}
            onChange={() => onSelectGroup(ids, !allSelected)}
            slotProps={{ input: { "aria-label": `Select all in ${group.label}` } }}
            sx={{ p: 0.5, mr: -0.5 }}
          />
        </Box>
      )}

      {!collapsed && (
        <Box id={gridId} sx={CV_GRID_SX}>
          {group.cvs.map((cv, index) => (
            <React.Fragment key={cv.id}>{renderCard(cv, index)}</React.Fragment>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default CVGalleryGroup;
