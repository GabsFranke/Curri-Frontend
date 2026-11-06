"use client";

import React from "react";
import Box from "@mui/material/Box";
import {
  AddCommentOutlined as AddToChatIcon,
  ContentCopyOutlined as DuplicateIcon,
  OpenInNew as OpenIcon,
} from "@mui/icons-material";
import AddToChatButton, { useAddToChat } from "@/components/ui/AddToChatButton";
import EntityCard from "@/components/ui/EntityCard";
import EntityMenu, { type EntityMenuAction } from "@/components/ui/EntityMenu";
import { GALLERY_THUMBNAIL_WIDTH } from "@/components/dashboard/cv-gallery/CVGalleryGroup";
import { templateChatItem } from "@/store/chatContextStore";
import type { Template } from "@/types/style.types";
import TemplateThumbnail from "@/components/dashboard/templates/TemplateThumbnail";
import { templatePath } from "@/components/dashboard/templates/templateUtils";

interface TemplateCardProps {
  template: Template;
  /** One of Curri's templates (the user does not own it): tagged Curri, and no Delete. */
  curri: boolean;
  /** The menu's Open (the page and the name are links to the workspace). */
  onOpen: (templateId: string) => void;
  onDuplicate: (templateId: string) => void;
  /** Only the user's own templates can be deleted. */
  onDelete: (template: Template) => void;
}

/**
 * One tile of the Templates gallery (`EntityCard`): the template's page, its
 * name with Add to chat and the menu (Open, Add to chat, Duplicate, and Delete
 * with its inline confirm for the user's own), its description on one line,
 * and whether it is Curri's or the user's (and Photo when it has a photo spot).
 * The page and the name are links to
 * the template workspace, so it can open in a new tab.
 */
const TemplateCard: React.FC<TemplateCardProps> = ({ template, curri, onOpen, onDuplicate, onDelete }) => {
  const addToChat = useAddToChat();
  const chatItem = templateChatItem(template);

  const menuActions: EntityMenuAction[] = [
    { label: "Open", icon: <OpenIcon fontSize="small" />, onClick: () => onOpen(template.id) },
    { label: "Add to chat", icon: <AddToChatIcon fontSize="small" />, onClick: () => addToChat(chatItem) },
    { label: "Duplicate", icon: <DuplicateIcon fontSize="small" />, onClick: () => onDuplicate(template.id) },
  ];

  return (
    <EntityCard
      title={template.name}
      thumbnail={
        <Box
          sx={(theme) => ({
            width: GALLERY_THUMBNAIL_WIDTH,
            flex: "none",
            // The stored thumbnails are 182 by 255 (an A4 page).
            aspectRatio: "182 / 255",
            overflow: "hidden",
            bgcolor: "background.paper",
            boxShadow: theme.tokens.shadow.md,
            pointerEvents: "none",
          })}
        >
          <TemplateThumbnail template={template} variant="image" />
        </Box>
      }
      href={templatePath(template.id)}
      meta={
        template.description ? (
          // One line: the search matches the description too.
          <Box
            component="span"
            title={template.description}
            sx={{ flex: "1 1 100%", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          >
            {template.description}
          </Box>
        ) : undefined
      }
      actions={<AddToChatButton item={chatItem} label={chatItem.label} />}
      menu={
        <EntityMenu
          actions={menuActions}
          entityName="template"
          onDelete={curri ? undefined : () => onDelete(template)}
          label={`More for ${template.name}`}
        />
      }
      tags={[curri ? "Curri" : "Yours", ...(template.has_photo_spot ? ["Photo"] : [])]}
    />
  );
};

export default TemplateCard;
