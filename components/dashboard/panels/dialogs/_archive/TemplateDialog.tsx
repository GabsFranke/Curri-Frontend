import React, { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Alert,
  Box,
  Card,
  CardMedia,
  CardContent,
  Typography,
  useTheme,
  CircularProgress,
} from "@mui/material";
import { Theme } from "@mui/material/styles";
import { Image as ImageIcon } from "@mui/icons-material";
import { stylePatterns, borderRadius } from "@/styles/themeUtils";
import { Template } from "@/types/style.types";

/**
 * Memoized template card for better performance in template dialog
 */
const TemplateCard = React.memo<{
  template: Template;
  isSelected: boolean;
  onSelect: (template: Template) => void;
  theme: Theme;
}>(({ template, isSelected, onSelect, theme }) => {
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  // Add cache-busting parameter using updated_at timestamp to force reload when thumbnail changes
  const previewImageUrl = template.preview_image_url
    ? `${template.preview_image_url}${template.preview_image_url.includes('?') ? '&' : '?'}t=${new Date(template.updated_at).getTime()}`
    : undefined;
  const hasPreviewImage = !!previewImageUrl;

  const handleImageLoad = () => {
    setImageLoading(false);
    setImageError(false);
  };

  const handleImageError = () => {
    setImageLoading(false);
    setImageError(true);
  };

  return (
    <Card
      sx={{
        ...stylePatterns.card(theme),
        cursor: "pointer",
        border: isSelected ? "2px solid" : "1px solid",
        borderColor: isSelected ? "primary.main" : "divider",
      }}
      onClick={() => onSelect(template)}
    >
      <Box
        sx={{
          position: "relative",
          height: 120,
          bgcolor: "grey.50",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: borderRadius.small,
          overflow: "hidden",
        }}
      >
        {hasPreviewImage && !imageError ? (
          <>
            {imageLoading && (
              <Box
                sx={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  bgcolor: "grey.50",
                  zIndex: 1,
                }}
              >
                <CircularProgress size={24} />
              </Box>
            )}
            <CardMedia
              component="img"
              height="120"
              image={previewImageUrl}
              alt={template.name}
              onLoad={handleImageLoad}
              onError={handleImageError}
              sx={{
                borderRadius: borderRadius.small,
                opacity: imageLoading ? 0 : 1,
                transition: "opacity 0.3s ease-in-out",
              }}
            />
          </>
        ) : (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 0.5,
              color: "text.disabled",
            }}
          >
            <ImageIcon sx={{ fontSize: 32, opacity: 0.3 }} />
            <Typography variant="caption" color="text.disabled">
              {imageError ? "Preview unavailable" : "Generating..."}
            </Typography>
          </Box>
        )}
      </Box>
      <CardContent sx={{ py: 1 }}>
        <Typography variant="subtitle2">{template.name}</Typography>
        <Typography variant="caption" color="textSecondary">
          {template.description || "No description"}
        </Typography>
      </CardContent>
    </Card>
  );
});

TemplateCard.displayName = "TemplateCard";

interface TemplateDialogProps {
  open: boolean;
  availableTemplates: Template[];
  selectedTemplate: Template | null;
  currentTemplateId?: string;
  onClose: () => void;
  onTemplateSelect: (template: Template) => void;
  onConfirmSwitch: () => void;
}

const TemplateDialog: React.FC<TemplateDialogProps> = ({
  open,
  availableTemplates,
  selectedTemplate,
  currentTemplateId,
  onClose,
  onTemplateSelect,
  onConfirmSwitch,
}) => {
  const theme = useTheme();

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        Switch Template
        <Alert severity="info" sx={{ mt: 1 }}>
          Note: When switching templates, style customizations will be reset to
          match the new template.
        </Alert>
      </DialogTitle>
      <DialogContent>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(1, 1fr)',
              sm: 'repeat(2, 1fr)',
              md: 'repeat(3, 1fr)',
            },
            gap: 2,
          }}
        >
          {availableTemplates.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              isSelected={selectedTemplate?.id === template.id}
              onSelect={onTemplateSelect}
              theme={theme}
            />
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          onClick={onConfirmSwitch}
          disabled={
            !selectedTemplate || selectedTemplate.id === currentTemplateId
          }
          variant="contained"
        >
          Switch Template
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default TemplateDialog;
