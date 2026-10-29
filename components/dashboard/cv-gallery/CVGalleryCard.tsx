"use client";

import React from "react";
import { Box, IconButton, Tooltip } from "@mui/material";
import {
  AddCommentOutlined as AddToChatIcon,
  ArchiveOutlined as ArchiveIcon,
  ContentCopyOutlined as DuplicateIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  FileDownloadOutlined as DownloadIcon,
  OpenInNew as OpenIcon,
  SendOutlined as ApplicationsIcon,
  UnarchiveOutlined as RestoreIcon,
} from "@mui/icons-material";
import AddToChatButton, { useAddToChat } from "@/components/ui/AddToChatButton";
import EntityCard from "@/components/ui/EntityCard";
import EntityMenu, { type EntityMenuAction } from "@/components/ui/EntityMenu";
import StatusDot, { type EntityStatus } from "@/components/ui/StatusDot";
import type { ChatContextInput } from "@/store/chatContextStore";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import { formatDate } from "../cv-management/cvCardShared";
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
  onDownload: (cvId: string) => void;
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
  /** Something is selected: a click on the page toggles instead of opening. */
  selecting: boolean;
  actions: CVGalleryCardActions;
}

/** Tags shown before "+N". */
const MAX_TAGS = 2;

/** A CV's status as a status dot: Error has no colour of its own and reads as a draft that needs attention. */
const STATUS_DOT: Record<CvStatus, EntityStatus> = {
  [CvStatus.DRAFT]: "Draft",
  [CvStatus.PREVIEW_READY]: "Ready",
  [CvStatus.FINALIZED]: "Finalized",
  [CvStatus.ARCHIVED]: "Archived",
  [CvStatus.ERROR]: "Draft",
};

/** The CV as chat context, as the chat store's own `addCvToContext` builds it. */
export function cvChatItem(cv: CvMetadata): ChatContextInput {
  return {
    id: `cv-${cv.id}`,
    type: "cv",
    data: {
      cvId: cv.id,
      cvName: cv.cv_name,
      jobTitle: cv.job_title,
      companyName: cv.company_name,
      jobDescription: cv.job_description,
      jobPostUrl: cv.job_post_url,
      templateId: cv.template_id,
      status: cv.status,
    },
    label: cv.cv_name || "Untitled CV",
  };
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * CVGalleryCard Component
 *
 * One tile of the All CVs gallery (`EntityCard`): the CV's first page, the
 * name with Add to chat, the favorite toggle and the menu (Open, Add to
 * chat, Download PDF once finalized, Duplicate, Applications, Archive or
 * Restore, and Delete with its inline confirm), then the status, the last
 * update and the applications sent with it, then the target seniority, the
 * role and the tags. A click on the page opens the CV, or, while selecting
 * (or with Shift, Ctrl or Cmd), selects it.
 */
const CVGalleryCard: React.FC<CVGalleryCardProps> = ({ cv, position, selected, selecting, actions }) => {
  const addToChat = useAddToChat();
  const name = cv.cv_name || "Untitled CV";
  const isArchived = cv.status === CvStatus.ARCHIVED;
  const tags = cv.tags ?? [];
  const applicationCount = cv.application_count ?? 0;
  const chatItem = cvChatItem(cv);
  const favorite = Boolean(cv.is_favorite);
  const favoriteLabel = favorite ? "Remove from favorites" : "Add to favorites";

  const cardTags = [
    cvSeniorityLabel(cv),
    cvRoleLabel(cv),
    ...tags.slice(0, MAX_TAGS),
    tags.length > MAX_TAGS ? `+${tags.length - MAX_TAGS}` : null,
  ].filter((tag): tag is string => Boolean(tag));

  const menuActions: EntityMenuAction[] = [
    { label: "Open", icon: <OpenIcon fontSize="small" />, onClick: () => actions.onOpen(cv.id) },
    { label: "Add to chat", icon: <AddToChatIcon fontSize="small" />, onClick: () => addToChat(chatItem) },
    {
      label: "Download PDF",
      icon: <DownloadIcon fontSize="small" />,
      onClick: () => actions.onDownload(cv.id),
      // Only a finalized CV has a PDF.
      disabled: cv.status !== CvStatus.FINALIZED,
    },
    { label: "Duplicate", icon: <DuplicateIcon fontSize="small" />, onClick: () => actions.onDuplicate(cv.id) },
    { label: "Applications", icon: <ApplicationsIcon fontSize="small" />, onClick: () => actions.onApplications(cv.id) },
    isArchived
      ? { label: "Restore", icon: <RestoreIcon fontSize="small" />, onClick: () => actions.onRestore(cv.id) }
      : { label: "Archive", icon: <ArchiveIcon fontSize="small" />, onClick: () => actions.onArchive(cv.id) },
  ];

  return (
    <EntityCard
      title={name}
      thumbnail={
        <CVPagePreview
          cv={cv}
          size="small"
          sx={(theme) => ({ width: 148, flex: "none", boxShadow: theme.tokens.shadow.md, pointerEvents: "none" })}
        />
      }
      onOpen={(event) => {
        if (selecting || event.shiftKey || event.ctrlKey || event.metaKey) {
          actions.onSelectClick(cv.id, event.shiftKey, position);
        } else {
          actions.onOpen(cv.id);
        }
      }}
      selected={selected}
      onSelectedChange={(_selected, range) => actions.onSelectClick(cv.id, range, position)}
      actions={
        <>
          <AddToChatButton item={chatItem} />
          <Tooltip title={favoriteLabel}>
            <IconButton
              size="small"
              aria-label={favoriteLabel}
              aria-pressed={favorite}
              onClick={() => actions.onFavoriteToggle(cv.id, favorite)}
              sx={{ color: favorite ? "primary.text" : "text.secondary" }}
            >
              {favorite ? <FavoriteIcon fontSize="small" /> : <FavoriteBorderIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        </>
      }
      menu={<EntityMenu actions={menuActions} entityName="CV" onDelete={() => actions.onDelete(cv.id)} label={`More for ${name}`} />}
      meta={
        <>
          {cv.status && <StatusDot status={STATUS_DOT[cv.status]} label={STATUS_LABELS[cv.status] ?? cv.status} />}
          <span>{formatDate(cv.updated_at)}</span>
          {applicationCount > 0 && (
            <Box
              component="span"
              aria-label={plural(applicationCount, "application")}
              sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
            >
              <ApplicationsIcon aria-hidden sx={(theme) => ({ fontSize: theme.typography.pxToRem(13) })} />
              <Box component="span" aria-hidden sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
                {applicationCount}
              </Box>
            </Box>
          )}
        </>
      }
      tags={cardTags}
    />
  );
};

export default CVGalleryCard;
