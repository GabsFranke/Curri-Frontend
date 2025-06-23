import React from "react";
import { Typography, Link } from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import { CertificationItem } from "@/store/profileSlices/types";
import { formatDate } from "@/lib/utils";
import ItemCard from "../shared/ItemCard"; // Import shared ItemCard
import ActionButtonGroup, { ActionButton } from "../shared/ActionButtonGroup"; // Import shared ActionButtonGroup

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
  const isSuggestion = suggestionType && onAccept && onDiscard;

  const actionButtons: ActionButton[] = isSuggestion
    ? [
        {
          id: "accept-certification",
          label: "Accept",
          icon: CheckCircleOutlineIcon,
          onClick: () => onAccept(item.id),
          color: "success",
        },
        {
          id: "discard-certification",
          label: "Discard",
          icon: CancelOutlinedIcon,
          onClick: () => onDiscard(item.id),
          color: "error",
        },
      ]
    : [
        {
          id: "edit-certification",
          label: "Edit Certification",
          icon: EditIcon,
          onClick: () => onEdit(item.id),
          color: "primary",
        },
        {
          id: "delete-certification",
          label: "Delete Certification",
          icon: DeleteIcon,
          onClick: () => onDelete(item.id),
          color: "error",
        },
      ];

  return (
    <ItemCard
      index={index}
      suggestionType={suggestionType}
      actions={<ActionButtonGroup actions={actionButtons} />}
    >
      <Typography variant="h6" gutterBottom sx={{ fontWeight: 500 }}>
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
            sx={{ fontWeight: "medium" }}
          >
            View Credential
          </Link>
        </Typography>
      )}
    </ItemCard>
  );
};

export default CertificationItemCard;
