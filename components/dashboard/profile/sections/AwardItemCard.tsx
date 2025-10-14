import React from "react";
import { Typography, Box } from "@mui/material";
import { AwardItem } from "@/store/profileSlices/types";
import ItemCard from "../shared/ItemCard";
import ActionButtonGroup from "../shared/ActionButtonGroup";
import HighlightsManager from "../shared/HighlightsManager";
import { useItemCardActions } from "../../../../hooks/useItemCardActions";
import { useRecentlyUpdated } from "@/hooks/useRecentlyUpdated";

interface AwardItemCardProps {
  item: AwardItem;
  onEdit: (item: AwardItem) => void;
  onDelete: (id: string) => void;
  onAiSync?: (item: AwardItem) => void;
  index: number;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

const AwardItemCard: React.FC<AwardItemCardProps> = ({
  item,
  onEdit,
  onDelete,
  onAiSync,
  index,
  suggestionType,
  onAccept,
  onDiscard,
}) => {
  const { title, awarder, date, description, highlights } = item;

  const actionButtons = useItemCardActions({
    item,
    suggestionType,
    onEdit,
    onDelete,
    onAiSync: onAiSync || (() => {}), // Provide no-op if not provided
    onAccept,
    onDiscard,
    actionIdPrefix: "award",
    sectionKey: "awards", // Add section key for recently updated items
    allowEditInSuggestion: true,
    showAiSync: !!onAiSync, // Hide AI Sync button if callback not provided
  });

  const isRecentlyUpdated = useRecentlyUpdated("awards", item.id);

  return (
    <ItemCard
      index={index}
      suggestionType={suggestionType}
      isRecentlyUpdated={isRecentlyUpdated}
      actions={<ActionButtonGroup actions={actionButtons} />}
    >
      <Typography
        variant="h6"
        component="div"
        gutterBottom
        color="text.primary"
      >
        {title}
      </Typography>
      {awarder && (
        <Typography variant="subtitle1" color="text.secondary" gutterBottom>
          Awarded by: {awarder}
        </Typography>
      )}
      {date && (
        <Typography
          variant="body2"
          color="text.secondary"
          display="block"
          sx={{ mb: 1 }}
        >
          Date: {new Date(date).toLocaleDateString()}
        </Typography>
      )}
      {description && (
        <Typography
          variant="body2"
          color="text.primary"
          sx={{
            mt: 1,
            whiteSpace: "pre-line",
            mb: highlights && highlights.length > 0 ? 1.5 : 0,
          }}
        >
          {description}
        </Typography>
      )}
      {highlights && highlights.length > 0 && (
        <Box sx={{ mt: 1 }}>
          <Typography
            variant="subtitle2"
            gutterBottom
            sx={{ fontWeight: "bold", color: "text.primary" }}
          >
            Highlights:
          </Typography>
          <HighlightsManager highlights={highlights} viewOnly />
        </Box>
      )}
    </ItemCard>
  );
};

export default AwardItemCard;
