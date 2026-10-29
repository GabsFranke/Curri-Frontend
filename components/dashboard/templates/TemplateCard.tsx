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
import type { ChatContextInput } from "@/store/chatContextStore";
import type { Template } from "@/types/style.types";
import TemplateThumbnail from "./TemplateThumbnail";

export const TEMPLATES_PATH = "/dashboard/cv-templates";

export const templatePath = (templateId: string) => `${TEMPLATES_PATH}/${templateId}`;

/** Curri's templates are the public ones; the user's own (copies included) are private. */
export const isCurriTemplate = (template: Pick<Template, "is_public">) => template.is_public;

/** The template as chat context, as the chat store's own `addTemplateToContext` builds it. */
export function templateChatItem(template: Pick<Template, "id" | "name" | "description">): ChatContextInput {
  return {
    id: `template-${template.id}`,
    type: "template",
    data: {
      templateId: template.id,
      templateName: template.name,
      templateDescription: template.description,
    },
    label: template.name,
  };
}

interface TemplateCardProps {
  template: Template;
  onOpen: (templateId: string) => void;
  onDuplicate: (templateId: string) => void;
  /** Only the user's own templates can be deleted. */
  onDelete: (template: Template) => void;
}

/**
 * One tile of the Templates gallery (`EntityCard`): the template's page, its
 * name with Add to chat and the menu (Open, Add to chat, Duplicate, and Delete
 * with its inline confirm for the user's own), and whether it is Curri's or
 * the user's. A click on the page opens the template workspace.
 */
const TemplateCard: React.FC<TemplateCardProps> = ({ template, onOpen, onDuplicate, onDelete }) => {
  const addToChat = useAddToChat();
  const chatItem = templateChatItem(template);
  const curri = isCurriTemplate(template);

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
            width: 148,
            flex: "none",
            // The stored thumbnails are 182 by 255 (an A4 page).
            aspectRatio: "182 / 255",
            overflow: "hidden",
            bgcolor: "background.paper",
            boxShadow: theme.tokens.shadow.md,
            pointerEvents: "none",
          })}
        >
          <TemplateThumbnail template={template} variant="image" showActions={false} />
        </Box>
      }
      onOpen={() => onOpen(template.id)}
      actions={<AddToChatButton item={chatItem} label={chatItem.label} />}
      menu={
        <EntityMenu
          actions={menuActions}
          entityName="template"
          onDelete={curri ? undefined : () => onDelete(template)}
          label={`More for ${template.name}`}
        />
      }
      tags={[curri ? "Curri" : "Yours"]}
    />
  );
};

export default TemplateCard;
