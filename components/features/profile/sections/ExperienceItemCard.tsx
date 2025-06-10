"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip"; // Chip is still used for "Current" badge
import Stack from "@mui/material/Stack";

// Shared components
import { ItemCard, ActionButtonGroup, HighlightsManager } from "../shared";
import type { ActionButton } from "../shared/ActionButtonGroup";

// Icons
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AutorenewIcon from "@mui/icons-material/Autorenew";

import { ExperienceItem } from "@/store/profileSlices/types";

export interface ExperienceItemCardProps {
  item: ExperienceItem;
  index: number; // For ItemCard's alternating background
  onEdit: (item: ExperienceItem) => void;
  onDelete: (id: string) => void;
  onAiSync: (item: ExperienceItem) => void;
}

const ExperienceItemCard: React.FC<ExperienceItemCardProps> = ({
  item,
  index,
  onEdit,
  onDelete,
  onAiSync,
}) => {
  const formatDateRange = (
    startDate?: string | null,
    endDate?: string | null
  ) => {
    if (!startDate) return "Date not specified";
    const start = new Date(startDate).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
    const end = endDate
      ? new Date(endDate).toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        })
      : "Present";
    return `${start} - ${end}`;
  };

  const isCurrentRole = !item.endDate;

  const actionButtons: ActionButton[] = [
    {
      id: "ai-sync",
      label: "AI Sync this item",
      icon: AutorenewIcon,
      onClick: () => onAiSync(item),
      color: "secondary",
    },
    {
      id: "edit",
      label: "Edit item",
      icon: EditIcon,
      onClick: () => onEdit(item),
      color: "primary",
    },
    {
      id: "delete",
      label: "Delete item",
      icon: DeleteIcon,
      onClick: () => onDelete(item.id),
      color: "error",
    },
  ];

  return (
    <ItemCard
      index={index}
      isHighlighted={isCurrentRole}
      actions={<ActionButtonGroup actions={actionButtons} />}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.75 }}>
        <Typography
          variant="h6"
          component="h3"
          sx={{ fontWeight: 600, color: "text.primary" }}
        >
          {item.job_title}
        </Typography>
        {isCurrentRole && (
          <Chip
            label="Current"
            size="small"
            color="primary"
            variant="filled"
            sx={{
              height: 22,
              fontSize: "0.75rem",
              fontWeight: 600,
              boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
            }}
          />
        )}
      </Box>

      <Typography
        variant="subtitle1"
        color="text.primary"
        sx={{ fontWeight: 500, mb: 0.25 }}
      >
        {item.company_name}
      </Typography>

      <Typography
        component="div" // Ensures this Typography renders as a div, not a p
        variant="body2"
        color="text.secondary"
        sx={{
          mb: 1.5,
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap", // Allow wrapping for smaller screens
          gap: 1, // Responsive gap
          fontWeight: 400,
        }}
      >
        <span>{formatDateRange(item.startDate, item.endDate)}</span>
        {item.location && (
          <>
            <Box
              component="span"
              sx={{ display: { xs: "none", sm: "inline" } }}
            >
              {" "}
              {/* Hide dot on xs */}
              <Box
                sx={{
                  width: 4,
                  height: 4,
                  borderRadius: "50%",
                  backgroundColor: "text.secondary",
                  mx: 1,
                }}
              />
            </Box>
            <span>{item.location}</span>
          </>
        )}
      </Typography>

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

      {/* Highlights */}
      {item.highlights && item.highlights.length > 0 && (
        <Box sx={{ mt: 1 }}>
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

export default ExperienceItemCard;
