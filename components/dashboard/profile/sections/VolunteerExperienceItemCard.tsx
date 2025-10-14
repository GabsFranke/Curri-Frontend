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

// Icons
import BusinessIcon from "@mui/icons-material/Business";
import EventIcon from "@mui/icons-material/Event";
import LocationOnIcon from "@mui/icons-material/LocationOn";

import { VolunteerExperienceItem as VolunteerExperienceItemType } from "@/store/profileSlices/types";

export interface VolunteerExperienceItemCardProps {
  item: VolunteerExperienceItemType;
  index: number;
  onEdit: (item: VolunteerExperienceItemType) => void;
  onDelete: (id: string) => void;
  onAiSync: (item: VolunteerExperienceItemType) => void;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

const VolunteerExperienceItemCard: React.FC<
  VolunteerExperienceItemCardProps
> = ({
  item,
  index,
  onEdit,
  onDelete,
  onAiSync,
  suggestionType,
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

  const theme = useTheme();

  const isCurrentRole = !item.end_date;

  const actionButtons = useItemCardActions({
    item,
    suggestionType,
    onEdit,
    onDelete,
    onAiSync,
    onAccept,
    onDiscard,
    actionIdPrefix: "volunteer",
    sectionKey: "volunteerExperience", // Add section key for recently updated items
    allowEditInSuggestion: true,
  });

  const isRecentlyUpdated = useRecentlyUpdated("volunteerExperience", item.id);

  return (
    <ItemCard
      index={index}
      isHighlighted={isCurrentRole}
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
          {item.role}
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
              boxShadow: theme.shadows[1],
            }}
          />
        )}
      </Box>

      <Typography
        variant="subtitle1"
        color="text.primary"
        sx={{
          fontWeight: theme.typography.fontWeightMedium,
          mb: 0.25,
          display: "flex",
          alignItems: "center",
        }}
      >
        <BusinessIcon
          fontSize="inherit"
          sx={{ mr: 0.5, color: "text.secondary" }}
        />
        {item.organization}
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
          gap: 0.5, // Adjusted gap for better alignment with icons
          fontWeight: theme.typography.fontWeightRegular,
        }}
      >
        <EventIcon fontSize="inherit" sx={{ mr: 0.5 }} />
        <Typography component="span" variant="body2" color="text.secondary">
          {formatDateRange(item.start_date, item.end_date)}
        </Typography>
        {item.cause && (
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
            <LocationOnIcon fontSize="inherit" sx={{ mr: 0.5 }} />
            <Typography component="span" variant="body2" color="text.secondary">
              {item.cause}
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

      {item.highlights && item.highlights.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          <Typography
            variant="subtitle2"
            gutterBottom
            sx={{ fontWeight: "bold", color: "text.secondary" }} // Matched style
          >
            Highlights:
          </Typography>
          <HighlightsManager highlights={item.highlights || []} viewOnly />
        </Box>
      )}
    </ItemCard>
  );
};

export default VolunteerExperienceItemCard;
