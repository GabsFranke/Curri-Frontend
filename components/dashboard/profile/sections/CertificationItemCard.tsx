import React from "react";
import { Typography, Link, useTheme } from "@mui/material";
import { CertificationItem } from "@/store/profileSlices/types";
import { formatDate } from "@/lib/utils";
import { ItemCard, ActionButtonGroup, useItemCardActions } from "../shared";
import { useRecentlyUpdated } from "@/hooks/useRecentlyUpdated";

interface CertificationItemCardProps {
  item: CertificationItem;
  index: number; // Required by ItemCard
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  suggestionType?: "new" | "updated" | null;
  onAccept?: (id: string) => void;
  onDiscard?: (id: string) => void;
}

const CertificationItemCard: React.FC<CertificationItemCardProps> = ({
  item,
  index,
  onEdit,
  onDelete,
  suggestionType = null,
  onAccept,
  onDiscard,
}) => {
  const theme = useTheme();

  const actionButtons = useItemCardActions({
    item,
    suggestionType,
    onEdit: () => onEdit(item.id), // Adapting to different signature
    onDelete,
    onAiSync: () => {}, // No AI sync for certifications
    onAccept,
    onDiscard,
    actionIdPrefix: "certification",
    allowEditInSuggestion: true,
    showAiSync: false, // Disabling AI sync
  });

  const isRecentlyUpdated = useRecentlyUpdated("certifications", item.id);

  return (
    <ItemCard
      index={index}
      suggestionType={suggestionType}
      isRecentlyUpdated={isRecentlyUpdated}
      actions={<ActionButtonGroup actions={actionButtons} />}
    >
      <Typography
        variant="h6"
        gutterBottom
        color="text.primary"
        sx={{ fontWeight: theme.typography.fontWeightMedium }}
      >
        {item.name}
      </Typography>
      <Typography variant="subtitle1" color="text.secondary" gutterBottom>
        {item.issuing_organization}
      </Typography>
      {item.issue_date && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          Issued: {formatDate(item.issue_date)}
          {item.expiration_date &&
            ` - Expires: ${formatDate(item.expiration_date)}`}
        </Typography>
      )}
      {item.credential_id && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          Credential ID: {item.credential_id}
        </Typography>
      )}
      {item.credential_url && (
        <Typography variant="body2" sx={{ mt: 1 }}>
          <Link
            href={item.credential_url}
            target="_blank"
            rel="noopener noreferrer"
            color="primary"
            sx={{
              fontWeight: theme.typography.fontWeightMedium,
              "&:hover": {
                color: "primary.dark",
              },
            }}
          >
            View Credential
          </Link>
        </Typography>
      )}
    </ItemCard>
  );
};

export default CertificationItemCard;
