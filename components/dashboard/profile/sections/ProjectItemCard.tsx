"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { useTheme } from "@mui/material/styles"; // Added for theme

// Shared components
import {
  ItemCard,
  ActionButtonGroup,
  HighlightsManager,
  useItemCardActions,
} from "../shared";
import { useRecentlyUpdated } from "@/hooks/useRecentlyUpdated";

import { ProjectItem } from "@/store/profileSlices/types";

export interface ProjectItemCardProps {
  item: ProjectItem;
  index: number;
  onEdit: (item: ProjectItem) => void;
  onDelete: (id: string) => void;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

const ProjectItemCard: React.FC<ProjectItemCardProps> = ({
  item,
  index,
  onEdit,
  onDelete,
  suggestionType = null,
  onAccept,
  onDiscard,
}) => {
  const theme = useTheme(); // Added theme hook

  const actionButtons = useItemCardActions({
    item,
    suggestionType,
    onEdit,
    onDelete,
    onAiSync: () => {},
    onAccept,
    onDiscard,
    actionIdPrefix: "project",
    sectionKey: "projects",
    allowEditInSuggestion: true,
    showAiSync: false,
  });

  const isRecentlyUpdated = useRecentlyUpdated("projects", item.id);

  return (
    <ItemCard
      index={index}
      suggestionType={suggestionType}
      isRecentlyUpdated={isRecentlyUpdated}
      actions={<ActionButtonGroup actions={actionButtons} />}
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
        {item.project_name}
      </Typography>

      {item.role && (
        <Typography
          variant="subtitle1"
          color="text.primary" // Changed to primary for better readability
          sx={{
            fontWeight: theme.typography.fontWeightMedium,
            mb: 0.5,
          }}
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
          color="primary" // Added primary color
          sx={{
            display: "inline-flex",
            alignItems: "center",
            mb: 1.5,
            fontWeight: theme.typography.fontWeightMedium,
            "&:hover": {
              color: "primary.dark", // Theme-aware hover color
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

export default ProjectItemCard;
