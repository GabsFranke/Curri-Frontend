import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import { PublicationItem } from "@/store/profileSlices/types";
import ItemCard from "@/components/features/profile/shared/ItemCard";
import ActionButtonGroup, {
  ActionButton,
} from "@/components/features/profile/shared/ActionButtonGroup";
import { HighlightsManager } from "../shared";
import ArticleIcon from "@mui/icons-material/Article";

interface PublicationItemCardProps {
  item: PublicationItem;
  index: number;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  suggestionStatus?: boolean;
}

const PublicationItemCard: React.FC<PublicationItemCardProps> = ({
  item,
  index,
  onEdit,
  onDelete,
  suggestionStatus,
}) => {
  const {
    id,
    title,
    publisher,
    publication_date,
    url,
    description,
    highlights,
  } = item;

  const cardActions: ActionButton[] = [
    {
      id: `edit-${id}`,
      label: "Edit publication",
      icon: EditIcon,
      onClick: () => onEdit(id),
      color: "primary",
    },
    {
      id: `delete-${id}`,
      label: "Delete publication",
      icon: DeleteIcon,
      onClick: () => onDelete(id),
      color: "error",
    },
  ];

  return (
    <ItemCard
      index={index}
      suggestionStatus={suggestionStatus ? "new" : null}
      actions={<ActionButtonGroup actions={cardActions} />}
    >
      <Box sx={{ flexGrow: 1 }}>
        <Typography
          variant="h6"
          component="h3"
          sx={{ fontWeight: 600, color: "text.primary", mb: 0.5 }}
        >
          {title}
        </Typography>

        {(publisher || publication_date) && (
          <Typography
            variant="subtitle1"
            color="text.secondary"
            sx={{ fontWeight: 500, mb: 0.75 }}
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
              sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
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
              sx={{ fontWeight: "bold", color: "text.secondary" }}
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
