"use client";

import React from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import ThemeToggleButton from "@/components/common/ThemeToggleButton";
import UserProfileMenu from "@/components/common/UserProfileMenu";

const DashboardMobileHeader = () => {
  return (
    <AppBar position="static" color="inherit" elevation={1} sx={{}}>
      <Toolbar sx={{ minHeight: "56px" }}>
        {" "}
        <Typography
          variant="h6"
          component={Link}
          href="/dashboard"
          sx={{
            textDecoration: "none",
            color: "inherit",
            fontWeight: "bold",
            flexGrow: 1,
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
