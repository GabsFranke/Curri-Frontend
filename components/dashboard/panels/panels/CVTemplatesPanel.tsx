"use client";

import React from "react";
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  CardMedia,
  Button,
  Tooltip,
  useTheme,
} from "@mui/material";
import { usePanelStore } from "@/store/panelStore";
import { stylePatterns, borderRadius } from "@/styles/themeUtils";

import {
  Accordion,
  AccordionSummary,
  AccordionDetails,
  TextField,
  InputAdornment,
  IconButton,
  Modal,
  Fade,
  Backdrop,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SearchIcon from "@mui/icons-material/Search";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import { placeholderTemplates, categories } from "./templateData";

const CVTemplatesPanel = () => {
  const theme = useTheme();
  const { selectedTemplateId, setSelectedTemplateId } = usePanelStore();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [favorites, setFavorites] = React.useState<{ [key: string]: boolean }>(
    placeholderTemplates
      .filter((t) => t.favorite)
      .reduce((acc, t) => ({ ...acc, [t.id]: true }), {})
  );
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [selectedPreview, setSelectedPreview] = React.useState<
    (typeof placeholderTemplates)[0] | null
  >(null);

  const handlePreviewOpen = (template: (typeof placeholderTemplates)[0]) => {
    setSelectedPreview(template);
    setPreviewOpen(true);
  };

  const handlePreviewClose = () => {
    setPreviewOpen(false);
    setSelectedPreview(null);
  };

  const handleFavoriteToggle = (templateId: string) => {
    setFavorites((prev) => ({ ...prev, [templateId]: !prev[templateId] }));
  };

  const filteredTemplates = placeholderTemplates.filter((template) =>
    template.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const templatesByCategory = categories.reduce((acc, category) => {
    if (category === "Favorites") {
      acc[category] = filteredTemplates.filter(
        (template) => favorites[template.id]
      );
    } else {
      acc[category] = filteredTemplates.filter(
        (template) => template.category === category
      );
    }
    return acc;
  }, {} as Record<string, typeof placeholderTemplates>);

  return (
    <Box
      p={2}
      sx={{ height: "100%", display: "flex", flexDirection: "column" }}
    >
      <TextField
        fullWidth
        variant="outlined"
        size="small"
        placeholder="Search templates..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon />
            </InputAdornment>
          ),
        }}
        sx={{ mb: 2 }}
      />
      <Box sx={{ flexGrow: 1, overflowY: "auto", pr: 1 }}>
        {categories.map((category) =>
          templatesByCategory[category].length > 0 ? (
            <Accordion defaultExpanded key={category} sx={{ mb: 1 }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="subtitle1">{category}</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Grid container spacing={2}>
                  {templatesByCategory[category].map((template) => (
                    <Grid size={{ xs: 12, sm: 12, md: 6 }} key={template.id}>
                      <Card
                        sx={{
                          ...stylePatterns.card(theme),
                          border:
                            selectedTemplateId === template.id
                              ? "2px solid"
                              : "1px solid",
                          borderColor:
                            selectedTemplateId === template.id
                              ? "primary.main"
                              : "divider",
                        }}
                      >
                        <CardMedia
                          component="img"
                          height="140"
                          image={template.previewImage}
                          alt={template.name}
                          sx={{ borderRadius: borderRadius.small }}
                        />
                        <CardContent sx={{ pb: 1 }}>
                          <Typography
                            gutterBottom
                            variant="subtitle2"
                            component="div"
                          >
                            {template.name}
                          </Typography>
                        </CardContent>
                        <Box
                          sx={{
                            p: 2,
                            pt: 0,
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <Tooltip title="This template will be used for CV generation">
                            <Button
                              size="small"
                              variant={
                                selectedTemplateId === template.id
                                  ? "contained"
                                  : "outlined"
                              }
                              onClick={() => setSelectedTemplateId(template.id)}
                            >
                              {selectedTemplateId === template.id
                                ? "Selected"
                                : "Select"}
                            </Button>
                          </Tooltip>
                          <Box>
                            <Button
                              size="small"
                              onClick={() => handlePreviewOpen(template)}
                            >
                              Preview
                            </Button>
                            <Tooltip
                              title={
                                favorites[template.id]
                                  ? "Remove from favorites"
                                  : "Add to favorites"
                              }
                            >
                              <IconButton
                                size="small"
                                onClick={() =>
                                  handleFavoriteToggle(template.id)
                                }
                              >
                                {favorites[template.id] ? (
                                  <FavoriteIcon color="primary" />
                                ) : (
                                  <FavoriteBorderIcon />
                                )}
                              </IconButton>
                            </Tooltip>
                          </Box>
                        </Box>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              </AccordionDetails>
            </Accordion>
          ) : null
        )}
      </Box>
      <Button
        variant="contained"
        color="secondary"
        sx={{ mt: 2, flexShrink: 0 }}
        fullWidth
      >
        Create New Template
      </Button>

      <Modal
        open={previewOpen}
        onClose={handlePreviewClose}
        closeAfterTransition
        slots={{ backdrop: Backdrop }}
        slotProps={{
          backdrop: {
            timeout: 500,
          },
        }}
      >
        <Fade in={previewOpen}>
          <Box
            sx={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: { xs: "90vw", md: "50vw" },
              ...stylePatterns.card(theme),
              border: `2px solid ${theme.palette.divider}`,
              p: 4,
            }}
          >
            {selectedPreview && (
              <>
                <Typography variant="h6" component="h2">
                  {selectedPreview.name}
                </Typography>
                <CardMedia
                  component="img"
                  image={selectedPreview.previewImage}
                  alt={selectedPreview.name}
                  sx={{ mt: 2, maxHeight: "70vh" }}
                />
              </>
            )}
          </Box>
        </Fade>
      </Modal>
    </Box>
  );
};

export default CVTemplatesPanel;
