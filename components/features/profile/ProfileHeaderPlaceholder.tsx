"use client";

import React from "react";
import Box from "@mui/material/Box";
import Avatar from "@mui/material/Avatar";
import Typography from "@mui/material/Typography";
import { useUser } from "@auth0/nextjs-auth0"; // To get user initials/name
import ProfilePdfImportButton from "@/components/features/profile/ProfilePdfImportButton";

const ProfileHeaderPlaceholder: React.FC = () => {
  const { user } = useUser();

  const getInitials = (name?: string | null) => {
    if (!name) return "U"; // Default to 'U' for User
    const parts = name.split(" ");
    if (parts.length > 1) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <>
      <Box sx={{ p: 2 }}>
        <Box
          sx={{ display: "flex", alignItems: "center", gap: { xs: 2, md: 3 } }}
        >
          <Avatar
            sx={{
              width: { xs: 60, md: 80 },
              height: { xs: 60, md: 80 },
              bgcolor: "primary.main",
              fontSize: { xs: "1.5rem", md: "2rem" },
              fontWeight: 600,
            }}
          >
            {user ? getInitials(user.name) : "JD"}{" "}
            {/* Use Auth0 user name or fallback */}
          </Avatar>
          <Box>
            <Typography
              variant="h3"
              component="h1"
              sx={{
                fontWeight: 700,
                mb: 0.5,
                fontSize: { xs: "1.75rem", md: "2.5rem" },
              }}
            >
              Profile
            </Typography>
            <Typography
              variant="subtitle1"
              color="text.secondary"
              sx={{ fontSize: { xs: "0.875rem", md: "1rem" } }}
            >
              Manage your professional information and career highlights
            </Typography>
          </Box>
          <Box sx={{ display: "flex", justifyContent: "flex-end", ml: "auto" }}>
            <ProfilePdfImportButton />
          </Box>
        </Box>
      </Box>
    </>
  );
};

export default ProfileHeaderPlaceholder;
