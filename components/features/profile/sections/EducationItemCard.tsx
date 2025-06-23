"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";

// Shared components
import { ItemCard, ActionButtonGroup, HighlightsManager } from "../shared";
import type { ActionButton } from "../shared/ActionButtonGroup";

// Icons
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";

import { EducationItem } from "@/store/profileSlices/types";

export interface EducationItemCardProps {
  item: EducationItem;
  index: number;
  onEdit: (item: EducationItem) => void;
  onDelete: (id: string) => void;
  onAiSync: (item: EducationItem) => void;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

const EducationItemCard: React.FC<EducationItemCardProps> = ({
  item,
  index,
  onEdit,
  onDelete,
  onAiSync,
  suggestionType = null,
  onAccept,
  onDiscard,
}) => {
  const formatDateRange = (
    start_date?: string | null,
    end_date?: string | null
  ) => {
    if (!start_date) return "Date not specified";
    const start = new Date(start_date).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
    const end = end_date
      ? new Date(end_date).toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        })
      : "Present";
    return `${start} - ${end}`;
  };

  const isCurrentStudy = !item.end_date;

  const isSuggestion = suggestionType && onAccept && onDiscard;

  const actionButtons: ActionButton[] = isSuggestion
    ? [
        {
          id: "accept-education",
          label: "Accept",
          icon: CheckCircleOutlineIcon,
          onClick: () => onAccept(item.id),
          color: "success",
        },
        {
          id: "discard-education",
          label: "Discard",
          icon: CancelOutlinedIcon,
          onClick: () => onDiscard(item.id),
          color: "error",
        },
      ]
    : [
        {
          id: "ai-sync-education",
          label: "AI Sync this item",
          icon: AutorenewIcon,
          onClick: () => onAiSync(item),
          color: "secondary",
        },
        {
          id: "edit-education",
          label: "Edit item",
          icon: EditIcon,
          onClick: () => onEdit(item),
          color: "primary",
        },
        {
          id: "delete-education",
          label: "Delete item",
          icon: DeleteIcon,
          onClick: () => onDelete(item.id),
          color: "error",
        },
      ];

  const mainTitle =
    item.degree_name || item.field_of_study || "Education Entry";
  const subTitle = item.degree_name ? item.field_of_study : null;

  return (
    <ItemCard
      index={index}
      isHighlighted={isCurrentStudy}
      suggestionType={suggestionType}
      actions={<ActionButtonGroup actions={actionButtons} />}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.75 }}>
        <Typography
          variant="h6"
          component="h3"
          sx={{ fontWeight: 600, color: "text.primary" }}
        >
          {mainTitle}
        </Typography>
        {isCurrentStudy && (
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
        {item.institution_name}
      </Typography>

      <Typography
        component="div"
        variant="body2"
        color="text.secondary"
        sx={{
          mb: 1.5,
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
          fontWeight: 400,
        }}
      >
        <span>{formatDateRange(item.start_date, item.end_date)}</span>
        {subTitle && (
          <>
            <Box
              component="span"
              sx={{ display: { xs: "none", sm: "inline" } }}
            >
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
            <span>{subTitle}</span>
          </>
        )}
        {item.grade && (
          <>
            <Box
              component="span"
              sx={{ display: { xs: "none", sm: "inline" } }}
            >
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
            <span>Grade: {item.grade}</span>
          </>
        )}
      </Typography>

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

      {/* Highlights */}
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

export default EducationItemCard;
