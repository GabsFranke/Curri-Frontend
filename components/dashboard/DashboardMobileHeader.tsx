"use client";

import React from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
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
      sx={{
        ...stylePatterns.header(theme),
        boxShadow: shadows.small,
        borderBottom: `1px solid ${theme.palette.divider}`,
      }}
    >
      <Toolbar>
        <Typography
          variant="h6"
          component={Link}
          href="/dashboard"
          sx={{
            textDecoration: "none",
            color: "text.primary",
            fontWeight: "fontWeightBold",
            flexGrow: 1,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          Curri
        </Typography>
        <ThemeToggleButton sx={{ mr: 0.5 }} />
        <UserProfileMenu variant="icon" />
      </Toolbar>
    </AppBar>
  );
};

export default DashboardMobileHeader;
