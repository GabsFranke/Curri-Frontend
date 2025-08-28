"use client";

import React from "react";
import Box from "@mui/material/Box";
import Avatar from "@mui/material/Avatar";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0"; // To get user initials/name
import ProfilePdfImportButton from "@/components/features/profile/ProfilePdfImportButton";
import { responsive } from "@/styles/themeUtils";

const ProfileHeaderPlaceholder: React.FC = () => {
  const { user } = useUser();
  const theme = useTheme();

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
      <Box sx={{ p: responsive.padding }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: responsive.gap,
          }}
        >
          <Avatar
            sx={{
              width: { xs: 60, md: 80 },
              height: { xs: 60, md: 80 },
              bgcolor: "primary.main",
              fontSize: theme.typography.h4.fontSize,
              fontWeight: theme.typography.fontWeightBold,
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
                fontWeight: theme.typography.fontWeightBold,
                mb: 0.5,
                fontSize: theme.typography.h3.fontSize,
                color: "text.primary",
              }}
            >
              Profile
            </Typography>
            <Typography
              variant="subtitle1"
              color="text.secondary"
              sx={{
                fontSize: theme.typography.body2.fontSize,
              }}
            >
              Manage your professional information and career highlights
            </Typography>
          </Box>
          <Box
            sx={{
              display: "flex",
              justifyContent: "flex-end",
              ml: "auto",
              marginLeft: "auto",
            }}
          >
            <ProfilePdfImportButton />
          </Box>
        </Box>
      </Box>
    </>
  );
};

export default ProfileHeaderPlaceholder;
