"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

// Shared components
import { ItemCard, ActionButtonGroup, HighlightsManager } from "../shared";
import type { ActionButton } from "../shared/ActionButtonGroup";

// Icons
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";

import { ProjectItem } from "@/store/profileSlices/types";

/**
 * Props for the ProjectItemCard component.
 */
export interface ProjectItemCardProps {
  /** The project item data to display. */
  item: ProjectItem;
  /** The index of the item in the list (for display order or keying). */
  index: number;
  /** Callback function when the edit button is clicked. */
  onEdit: (item: ProjectItem) => void;
  /** Callback function when the delete button is clicked. */
  onDelete: (id: string) => void;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

/**
 * ProjectItemCard component displays a single project item with options to edit or delete.
 * It reuses the generic ItemCard for consistent styling and action button group.
 */
const ProjectItemCard: React.FC<ProjectItemCardProps> = ({
  item,
  index,
  onEdit,
  onDelete,
  suggestionType = null,
  onAccept,
  onDiscard,
}) => {
  const isSuggestion = suggestionType && onAccept && onDiscard;

  const actionButtons: ActionButton[] = isSuggestion
    ? [
        {
          id: "accept-project",
          label: "Accept",
          icon: CheckCircleOutlineIcon,
          onClick: () => onAccept(item.id),
          color: "success",
        },
        {
          id: "discard-project",
          label: "Discard",
          icon: CancelOutlinedIcon,
          onClick: () => onDiscard(item.id),
          color: "error",
        },
      ]
    : [
        {
          id: "edit-project",
          label: "Edit project",
          icon: EditIcon,
          onClick: () => onEdit(item),
          color: "primary",
        },
        {
          id: "delete-project",
          label: "Delete project",
          icon: DeleteIcon,
          onClick: () => onDelete(item.id),
          color: "error",
        },
      ];

  return (
    <ItemCard
      index={index}
      suggestionType={suggestionType}
      actions={<ActionButtonGroup actions={actionButtons} />}
    >
      <Typography
        variant="h6"
        component="h3"
        sx={{ fontWeight: 600, color: "text.primary", mb: 0.5 }}
      >
        {item.project_name}
      </Typography>

      {item.role && (
        <Typography
          variant="subtitle1"
          color="text.secondary"
          sx={{ fontWeight: 500, mb: 0.5 }}
        >
          Role: {item.role}
        </Typography>
      )}

      {item.project_url && (
        <Link
          href={item.project_url}
          target="_blank"
          rel="noopener noreferrer"
          variant="body2"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            mb: 1.5,
            fontWeight: 400,
            "&:hover": {
              textDecoration: "underline",
            },
          }}
        >
          {item.project_url}
          <OpenInNewIcon sx={{ fontSize: "1rem", ml: 0.5 }} />
        </Link>
      )}

      {item.description && (
        <Typography
          variant="body2"
          color="text.primary"
          sx={{
            whiteSpace: "pre-line",
            lineHeight: 1.7,
            mb: item.highlights && item.highlights.length > 0 ? 1.5 : 0,
          }}
        >
          {item.description}
        </Typography>
      )}

      {item.highlights && item.highlights.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          <Typography
            variant="subtitle2"
            gutterBottom
            sx={{ fontWeight: "bold" }}
          >
            Highlights:
          </Typography>
          <HighlightsManager highlights={item.highlights} viewOnly />
        </Box>
      )}
    </ItemCard>
  );
};

export default ProjectItemCard;
