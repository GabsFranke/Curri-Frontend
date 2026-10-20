"use client";

import React, { useId } from "react";
import { Box, ButtonBase, Checkbox, Typography } from "@mui/material";
import { ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import { CvMetadata } from "../cv-view/types/cv.types";
import type { CvGroup } from "./groupCvs";

/** Card columns: two on a phone, more as the width allows. */
export const GALLERY_GRID_SX = {
  display: "grid",
  gap: 1.5,
  gridTemplateColumns: {
    xs: "repeat(auto-fill, minmax(140px, 1fr))",
    sm: "repeat(auto-fill, minmax(180px, 1fr))",
  },
} as const;

interface CVGalleryGroupProps {
  group: CvGroup;
  /** False for "Group by: None": one flat grid, no header. */
  showHeader: boolean;
  collapsed: boolean;
  onToggleCollapsed: (groupKey: string) => void;
  selectedIds: ReadonlySet<string>;
  /** The group's select-all: selects (or deselects) its CVs. */
  onSelectGroup: (ids: string[], selected: boolean) => void;
  /** `index`: the card's place inside this group. */
  renderCard: (cv: CvMetadata, index: number) => React.ReactNode;
}

/**
 * CVGalleryGroup Component
 *
 * A collapsible group of the All CVs gallery: a header with the label, the
 * count and a select-all checkbox (partly checked when some of its CVs are
 * selected), then its cards. A collapsed group renders no cards.
 */
const CVGalleryGroup: React.FC<CVGalleryGroupProps> = ({
  group,
  showHeader,
  collapsed,
  onToggleCollapsed,
  selectedIds,
  onSelectGroup,
  renderCard,
}) => {
  const gridId = useId();
  const ids = group.cvs.map((cv) => cv.id);
  const selectedCount = ids.filter((id) => selectedIds.has(id)).length;
  const allSelected = ids.length > 0 && selectedCount === ids.length;

  return (
    <Box component="section" aria-label={showHeader ? group.label : undefined} sx={{ mb: 3 }}>
      {showHeader && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
          <Checkbox
            size="small"
            checked={allSelected}
            indeterminate={selectedCount > 0 && !allSelected}
            disabled={collapsed}
            onChange={() => onSelectGroup(ids, !allSelected)}
            slotProps={{ input: { "aria-label": `Select all in ${group.label}` } }}
            sx={{ p: 0.5 }}
          />
          <Typography variant="subtitle2" component="h3" sx={{ fontWeight: 600 }}>
            <ButtonBase
              onClick={() => onToggleCollapsed(group.key)}
              aria-expanded={!collapsed}
              aria-controls={gridId}
              sx={{
                borderRadius: 1,
                px: 0.5,
                py: 0.25,
                gap: 0.5,
                font: "inherit",
                color: "inherit",
              }}
            >
              <ExpandMoreIcon
                fontSize="small"
                sx={{
                  color: "text.secondary",
                  transition: "transform 0.2s ease-in-out",
                  transform: collapsed ? "rotate(-90deg)" : "rotate(0deg)",
                }}
              />
              <span>{group.label}</span>
              <Typography component="span" variant="caption" color="text.secondary">
                {group.cvs.length}
              </Typography>
            </ButtonBase>
          </Typography>
        </Box>
      )}

      {!collapsed && (
        <Box id={gridId} sx={GALLERY_GRID_SX}>
          {group.cvs.map((cv, index) => (
            <React.Fragment key={cv.id}>{renderCard(cv, index)}</React.Fragment>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default CVGalleryGroup;
