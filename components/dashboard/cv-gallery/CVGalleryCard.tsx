"use client";

import React, { useState } from "react";
import {
  Box,
  ButtonBase,
  Card,
  Checkbox,
  Chip,
  IconButton,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  Description as DescriptionIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  MoreVert as MoreVertIcon,
} from "@mui/icons-material";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import {
  CVCardMenu,
  CVDeleteDialog,
  formatDate,
  getStatusColor,
} from "../cv-management/cvCardShared";
import { useCvThumbnail } from "@/hooks/useCvThumbnail";
import { stylePatterns } from "@/styles/themeUtils";
import { STATUS_LABELS, cvRoleLabel, cvSeniorityLabel } from "./groupCvs";

export interface CVGalleryCardActions {
  /**
   * A click while selecting, or a Shift / Ctrl / Cmd click: `range` for
   * Shift; `position` is this tile's place among the rendered tiles.
   */
  onSelectClick: (cvId: string, range: boolean, position: number) => void;
  onOpen: (cvId: string) => void;
  onApplications: (cvId: string) => void;
  onFavoriteToggle: (cvId: string, currentValue: boolean) => void;
  onDuplicate: (cvId: string) => void;
  onArchive: (cvId: string) => void;
  onRestore: (cvId: string) => void;
  onDelete: (cvId: string) => void;
}

interface CVGalleryCardProps {
  cv: CvMetadata;
  /** Index of this tile among the rendered tiles (a CV in two tag groups has two). */
  position: number;
  selected: boolean;
  /** Something is selected: a click toggles instead of opening, and the checkbox always shows. */
  selecting: boolean;
  /** The CV has an open tab. */
  isOpen: boolean;
  actions: CVGalleryCardActions;
}

const MAX_TAGS = 2;

/**
 * CVGalleryCard Component
 *
 * One tile of the All CVs gallery: an A4 thumbnail, the name, status,
 * last update, target seniority and role, applications and tags, a
 * favorite toggle, a "More" menu and a selection checkbox (on hover or
 * focus, always while selecting).
 */
const CVGalleryCard: React.FC<CVGalleryCardProps> = ({
  cv,
  position,
  selected,
  selecting,
  isOpen,
  actions,
}) => {
  const theme = useTheme();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Same thumbnail resolution as CVCard: the list's signed URL, else its own request.
  const { thumbnailUrl: hookThumbnailUrl } = useCvThumbnail(
    !cv.thumbnailUrl && cv.thumbnail_storage_location_key ? cv.id : null
  );
  const thumbnailUrl = cv.thumbnailUrl || hookThumbnailUrl;

  const name = cv.cv_name || "Untitled CV";
  const isArchived = cv.status === CvStatus.ARCHIVED;
  const tags = cv.tags ?? [];
  const applicationCount = cv.application_count ?? 0;
  const seniorityLabel = cvSeniorityLabel(cv);
  const roleLabel = cvRoleLabel(cv);
  const showCheckbox = selecting || selected;

  const handleClick = (event: React.MouseEvent) => {
    if (selecting || event.shiftKey || event.ctrlKey || event.metaKey) {
      actions.onSelectClick(cv.id, event.shiftKey, position);
    } else {
      actions.onOpen(cv.id);
    }
  };

  const closeMenuAnd = (action: (cvId: string) => void) => () => {
    setMenuAnchor(null);
    action(cv.id);
  };

  // Floating controls over the thumbnail: readable on any image, in both themes.
  const overlaySx = {
    bgcolor: alpha(theme.palette.background.paper, 0.85),
    borderRadius: 1,
    "&:hover": { bgcolor: theme.palette.background.paper },
  };

  return (
    <Card
      data-cv-id={cv.id}
      sx={{
        ...stylePatterns.card(theme),
        position: "relative",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: selected ? "action.selected" : "background.paper",
        outline: selected ? `2px solid ${theme.palette.primary.main}` : "none",
        outlineOffset: -2,
        "&:hover .cv-gallery-checkbox, &:focus-within .cv-gallery-checkbox": {
          opacity: 1,
        },
        "@media (hover: none)": {
          "& .cv-gallery-checkbox": { opacity: 1 },
        },
      }}
    >
      <ButtonBase
        onClick={handleClick}
        focusRipple
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          textAlign: "left",
          width: "100%",
          flex: 1,
        }}
      >
        {/* A4 thumbnail */}
        <Box
          sx={{
            aspectRatio: "210 / 297",
            width: "100%",
            bgcolor: "action.hover",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            borderBottom: `1px solid ${theme.palette.divider}`,
          }}
        >
          {thumbnailUrl ? (
            <Box
              component="img"
              src={thumbnailUrl}
              alt=""
              sx={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "top",
              }}
            />
          ) : (
            <DescriptionIcon sx={{ fontSize: 48, color: "text.disabled" }} />
          )}
        </Box>

        <Box sx={{ p: 1.25, display: "flex", flexDirection: "column", gap: 0.75 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
            {isOpen && (
              <Tooltip title="Open in a tab">
                <Box
                  component="span"
                  role="img"
                  aria-label="Open in a tab"
                  sx={{
                    width: 8,
                    height: 8,
                    flexShrink: 0,
                    borderRadius: "50%",
                    bgcolor: "success.main",
                  }}
                />
              </Tooltip>
            )}
            <Typography
              variant="subtitle2"
              noWrap
              sx={{ fontWeight: 600, minWidth: 0 }}
            >
              {name}
            </Typography>
          </Box>

          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
            {cv.status && (
              <Chip
                label={STATUS_LABELS[cv.status] ?? cv.status}
                size="small"
                color={getStatusColor(cv.status)}
                sx={{ height: 20, fontSize: "0.7rem" }}
              />
            )}
            <Typography variant="caption" color="text.secondary">
              {formatDate(cv.updated_at)}
            </Typography>
          </Box>

          {/* Target role facets */}
          {(seniorityLabel || roleLabel) && (
            <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
              {seniorityLabel && (
                <Chip
                  label={seniorityLabel}
                  size="small"
                  color="secondary"
                  variant="outlined"
                  sx={{ height: 20, fontSize: "0.7rem", maxWidth: "100%" }}
                />
              )}
              {roleLabel && (
                <Chip
                  label={roleLabel}
                  size="small"
                  color="secondary"
                  variant="outlined"
                  sx={{ height: 20, fontSize: "0.7rem", maxWidth: "100%" }}
                />
              )}
            </Box>
          )}

          {(applicationCount > 0 || tags.length > 0) && (
            <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
              {applicationCount > 0 && (
                <Chip
                  label={`${applicationCount} app${applicationCount !== 1 ? "s" : ""}`}
                  size="small"
                  color="primary"
                  variant="outlined"
                  sx={{ height: 20, fontSize: "0.7rem" }}
                />
              )}
              {tags.slice(0, MAX_TAGS).map((tag) => (
                <Chip
                  key={tag}
                  label={tag}
                  size="small"
                  sx={{ height: 20, fontSize: "0.7rem", maxWidth: "100%" }}
                />
              ))}
              {tags.length > MAX_TAGS && (
                <Chip
                  label={`+${tags.length - MAX_TAGS}`}
                  size="small"
                  sx={{ height: 20, fontSize: "0.7rem" }}
                />
              )}
            </Box>
          )}
        </Box>
      </ButtonBase>

      {/* Selection checkbox */}
      <Checkbox
        className="cv-gallery-checkbox"
        size="small"
        checked={selected}
        onClick={(event) => {
          event.stopPropagation();
          actions.onSelectClick(cv.id, event.shiftKey, position);
        }}
        slotProps={{ input: { "aria-label": `Select ${name}` } }}
        sx={{
          ...overlaySx,
          position: "absolute",
          top: 6,
          left: 6,
          p: 0.5,
          opacity: showCheckbox ? 1 : 0,
          transition: "opacity 0.15s ease-in-out",
        }}
      />

      {/* Favorite and More */}
      <Box sx={{ position: "absolute", top: 6, right: 6, display: "flex", gap: 0.5 }}>
        <Tooltip title={cv.is_favorite ? "Remove from favorites" : "Add to favorites"}>
          <IconButton
            size="small"
            onClick={() => actions.onFavoriteToggle(cv.id, cv.is_favorite ?? false)}
            sx={{ ...overlaySx, p: 0.5 }}
          >
            {cv.is_favorite ? (
              <FavoriteIcon sx={{ fontSize: 18, color: "error.main" }} />
            ) : (
              <FavoriteBorderIcon sx={{ fontSize: 18 }} />
            )}
          </IconButton>
        </Tooltip>
        <Tooltip title="More">
          <IconButton
            size="small"
            onClick={(event) => setMenuAnchor(event.currentTarget)}
            sx={{ ...overlaySx, p: 0.5 }}
          >
            <MoreVertIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      </Box>

      <CVCardMenu
        anchorEl={menuAnchor}
        onClose={() => setMenuAnchor(null)}
        onOpen={closeMenuAnd(actions.onOpen)}
        onApplications={closeMenuAnd(actions.onApplications)}
        onDuplicate={closeMenuAnd(actions.onDuplicate)}
        onArchive={isArchived ? undefined : closeMenuAnd(actions.onArchive)}
        onRestore={isArchived ? closeMenuAnd(actions.onRestore) : undefined}
        onDelete={() => {
          setMenuAnchor(null);
          setDeleteDialogOpen(true);
        }}
      />

      <CVDeleteDialog
        open={deleteDialogOpen}
        cvName={cv.cv_name}
        onCancel={() => setDeleteDialogOpen(false)}
        onConfirm={() => {
          setDeleteDialogOpen(false);
          actions.onDelete(cv.id);
        }}
      />
    </Card>
  );
};

export default CVGalleryCard;
