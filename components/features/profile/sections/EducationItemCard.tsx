"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import { useTheme } from "@mui/material/styles";

// Shared components
import {
  ItemCard,
  ActionButtonGroup,
  HighlightsManager,
  useItemCardActions,
} from "../shared";
import { useRecentlyUpdated } from "@/hooks/useRecentlyUpdated";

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
  const theme = useTheme();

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

  const actionButtons = useItemCardActions({
    item,
    suggestionType,
    onEdit,
    onDelete,
    onAiSync,
    onAccept,
    onDiscard,
    actionIdPrefix: "education",
    sectionKey: "education", // Add section key for recently updated items
    allowEditInSuggestion: true,
  });

  const mainTitle =
    item.degree_name || item.field_of_study || "Education Entry";
  const subTitle = item.degree_name ? item.field_of_study : null;
  const isRecentlyUpdated = useRecentlyUpdated("education", item.id);

  return (
    <ItemCard
      index={index}
      isHighlighted={isCurrentStudy}
      suggestionType={suggestionType}
      isRecentlyUpdated={isRecentlyUpdated}
      actions={<ActionButtonGroup actions={actionButtons} />}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.75 }}>
        <Typography
          variant="h6"
          component="h3"
          sx={{
            fontWeight: theme.typography.fontWeightBold,
            color: "text.primary",
          }}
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
              fontSize: theme.typography.caption.fontSize,
              fontWeight: theme.typography.fontWeightBold,
              ...(theme.palette.mode === "dark"
                ? {
                    boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                  }
                : {
                    boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                  }),
            }}
          />
        )}
      </Box>

      <Typography
        variant="subtitle1"
        color="text.primary"
        sx={{ fontWeight: theme.typography.fontWeightMedium, mb: 0.25 }}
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
        }}
      >
        <Typography component="span" variant="body2" color="text.secondary">
          {formatDateRange(item.start_date, item.end_date)}
        </Typography>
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
            <Typography component="span" variant="body2" color="text.secondary">
              {subTitle}
            </Typography>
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
            <Typography component="span" variant="body2" color="text.secondary">
              Grade: {item.grade}
            </Typography>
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
            sx={{
              fontWeight: theme.typography.fontWeightBold,
              color: "text.primary",
            }}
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
