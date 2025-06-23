import React from "react";
import { Typography, Box } from "@mui/material";
import { AwardItem } from "@/store/profileSlices/types";
import ItemCard from "../shared/ItemCard";
import ActionButtonGroup, { ActionButton } from "../shared/ActionButtonGroup";
import HighlightsManager from "../shared/HighlightsManager";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";

interface AwardItemCardProps {
  item: AwardItem;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  index: number;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

const AwardItemCard: React.FC<AwardItemCardProps> = ({
  item,
  onEdit,
  onDelete,
  index,
  suggestionType,
  onAccept,
  onDiscard,
}) => {
  const { id, title, awarder, date, description, highlights } = item;
  const isSuggestion = suggestionType && onAccept && onDiscard;

  const cardActions: ActionButton[] = isSuggestion
    ? [
        {
          id: `accept-${id}`,
          label: "Accept",
          icon: CheckCircleOutlineIcon,
          onClick: () => onAccept(id),
          color: "success",
        },
        {
          id: `discard-${id}`,
          label: "Discard",
          icon: CancelOutlinedIcon,
          onClick: () => onDiscard(id),
          color: "error",
        },
      ]
    : [
        {
          id: `edit-${id}`,
          label: "Edit Award",
          icon: EditIcon,
          onClick: () => onEdit(id),
          color: "primary",
        },
        {
          id: `delete-${id}`,
          label: "Delete Award",
          icon: DeleteIcon,
          onClick: () => onDelete(id),
          color: "error",
        },
      ];

  return (
    <ItemCard
      index={index}
      suggestionType={suggestionType}
      actions={<ActionButtonGroup actions={cardActions} />}
    >
      <Typography variant="h6" component="div" gutterBottom>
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
            sx={{ fontWeight: "bold" }}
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
