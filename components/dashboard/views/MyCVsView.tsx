"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import IconButton from "@mui/material/IconButton";
import DownloadIcon from "@mui/icons-material/Download";
import FavoriteIcon from "@mui/icons-material/Favorite";
import DeleteIcon from "@mui/icons-material/Delete";

// Placeholder data
const placeholderCVs = [
  {
    id: "1",
    name: "Software Engineer CV (Google)",
    date: "2025-05-20",
    isFavorite: true,
  },
  {
    id: "2",
    name: "Product Manager Resume (Startup)",
    date: "2025-05-15",
    isFavorite: false,
  },
  {
    id: "3",
    name: "Generic Tech CV v3",
    date: "2025-04-30",
    isFavorite: false,
  },
];

const MyCVsView = () => {
  return (
    <Paper elevation={0} sx={{ p: 3 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2,
        }}
      >
        <Typography variant="h5" component="h2" gutterBottom>
          My Generated CVs
        </Typography>
        <Button
          variant="contained" /* component={Link} href="/dashboard/cv-generator" */
        >
          Create New CV
        </Button>
      </Box>
      <Typography paragraph color="text.secondary">
        Here you can find all the CVs you have generated. You can download,
        favorite, or delete them.
      </Typography>

      {placeholderCVs.length === 0 ? (
        <Typography sx={{ mt: 3, textAlign: "center" }}>
          You {`haven't`} generated any CVs yet.
        </Typography>
      ) : (
        <List>
          {placeholderCVs.map((cv) => (
            <Paper key={cv.id} variant="outlined" sx={{ mb: 2 }}>
              <ListItem
                secondaryAction={
                  <>
                    <IconButton
                      edge="end"
                      aria-label="favorite"
                      sx={{ color: cv.isFavorite ? "error.main" : undefined }}
                    >
                      <FavoriteIcon />
                    </IconButton>
                    <IconButton edge="end" aria-label="download" sx={{ ml: 1 }}>
                      <DownloadIcon />
                    </IconButton>
                    <IconButton edge="end" aria-label="delete" sx={{ ml: 1 }}>
                      <DeleteIcon />
                    </IconButton>
                  </>
                }
              >
                <ListItemText
                  primary={cv.name}
                  secondary={`Generated on: ${cv.date}`}
                />
              </ListItem>
            </Paper>
          ))}
        </List>
      )}
    </Paper>
  );
};

export default MyCVsView;
