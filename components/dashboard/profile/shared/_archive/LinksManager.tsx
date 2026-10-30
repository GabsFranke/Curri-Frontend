"use client";

import React, { useState, useEffect } from "react";
import { z } from "zod";
import { linkSchema } from "@/lib/validation/schemas/linkSchema";
import { ProfileLink } from "@/store/profileSlices/types";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Grid from "@mui/material/Grid";
import { useTheme } from "@mui/material/styles";

// Icons
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";

interface LinksManagerProps {
  links: ProfileLink[] | null | undefined;
  onLinksChange: (updatedLinks: ProfileLink[]) => void;
  disabled?: boolean;
}

const LinksManager: React.FC<LinksManagerProps> = ({
  links,
  onLinksChange,
  disabled = false,
}) => {
  const theme = useTheme();
  const [newLink, setNewLink] = useState({ key: "", value: "" });
  const [internalLinks, setInternalLinks] = useState<ProfileLink[]>([]);
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    setInternalLinks(links || []);
  }, [links]);

  const handleAddLink = () => {
    try {
      linkSchema.parse(newLink);
      setUrlError(null);
      const newLinks = [...internalLinks, newLink];
      setInternalLinks(newLinks);
      onLinksChange(newLinks);
      setNewLink({ key: "", value: "" });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const urlError = error.issues.find((e) => e.path[0] === "value");
        setUrlError(urlError ? urlError.message : null);
      }
    }
  };

  const handleRemoveLink = (indexToRemove: number) => {
    const newLinks = internalLinks.filter(
      (_, index) => index !== indexToRemove
    );
    setInternalLinks(newLinks);
    onLinksChange(newLinks);
  };

  const handleNewLinkChange = (field: keyof ProfileLink, value: string) => {
    setNewLink((prev) => ({ ...prev, [field]: value }));
    if (field === "value") {
      setUrlError(null);
    }
  };

  return (
    <Box>
      {internalLinks.length > 0 && (
        <List dense disablePadding sx={{ mb: theme.spacing(2) }}>
          {internalLinks.map((link, index) => (
            <ListItem
              key={index}
              disableGutters
              secondaryAction={
                <IconButton
                  edge="end"
                  aria-label="delete link"
                  onClick={() => handleRemoveLink(index)}
                  disabled={disabled}
                  size="small"
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              }
              sx={{
                py: theme.spacing(1),
                "&:hover": { bgcolor: "action.hover" },
                borderRadius: theme.shape.borderRadius,
                display: "flex",
                flexWrap: "wrap",
              }}
            >
              <ListItemText
                primary={link.key}
                secondary={link.value}
                primaryTypographyProps={{ fontWeight: "medium" }}
                secondaryTypographyProps={{
                  color: "text.secondary",
                  component: "a",
                  href: link.value,
                  target: "_blank",
                  rel: "noopener noreferrer",
                }}
              />
            </ListItem>
          ))}
        </List>
      )}
      <Stack direction="column" spacing={theme.spacing(2)}>
        <Grid container spacing={theme.spacing(2)}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Link Name (e.g., GitHub)"
              value={newLink.key}
              onChange={(e) => handleNewLinkChange("key", e.target.value)}
              onBlur={(e) => handleNewLinkChange("key", e.target.value.trim())}
              size="small"
              variant="outlined"
              fullWidth
              disabled={disabled}
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: theme.shape.borderRadius,
                },
              }} // Replaced hardcoded border radius
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="URL"
              value={newLink.value}
              onChange={(e) => handleNewLinkChange("value", e.target.value)}
              onBlur={(e) => handleNewLinkChange("value", e.target.value.trim())}
              onKeyPress={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddLink();
                }
              }}
              size="small"
              variant="outlined"
              fullWidth
              disabled={disabled}
              error={!!urlError}
              helperText={urlError}
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: theme.shape.borderRadius,
                },
              }} // Replaced hardcoded border radius
            />
          </Grid>
        </Grid>
        <Button
          onClick={handleAddLink}
          variant="contained"
          size="small"
          startIcon={<AddIcon />}
          disabled={disabled || !newLink.key.trim() || !newLink.value.trim()}
          sx={{
            flexShrink: 0,
            borderRadius: theme.shape.borderRadius,
            alignSelf: "flex-start",
          }} // Replaced hardcoded border radius
        >
          Add Link
        </Button>
      </Stack>
    </Box>
  );
};

export default LinksManager;
