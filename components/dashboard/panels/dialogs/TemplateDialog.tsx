import React from "react";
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
} from "@mui/material";
import { Theme } from "@mui/material/styles";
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
}>(({ template, isSelected, onSelect, theme }) => (
  <Card
    sx={{
      ...stylePatterns.card(theme),
      cursor: "pointer",
      border: isSelected ? "2px solid" : "1px solid",
      borderColor: isSelected ? "primary.main" : "divider",
    }}
    onClick={() => onSelect(template)}
  >
    <CardMedia
      component="img"
      height="120"
      image={template.preview_image_url || "/api/placeholder/200/150"}
      alt={template.name}
      sx={{ borderRadius: borderRadius.small }}
    />
    <CardContent sx={{ py: 1 }}>
      <Typography variant="subtitle2">{template.name}</Typography>
      <Typography variant="caption" color="textSecondary">
        {template.description || "No description"}
      </Typography>
    </CardContent>
  </Card>
));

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
