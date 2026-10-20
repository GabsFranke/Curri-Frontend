"use client";

import React, { useId, useState } from "react";
import { Box, Card, Checkbox, Chip, IconButton, Link, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import {
  BadgeOutlined as RoleIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  MoreVert as MoreVertIcon,
  SendOutlined as ApplicationsIcon,
  TabOutlined as OpenTabIcon,
  WorkHistoryOutlined as SeniorityIcon,
} from "@mui/icons-material";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import { CVCardMenu, CVDeleteDialog, formatDate } from "../cv-management/cvCardShared";
import { STATUS_LABELS, cvRoleLabel, cvSeniorityLabel } from "./groupCvs";
import CVPagePreview from "./CVPagePreview";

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

/** Status dot colours (theme palette paths). */
const STATUS_DOT: Record<CvStatus, string> = {
  [CvStatus.FINALIZED]: "success.main",
  [CvStatus.PREVIEW_READY]: "info.main",
  [CvStatus.DRAFT]: "warning.main",
  [CvStatus.ERROR]: "error.main",
  [CvStatus.ARCHIVED]: "text.disabled",
};

/**
 * The title stretches its click target over the whole card (`::after`, as on
 * the Jobs For You card); the card's controls sit above it and do only
 * their own action. Keyboard focus on the title outlines the card.
 */
const stretchedTitleSx = {
  position: "static",
  color: "text.primary",
  font: "inherit",
  textAlign: "left",
  verticalAlign: "baseline",
  "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: 1, zIndex: 0 },
  "&:focus-visible": { outline: "none" },
  "&:focus-visible::after": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" },
} as const;

/** Above the stretched title, so the control gets its own clicks. */
const aboveTitleSx = { position: "relative", zIndex: 1 } as const;

/** Round, slightly translucent controls over the CV page. */
const pageControlSx = {
  ...aboveTitleSx,
  p: 0.5,
  bgcolor: (theme: Theme) => alpha(theme.palette.background.paper, 0.9),
  boxShadow: 1,
  "&:hover": { bgcolor: "background.paper" },
} as const;

/** A small neutral chip with an icon, as the Jobs For You facts. */
function FactChip({ icon, label }: { icon: React.ReactElement; label: string }) {
  return <Chip size="small" variant="outlined" icon={icon} label={label} sx={{ maxWidth: "100%" }} />;
}

/**
 * CVGalleryCard Component
 *
 * One tile of the All CVs gallery: the top of the CV's page in a tray, the
 * name, the status and last update, the target seniority and role, its
 * applications and tags. A selection checkbox and the favorite toggle sit on
 * the page (on hover or focus, always while selecting or for a favorite), the
 * "More" menu beside the name.
 */
const CVGalleryCard: React.FC<CVGalleryCardProps> = ({ cv, position, selected, selecting, isOpen, actions }) => {
  const titleId = useId();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const name = cv.cv_name || "Untitled CV";
  const isArchived = cv.status === CvStatus.ARCHIVED;
  const tags = cv.tags ?? [];
  const applicationCount = cv.application_count ?? 0;
  const seniorityLabel = cvSeniorityLabel(cv);
  const roleLabel = cvRoleLabel(cv);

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

  return (
    <Card
      variant="outlined"
      component="article"
      aria-labelledby={titleId}
      data-cv-id={cv.id}
      sx={(theme) => ({
        position: "relative",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        transition: "border-color 0.2s ease, box-shadow 0.2s ease",
        "&:hover": { borderColor: "primary.main", boxShadow: 2 },
        ...(selected && {
          borderColor: "primary.main",
          boxShadow: `0 0 0 1px ${theme.palette.primary.main}`,
          "& .cv-gallery-tray": { bgcolor: alpha(theme.palette.primary.main, 0.12) },
        }),
        // Controls on the page show on hover or keyboard focus; always on touch screens.
        "& .cv-gallery-reveal": { opacity: 0, transition: "opacity 0.15s ease" },
        "&:hover .cv-gallery-reveal, &:focus-within .cv-gallery-reveal": { opacity: 1 },
        "@media (hover: none)": { "& .cv-gallery-reveal": { opacity: 1 } },
      })}
    >
      <Box sx={{ position: "relative" }}>
        <CVPagePreview cv={cv} className="cv-gallery-tray" />

        <Checkbox
          className={selecting || selected ? undefined : "cv-gallery-reveal"}
          size="small"
          checked={selected}
          onClick={(event) => {
            event.stopPropagation();
            actions.onSelectClick(cv.id, event.shiftKey, position);
          }}
          slotProps={{ input: { "aria-label": `Select ${name}` } }}
          sx={{ ...pageControlSx, position: "absolute", top: 8, left: 8, borderRadius: 1 }}
        />

        <Tooltip title={cv.is_favorite ? "Remove from favorites" : "Add to favorites"}>
          <IconButton
            className={cv.is_favorite ? undefined : "cv-gallery-reveal"}
            size="small"
            aria-label={cv.is_favorite ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={Boolean(cv.is_favorite)}
            onClick={() => actions.onFavoriteToggle(cv.id, cv.is_favorite ?? false)}
            sx={{ ...pageControlSx, position: "absolute", top: 8, right: 8, borderRadius: "50%" }}
          >
            {cv.is_favorite ? (
              <FavoriteIcon sx={{ fontSize: 18, color: "error.main" }} />
            ) : (
              <FavoriteBorderIcon sx={{ fontSize: 18 }} />
            )}
          </IconButton>
        </Tooltip>
      </Box>

      <Box sx={{ p: 1.5, pt: 1.25, display: "flex", flexDirection: "column", gap: 1, flex: 1 }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}>
          <Typography
            id={titleId}
            component="h3"
            variant="subtitle2"
            title={name}
            sx={{ flex: 1, minWidth: 0, fontWeight: 600, lineHeight: 1.35, overflowWrap: "anywhere" }}
          >
            {/* The clamp sits on the button: a button's text ignores its parent's line clamp.
                Its overflow does not clip the ::after, whose containing block is the card. */}
            <Link
              component="button"
              type="button"
              underline="hover"
              onClick={handleClick}
              sx={{
                ...stretchedTitleSx,
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {name}
            </Link>
          </Typography>
          <Tooltip title="More">
            <IconButton
              size="small"
              aria-label="More"
              onClick={(event) => setMenuAnchor(event.currentTarget)}
              sx={{ ...aboveTitleSx, mt: -0.5, mr: -0.75, color: "text.secondary" }}
            >
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>

        <Box
          sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", color: "text.secondary" }}
        >
          {cv.status && (
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
              <Box
                component="span"
                aria-hidden
                sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: STATUS_DOT[cv.status] ?? "text.disabled" }}
              />
              <Typography component="span" variant="caption" sx={{ color: "text.primary", fontWeight: 500 }}>
                {STATUS_LABELS[cv.status] ?? cv.status}
              </Typography>
            </Box>
          )}
          <Typography component="span" variant="caption">
            {formatDate(cv.updated_at)}
          </Typography>
          {applicationCount > 0 && (
            <Tooltip title={`${applicationCount} application${applicationCount === 1 ? "" : "s"}`}>
              <Box
                component="span"
                tabIndex={0}
                aria-label={`${applicationCount} application${applicationCount === 1 ? "" : "s"}`}
                sx={{ ...aboveTitleSx, display: "inline-flex", alignItems: "center", gap: 0.5 }}
              >
                <ApplicationsIcon sx={{ fontSize: 14 }} />
                <Typography component="span" variant="caption">
                  {applicationCount}
                </Typography>
              </Box>
            </Tooltip>
          )}
          {isOpen && (
            <Tooltip title="Open in a tab">
              <Box
                component="span"
                role="img"
                tabIndex={0}
                aria-label="Open in a tab"
                sx={{ ...aboveTitleSx, display: "inline-flex", ml: "auto" }}
              >
                <OpenTabIcon sx={{ fontSize: 16, color: "primary.main" }} />
              </Box>
            </Tooltip>
          )}
        </Box>

        {(seniorityLabel || roleLabel || tags.length > 0) && (
          <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mt: "auto" }}>
            {seniorityLabel && <FactChip icon={<SeniorityIcon />} label={seniorityLabel} />}
            {roleLabel && <FactChip icon={<RoleIcon />} label={roleLabel} />}
            {tags.slice(0, MAX_TAGS).map((tag) => (
              <Chip key={tag} size="small" label={tag} sx={{ maxWidth: "100%" }} />
            ))}
            {tags.length > MAX_TAGS && (
              <Tooltip title={tags.slice(MAX_TAGS).join(", ")}>
                <Chip size="small" label={`+${tags.length - MAX_TAGS}`} tabIndex={0} sx={aboveTitleSx} />
              </Tooltip>
            )}
          </Box>
        )}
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
