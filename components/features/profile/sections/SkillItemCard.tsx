"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";

// Shared components
import { ItemCard, ActionButtonGroup } from "../shared";
import type { ActionButton } from "../shared/ActionButtonGroup";

// Icons
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import BuildIcon from "@mui/icons-material/Build";
import StarRateIcon from "@mui/icons-material/StarRate";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";

import { SkillItem } from "@/store/profileSlices/types";

export interface SkillItemCardProps {
  item: SkillItem;
  index: number;
  onEdit: (item: SkillItem) => void;
  onDelete: (id: string) => void;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

const SkillItemCard: React.FC<SkillItemCardProps> = ({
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
          id: "accept-skill",
          label: "Accept",
          icon: CheckCircleOutlineIcon,
          onClick: () => onAccept(item.id),
          color: "success",
        },
        {
          id: "discard-skill",
          label: "Discard",
          icon: CancelOutlinedIcon,
          onClick: () => onDiscard(item.id),
          color: "error",
        },
      ]
    : [
        {
          id: "edit-skill",
          label: "Edit skill",
          icon: EditIcon,
          onClick: () => onEdit(item),
          color: "primary",
        },
        {
          id: "delete-skill",
          label: "Delete skill",
          icon: DeleteIcon,
          onClick: () => onDelete(item.id),
          color: "error",
        },
      ];

  return (
    <ItemCard
      index={index}
      actions={<ActionButtonGroup actions={actionButtons} />}
      suggestionType={suggestionType}
    >
      <Typography
        variant="h6"
        component="h3"
        sx={{ fontWeight: 600, color: "text.primary", mb: 0.5 }}
      >
        {item.skill_name}
      </Typography>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          flexWrap: "wrap",
        }}
      >
        {item.category && (
          <Chip
            icon={<BuildIcon fontSize="small" />}
            label={item.category}
            size="small"
            variant="outlined"
            sx={{ fontWeight: 500 }}
          />
        )}
        {item.proficiency && (
          <Chip
            icon={<StarRateIcon fontSize="small" />}
            label={item.proficiency}
            size="small"
            variant="filled"
            color="secondary"
            sx={{ fontWeight: 500 }}
          />
        )}
      </Box>
      {/* Skills typically don't have a long description or highlights in a card view */}
    </ItemCard>
  );
};

export default SkillItemCard;
