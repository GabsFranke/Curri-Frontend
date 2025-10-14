import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import { useTheme } from "@mui/material/styles";
import { PublicationItem } from "@/store/profileSlices/types";
import ItemCard from "@/components/dashboard/profile/shared/ItemCard";
import ActionButtonGroup from "@/components/dashboard/profile/shared/ActionButtonGroup";
import { HighlightsManager } from "../shared";
import { useItemCardActions } from "../../../../hooks/useItemCardActions";
import { useRecentlyUpdated } from "@/hooks/useRecentlyUpdated";
import ArticleIcon from "@mui/icons-material/Article";

interface PublicationItemCardProps {
  item: PublicationItem;
  index: number;
  onEdit: (item: PublicationItem) => void;
  onDelete: (id: string) => void;
  onAiSync?: (item: PublicationItem) => void;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

const PublicationItemCard: React.FC<PublicationItemCardProps> = ({
  item,
  index,
  onEdit,
  onDelete,
  onAiSync,
  suggestionType,
  onAccept,
  onDiscard,
}) => {
  const theme = useTheme();

  const { title, publisher, publication_date, url, description, highlights } =
    item;

  const actionButtons = useItemCardActions({
    item,
    suggestionType,
    onEdit,
    onDelete,
    onAiSync: onAiSync || (() => {}), // Provide no-op if not provided
    onAccept,
    onDiscard,
    actionIdPrefix: "publication",
    sectionKey: "publications", // Add section key for recently updated items
    allowEditInSuggestion: true,
    showAiSync: !!onAiSync, // Hide AI Sync button if callback not provided
  });

  const isRecentlyUpdated = useRecentlyUpdated("publications", item.id);

  return (
    <ItemCard
      index={index}
      suggestionType={suggestionType}
      isRecentlyUpdated={isRecentlyUpdated}
      actions={<ActionButtonGroup actions={actionButtons} />}
    >
      <Box sx={{ flexGrow: 1 }}>
        <Typography
          variant="h6"
          component="h3"
          sx={{
            fontWeight: theme.typography.fontWeightBold,
            color: "text.primary",
            mb: 0.5,
          }}
        >
          {title}
        </Typography>

        {(publisher || publication_date) && (
          <Typography
            variant="subtitle1"
            color="text.secondary"
            sx={{
              fontWeight: theme.typography.fontWeightMedium,
              mb: 0.75,
              color: "text.secondary",
            }}
          >
            {publisher}
            {publisher && publication_date && " • "}
            {publication_date}
          </Typography>
        )}

        {url && (
          <Typography variant="body2" sx={{ mb: 1.5, wordBreak: "break-all" }}>
            <Link
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                color: "primary.main",
                fontWeight: theme.typography.fontWeightMedium,
                "&:hover": {
                  color: "primary.dark",
                  textDecoration: "underline",
                },
              }}
            >
              <ArticleIcon fontSize="small" /> {/* Example Icon */}
              {url}
            </Link>
          </Typography>
        )}

        {description && (
          <Typography
            variant="body2"
            color="text.primary"
            sx={{
              whiteSpace: "pre-line",
              lineHeight: 1.7,
              mb: highlights && highlights.length > 0 ? 1.5 : 0,
            }}
          >
            {description}
          </Typography>
        )}

        {highlights && highlights.length > 0 && (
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
            <HighlightsManager highlights={highlights} viewOnly />
          </Box>
        )}
      </Box>
    </ItemCard>
  );
};

export default PublicationItemCard;
