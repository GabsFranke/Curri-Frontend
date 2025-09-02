"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import { useTheme } from "@mui/material/styles";

// Shared components
import { ItemCard, ActionButtonGroup, useItemCardActions } from "../shared";
import { useRecentlyUpdated } from "@/hooks/useRecentlyUpdated";

// Icons
import BuildIcon from "@mui/icons-material/Build";
import StarRateIcon from "@mui/icons-material/StarRate";

import { SkillItem } from "@/store/profileSlices/types";

export interface SkillItemCardProps {
  item: SkillItem;
  index: number;
  onEdit: (item: SkillItem) => void;
  onDelete: (id: string) => void;
  onAiSync?: (item: SkillItem) => void;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

const SkillItemCard: React.FC<SkillItemCardProps> = ({
  item,
  index,
  onEdit,
  onDelete,
  onAiSync,
  suggestionType = null,
  onAccept,
  onDiscard,
}) => {
  const theme = useTheme();
  const actionButtons = useItemCardActions({
    item,
    suggestionType,
    onEdit,
    onDelete,
    onAiSync: onAiSync || (() => {}), // Provide no-op if not provided
    onAccept,
    onDiscard,
    actionIdPrefix: "skill",
    allowEditInSuggestion: true,
    showAiSync: !!onAiSync, // Hide AI Sync button if callback not provided
  });

  const isRecentlyUpdated = useRecentlyUpdated("skills", item.id);

  return (
    <ItemCard
      index={index}
      actions={<ActionButtonGroup actions={actionButtons} />}
      suggestionType={suggestionType}
      isRecentlyUpdated={isRecentlyUpdated}
    >
      <Typography
        variant="h6"
        component="h3"
        sx={{
          fontWeight: theme.typography.fontWeightBold,
          color: "text.primary",
          mb: 0.5,
        }}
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
            sx={{
              fontWeight: theme.typography.fontWeightMedium,
              borderColor: "divider",
              color: "text.secondary",
            }}
          />
        )}
        {item.proficiency && (
          <Chip
            icon={<StarRateIcon fontSize="small" />}
            label={item.proficiency}
            size="small"
            variant="filled"
            color="secondary"
            sx={{
              fontWeight: theme.typography.fontWeightMedium,
              backgroundColor: "secondary.light",
              color: "secondary.contrastText",
            }}
          />
        )}
      </Box>
      {/* Skills typically don't have a long description or highlights in a card view */}
    </ItemCard>
  );
};

export default SkillItemCard;
