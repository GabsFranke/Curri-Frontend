"use client";

import { useLocale, useTranslations } from "next-intl";
import React from "react";
import { Box, IconButton, Tooltip } from "@mui/material";
import {
  AddCommentOutlined as AddToChatIcon,
  ArchiveOutlined as ArchiveIcon,
  ContentCopyOutlined as DuplicateIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  FileDownloadOutlined as DownloadIcon,
  NorthEast as SentIcon,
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
import { deleteNote, formatDate } from "../cv-management/cvCardShared";
import { cvRoleLabel, cvSeniorityLabel } from "./groupCvs";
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

/** Width of the card's page: wider than the tray is tall, so the tray crops it to the page's top. */
const PAGE_WIDTH = 200;

/** A CV's status as a status dot: Error has no colour of its own and reads as a draft that needs attention. */
const STATUS_DOT: Record<CvStatus, EntityStatus> = {
  [CvStatus.DRAFT]: "Draft",
  [CvStatus.PREVIEW_READY]: "Ready",
  [CvStatus.FINALIZED]: "Finalized",
  [CvStatus.ARCHIVED]: "Archived",
  [CvStatus.ERROR]: "Draft",
};

/** The key of each status's word in `cv.cardStatus`. */
const STATUS_WORD = {
  [CvStatus.DRAFT]: "draft",
  [CvStatus.PREVIEW_READY]: "ready",
  [CvStatus.FINALIZED]: "finalized",
  [CvStatus.ARCHIVED]: "archived",
  [CvStatus.ERROR]: "error",
} as const satisfies Record<CvStatus, string>;

/** The CV as chat context, as the chat store's own `addCvToContext` builds it. */
export function cvChatItem(cv: CvMetadata, untitledLabel = "Untitled CV"): ChatContextInput {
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
    label: cv.cv_name || untitledLabel,
  };
}

/**
 * CVGalleryCard Component
 *
 * One tile of the All CVs gallery (`EntityCard`): the top of the CV's first
 * page, which lifts a little on hover; the name (two lines at most) with Add
 * to chat, the favorite toggle and the menu (Open, Add to chat, Download PDF
 * once its PDF exists, Duplicate, Applications, Archive or Restore, and
 * Delete with its inline confirm); then "Status · date" and how many
 * applications were sent with it; then the target seniority, the role and
 * the tags. A click on the page or the name opens the CV, or, while
 * selecting (or with Shift, Ctrl or Cmd), selects it.
 */
const CVGalleryCard: React.FC<CVGalleryCardProps> = ({ cv, position, selected, selecting, actions }) => {
  const t = useTranslations("cv.galleryCard");
  const tCv = useTranslations("cv");
  const tJobs = useTranslations("jobs");
  const locale = useLocale();
  const addToChat = useAddToChat();
  const untitled = tCv("gallery.untitled");
  const name = cv.cv_name || untitled;
  const isArchived = cv.status === CvStatus.ARCHIVED;
  const tags = cv.tags ?? [];
  const applicationCount = cv.application_count ?? 0;
  const chatItem = cvChatItem(cv, untitled);
  const favorite = Boolean(cv.is_favorite);
  const favoriteLabel = favorite ? t("removeFavorite") : t("addFavorite");
  // A finalized CV has its PDF, and archiving keeps it.
  const hasPdf =
    Boolean(cv.pdf_storage_location_key) && (cv.status === CvStatus.FINALIZED || cv.status === CvStatus.ARCHIVED);

  const jobsText = { t: tJobs, locale };
  const facts = [cvSeniorityLabel(cv, jobsText), cvRoleLabel(cv, jobsText)].filter((fact): fact is string => Boolean(fact));
  // The status chips' words: Draft, Ready, Finalized, Archived (Error says so).
  const statusLabel = cv.status ? tCv(`cardStatus.${STATUS_WORD[cv.status]}`) : null;

  const menuActions: EntityMenuAction[] = [
    { label: t("open"), icon: <OpenIcon fontSize="small" />, onClick: () => actions.onOpen(cv.id) },
    { label: t("addToChat"), icon: <AddToChatIcon fontSize="small" />, onClick: () => addToChat(chatItem) },
    {
      label: t("downloadPdf"),
      icon: <DownloadIcon fontSize="small" />,
      onClick: () => actions.onDownload(cv.id),
      disabled: !hasPdf,
    },
    { label: t("duplicate"), icon: <DuplicateIcon fontSize="small" />, onClick: () => actions.onDuplicate(cv.id) },
    { label: t("applications"), icon: <ApplicationsIcon fontSize="small" />, onClick: () => actions.onApplications(cv.id) },
    isArchived
      ? { label: t("restore"), icon: <RestoreIcon fontSize="small" />, onClick: () => actions.onRestore(cv.id) }
      : { label: t("archive"), icon: <ArchiveIcon fontSize="small" />, onClick: () => actions.onArchive(cv.id) },
  ];

  return (
    <EntityCard
      title={name}
      thumbnail={
        <CVPagePreview
          cv={cv}
          size="page"
          sx={(theme) => ({
            width: PAGE_WIDTH,
            flex: "none",
            boxShadow: theme.tokens.shadow.md,
            pointerEvents: "none",
            transition: `transform ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "article:hover &, .Mui-focusVisible > &": { transform: "translateY(-2px)" },
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          })}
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
          <AddToChatButton item={chatItem} label={chatItem.label} />
          <Tooltip title={favoriteLabel}>
            <IconButton
              size="small"
              aria-label={favoriteLabel}
              aria-pressed={favorite}
              onClick={() => actions.onFavoriteToggle(cv.id, favorite)}
              sx={{ color: favorite ? "error.text" : "text.secondary" }}
            >
              {favorite ? <FavoriteIcon fontSize="small" /> : <FavoriteBorderIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        </>
      }
      menu={
        <EntityMenu
          actions={menuActions}
          entityName={t("entityName")}
          onDelete={() => actions.onDelete(cv.id)}
          confirmQuestion={t("deleteQuestion", { name })}
          confirmNote={deleteNote(applicationCount, 1, { t: tCv, locale })}
          label={t("moreFor", { name })}
        />
      }
      meta={
        <>
          {cv.status && statusLabel && (
            <StatusDot status={STATUS_DOT[cv.status]} label={t("statusWithDate", { status: statusLabel, date: formatDate(cv.updated_at, locale) })} />
          )}
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
            <SentIcon aria-hidden sx={(theme) => ({ fontSize: theme.typography.body2.fontSize })} />
            {t("sent", { count: applicationCount })}
          </Box>
        </>
      }
      tags={[...facts, ...tags]}
      maxTags={facts.length + MAX_TAGS}
    />
  );
};

export default CVGalleryCard;
