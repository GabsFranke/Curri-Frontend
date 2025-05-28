"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid"; // Assuming Grid v2 syntax will be fixed or is intended
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardMedia from "@mui/material/CardMedia";
import Button from "@mui/material/Button";

// Placeholder data
const placeholderTemplates = [
  {
    id: "tpl1",
    name: "Modern Professional",
    previewImage: "/placeholders/template1.png",
    description: "A clean and modern design suitable for tech roles.",
  },
  {
    id: "tpl2",
    name: "Classic Executive",
    previewImage: "/placeholders/template2.png",
    description: "A timeless and elegant template for executive positions.",
  },
  {
    id: "tpl3",
    name: "Creative Minimalist",
    previewImage: "/placeholders/template3.png",
    description: "A stylish and minimalist design for creative fields.",
  },
  {
    id: "tpl4",
    name: "Academic Standard",
    previewImage: "/placeholders/template4.png",
    description: "A traditional format ideal for academic or research CVs.",
  },
];

const CVTemplatesView = () => {
  return (
    <Paper elevation={0} sx={{ p: 3 }}>
      <Typography variant="h5" component="h2" gutterBottom>
        CV Templates
      </Typography>
      <Typography paragraph color="text.secondary">
        Browse our library of professionally designed CV templates. Choose one
        that best fits your style and industry.
      </Typography>

      <Grid container spacing={3} sx={{ mt: 2 }}>
        {placeholderTemplates.map((template) => (
          // Assuming Grid v2 syntax: size={{ xs: 12, sm: 6, md: 4 }}
          // If TS errors persist, this Grid usage might need adjustment based on MUI v7 final API
          <Grid size={{ xs: 12, sm: 6, md: 4 }} key={template.id}>
            <Card
              sx={{ height: "100%", display: "flex", flexDirection: "column" }}
            >
              <CardMedia
                component="img"
                sx={{ height: 200, objectFit: "cover", bgcolor: "grey.200" }} // Placeholder style
                image={template.previewImage} // This will show broken image if path is invalid
                alt={`${template.name} Preview`}
                // For placeholder, you could use a Box with text instead of CardMedia
                // if images aren't ready:
                // <Box sx={{ height: 200, bgcolor: 'grey.200', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                //   <Typography variant="caption">Preview: {template.name}</Typography>
                // </Box>
              />
              <CardContent sx={{ flexGrow: 1 }}>
                <Typography gutterBottom variant="h6" component="div">
                  {template.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {template.description}
                </Typography>
              </CardContent>
              <Box sx={{ p: 2, pt: 0, mt: "auto" }}>
                <Button size="small" variant="outlined">
                  Preview
                </Button>
                <Button size="small" variant="contained" sx={{ ml: 1 }}>
                  Use Template
                </Button>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Paper>
  );
};

export default CVTemplatesView;
