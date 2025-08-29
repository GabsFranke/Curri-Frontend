"use client";

import React from "react";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import ThemeToggleButton from "@/components/common/ThemeToggleButton";
import UserProfileMenu from "@/components/common/UserProfileMenu";
import { useTheme } from "@mui/material/styles";
import { shadows } from "@/styles/themeUtils";
import { stylePatterns } from "@/styles/themeUtils";

const DashboardMobileHeader = () => {
  const theme = useTheme();

  return (
    <AppBar
      position="static"
      elevation={0}
      sx={{
        height: 48,
        minHeight: 48,
        borderBottom: `1px solid ${theme.palette.divider}`,
        backgroundColor: theme.palette.background.paper,
        backdropFilter: "blur(10px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          width: "100%",
          height: "100%",
          px: 2,
        }}
      >
        <Typography
          variant="h6"
          component={Link}
          href="/dashboard"
          sx={{
            textDecoration: "none",
            color: "primary.main",
            fontWeight: 700,
            fontSize: "1.125rem",
            flexGrow: 1,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          Curri
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <ThemeToggleButton
            sx={{
              minWidth: 32,
              minHeight: 32,
              width: 32,
              height: 32,
              p: 0.25,
            }}
          />
          <UserProfileMenu
            variant="icon"
            sx={{
              "& .MuiIconButton-root": {
                minWidth: 32,
                minHeight: 32,
                width: 32,
                height: 32,
                p: 0.25,
              },
            }}
          />
        </Box>
      </Box>
    </AppBar>
  );
};

export default DashboardMobileHeader;
