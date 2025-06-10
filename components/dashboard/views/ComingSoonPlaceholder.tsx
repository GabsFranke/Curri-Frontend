"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ConstructionIcon from "@mui/icons-material/Construction"; // Example Icon

interface ComingSoonPlaceholderProps {
  sectionTitle: string;
  message?: string;
  icon?: React.ComponentType<any>; // Allow any MUI SvgIcon
}

const ComingSoonPlaceholder: React.FC<ComingSoonPlaceholderProps> = ({
  sectionTitle,
  message,
  icon: IconComponent = ConstructionIcon,
}) => {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        py: { xs: 4, md: 6 },
        px: 2,
        color: "text.secondary",
        minHeight: 150, // Ensure it has some height
      }}
    >
      <IconComponent sx={{ fontSize: { xs: 36, md: 48 }, mb: 2 }} />
      <Typography variant="h6" component="p" sx={{ mb: 1, fontWeight: 500 }}>
        {sectionTitle} - Coming Soon!
      </Typography>
      <Typography variant="body2">
        {message ||
          `We're working hard to bring you the ${sectionTitle.toLowerCase()} section. Please check back later.`}
      </Typography>
    </Box>
  );
};

export default ComingSoonPlaceholder;
